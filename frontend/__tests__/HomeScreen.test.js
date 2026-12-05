import React from 'react';
import { NavigationContext } from '@react-navigation/native';
import { act, render, screen, fireEvent } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import HomeScreen from '../src/screens/HomeScreen';
import { navigation } from '../test/navigation';
import { article, mockApi, wpPost } from '../test/helpers';

const bannerPath = '/wp-json/wp/v2/pages/17355';
const banners = (...items) => ({
  link: 'https://www.trm.org/',
  content: {
    rendered: `<div class="hero-carousel" data-autoplay="1" data-autoplayspeed="3"><div class="slides">
      ${items.map((item) => `<div class="slide clickable" data-href="/${item}/">
        <div class="block-image"><img src="/${item}.png" alt=""></div>
      </div>`).join('')}
    </div></div>`,
  },
});

let homeNavigation;
let listeners;

beforeEach(() => {
  listeners = new Map();
  homeNavigation = {
    ...navigation,
    isFocused: jest.fn(() => true),
    addListener(event, callback) {
      listeners.set(event, callback);
      return () => listeners.delete(event);
    },
  };
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
});

function renderHome() {
  return render(
    <NavigationContext.Provider value={homeNavigation}>
      <HomeScreen navigation={homeNavigation} />
    </NavigationContext.Provider>,
  );
}

function focusHome(focused) {
  act(() => {
    homeNavigation.isFocused.mockReturnValue(focused);
    listeners.get(focused ? 'focus' : 'blur')();
  });
}

test('Home opens the featured article and both contact pages', async () => {
  mockApi();
  renderHome();
  fireEvent.press(await screen.findByText(article.title));
  expect(navigation.navigate).toHaveBeenLastCalledWith('Article', { article: expect.objectContaining(article) });
  expect(screen.queryByText('Second story')).toBeNull();
  fireEvent.press(screen.getByText('Contact Us'));
  expect(navigation.navigate).toHaveBeenLastCalledWith('PageDetail', { slug: 'contact', title: 'Contact Us' });
  fireEvent.press(screen.getByText('Need Help?'));
  expect(navigation.navigate).toHaveBeenLastCalledWith('PageDetail', { slug: 'need-help', title: 'Need Help?' });
  fireEvent.press(screen.getByText('See all'));
  expect(navigation.navigate).toHaveBeenLastCalledWith('Explore', {
    screen: 'Landing', params: { section: 'articles' }, pop: true,
  });
});

test('Home displays the fetched featured photo and retries its original file on failure', async () => {
  const post = wpPost(article);
  post._embedded['wp:featuredmedia'] = [{
    source_url: 'https://www.trm.org/full.jpg',
    media_details: { sizes: { medium_large: { source_url: 'https://www.trm.org/medium.jpg' } } },
  }];
  mockApi({ '/wpArticles': { articles: [post] } });
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  renderHome();
  const photo = await screen.findByTestId('featured-story-image');
  expect(photo.props.source.uri).toBe('https://www.trm.org/medium.jpg');
  expect(photo.props.style).toEqual(expect.objectContaining({ width: '100%', height: 220 }));
  fireEvent(photo, 'error', { nativeEvent: { error: 'Image request failed' } });
  expect(screen.getByTestId('featured-story-image').props.source.uri).toBe('https://www.trm.org/full.jpg');
});

test('Home shows an empty state for no stories and omits an empty carousel', async () => {
  mockApi({ '/wpArticles': {} });
  renderHome();
  expect(await screen.findByText('No stories available right now.')).toBeOnTheScreen();
  expect(screen.queryByTestId('home-banner-carousel')).toBeNull();
  expect(screen.queryByRole('header', { name: "What's Happening" })).toBeNull();
  expect(screen.getByText('Contact Us')).toBeOnTheScreen();
  expect(screen.getByText('Need Help?')).toBeOnTheScreen();
});

test('Home recovers from a network error with Retry', async () => {
  fetch.mockRejectedValue(new Error('Offline'));
  renderHome();
  expect(await screen.findByText(/Could not load content/)).toBeOnTheScreen();
  expect(screen.getByText('Need Help?')).toBeOnTheScreen();
  mockApi();
  fireEvent.press(screen.getByText('Retry'));
  expect(await screen.findByText(article.title)).toBeOnTheScreen();
  expect(screen.queryByText(/Could not load content/)).toBeNull();
});

test('Home follows WordPress slide order and opens a banner in the in-app browser', async () => {
  AccessibilityInfo.isReduceMotionEnabled.mockResolvedValue(false);
  mockApi({ '/wpHomeCarousel': banners('holidays', 'expansion', 'donate') });
  renderHome();
  const carousel = await screen.findByTestId('home-banner-carousel');
  expect(screen.getByRole('header', { name: "What's Happening" })).toBeOnTheScreen();
  fireEvent(carousel, 'layout', { nativeEvent: { layout: { width: 320 } } });
  expect(screen.getByRole('link', { name: 'Holidays' })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Show banner 1 of 3', selected: true })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: /(?:pause|play) banners/i })).toBeNull();
  expect(screen.queryByText('Latest from TRM')).toBeNull();
  expect(fetch.mock.calls.map(([url]) => new URL(url).pathname)).toEqual([
    '/wp-json/wp/v2/posts', bannerPath,
  ]);

  fireEvent.scroll(screen.getByTestId('home-banner-pages'), { nativeEvent: { contentOffset: { x: 320 } } });
  expect(screen.getByRole('button', { name: 'Show banner 2 of 3', selected: true })).toBeOnTheScreen();
  fireEvent.press(screen.getByRole('link', { name: 'Expansion' }));
  expect(navigation.navigate).toHaveBeenLastCalledWith('WebView', {
    url: 'https://www.trm.org/expansion/', title: 'Expansion',
  });
});

test('Home keeps stories and contacts visible when the banner feed fails', async () => {
  mockApi({ '/wpHomeCarousel': () => { throw new Error('Carousel offline'); } });
  renderHome();
  expect(await screen.findByText(article.title)).toBeOnTheScreen();
  expect(screen.getByText('Contact Us')).toBeOnTheScreen();
  expect(screen.queryByTestId('home-banner-carousel')).toBeNull();
  expect(screen.queryByTestId('home-error')).toBeNull();
});

test('Home reuses recent banners and refreshes changed slides on focus after the cache expires', async () => {
  mockApi({ '/wpHomeCarousel': banners('holidays') });
  renderHome();
  fireEvent(await screen.findByTestId('home-banner-carousel'), 'layout', { nativeEvent: { layout: { width: 320 } } });
  expect(screen.getByRole('link', { name: 'Holidays' })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Show banner 1 of 1' })).toBeNull();

  focusHome(false);
  focusHome(true);
  expect(fetch.mock.calls.filter(([url]) => url.includes(bannerPath))).toHaveLength(1);

  jest.setSystemTime(Date.now() + 6 * 60 * 1000);
  mockApi({ '/wpHomeCarousel': banners('donate', 'expansion') });
  focusHome(false);
  focusHome(true);
  expect(await screen.findByRole('button', { name: 'Show banner 1 of 2', selected: true })).toBeOnTheScreen();
  fireEvent(screen.getByTestId('home-banner-carousel'), 'layout', { nativeEvent: { layout: { width: 320 } } });
  expect(screen.getByRole('link', { name: 'Donate' })).toBeOnTheScreen();

  jest.setSystemTime(Date.now() + 6 * 60 * 1000);
  mockApi();
  focusHome(false);
  focusHome(true);
  await screen.findByText(article.title);
  await act(async () => {});
  expect(screen.queryByTestId('home-banner-carousel')).toBeNull();
});
