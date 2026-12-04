import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { ActivityIndicator, Linking } from 'react-native';
import WebViewScreen from '../src/screens/WebViewScreen';
import { navigation, route } from '../test/navigation';

test('WebView shows the supplied title, loads the URL, renders a loading indicator and returns', () => {
  route.params = { title: 'Donation Portal', url: 'https://www.trm.org/donate/' };
  const view = render(<WebViewScreen />);
  expect(screen.getByText('Donation Portal')).toBeOnTheScreen();
  const webview = screen.getByTestId('native-webview');
  expect(webview.props.source).toEqual({ uri: route.params.url });
  expect(webview.props.startInLoadingState).toBe(true);
  fireEvent.press(view.getByLabelText('Go back'));
  expect(navigation.goBack).toHaveBeenCalled();
  const loading = render(webview.props.renderLoading());
  expect(loading.UNSAFE_getByType(ActivityIndicator)).toBeTruthy();
  loading.unmount();
});

test('WebView tolerates missing route parameters', () => {
  route.params = undefined;
  render(<WebViewScreen />);
  expect(screen.getByText('This web page is unavailable.')).toBeOnTheScreen();
  expect(screen.queryByTestId('native-webview')).toBeNull();
});

test('WebView keeps linked pages and new web windows in the app', () => {
  route.params = { title: 'Donation Portal', url: 'https://www.trm.org/donate/' };
  render(<WebViewScreen />);
  const webview = screen.getByTestId('native-webview');

  expect(webview.props.originWhitelist).toEqual(['*']);
  expect(webview.props.onShouldStartLoadWithRequest({ url: 'https://support.trm.org/login' })).toBe(true);
  expect(webview.props.onShouldStartLoadWithRequest({ url: 'intent://external' })).toBe(false);
  webview.props.onOpenWindow({ nativeEvent: { targetUrl: 'https://support.trm.org/login' } });
  expect(navigation.push).toHaveBeenCalledWith('WebView', {
    url: 'https://support.trm.org/login', title: 'Donation Portal',
  });
  webview.props.onOpenWindow({ nativeEvent: { targetUrl: 'intent://external' } });
  expect(navigation.push).toHaveBeenCalledTimes(1);
  expect(Linking.openURL).not.toHaveBeenCalled();
});

test('WebView starts TRM requests over HTTPS and upgrades links to TRM within pages', () => {
  route.params = { title: 'Contact', url: 'http://trm.org/contact/' };
  render(<WebViewScreen />);
  const webview = screen.getByTestId('native-webview');
  expect(webview.props.source).toEqual({ uri: 'https://www.trm.org/contact/' });

  const legacyTarget = 'http://trm.org/needhelp?ref=contact#shelter';
  const secureTarget = 'https://www.trm.org/needhelp?ref=contact#shelter';
  expect(webview.props.onShouldStartLoadWithRequest({ url: legacyTarget, isTopFrame: true })).toBe(false);
  expect(navigation.push).toHaveBeenLastCalledWith('WebView', { url: secureTarget, title: 'Contact' });
  expect(webview.props.onShouldStartLoadWithRequest({ url: secureTarget, isTopFrame: true })).toBe(true);
  expect(webview.props.onShouldStartLoadWithRequest({ url: legacyTarget, isTopFrame: true })).toBe(false);
  expect(navigation.push).toHaveBeenCalledTimes(1);
  webview.props.onOpenWindow({ nativeEvent: { targetUrl: legacyTarget } });
  expect(navigation.push).toHaveBeenCalledTimes(2);
  expect(navigation.push).toHaveBeenLastCalledWith('WebView', { url: secureTarget, title: 'Contact' });
});

test.each([
  ['http://a.co/606Ab7Z?ref=app#list', 'https://a.co/606Ab7Z?ref=app#list'],
  ['http://www.pugetsound.va.gov/', 'https://www.va.gov/puget-sound-health-care/'],
  ['http://rescuetacoma.dreamhosters.com/how-can-you-help/give-online/', 'https://www.trm.org/donate/'],
  ['http://lifecentertacoma.com/', 'https://www.lifecenter.com/'],
  ['http://lifecenterdowntown.com/', 'https://www.lifecenter.com/locations'],
])('WebView opens %s at a secure destination', (link, secureDestination) => {
  route.params = { url: link };
  render(<WebViewScreen />);
  const webview = screen.getByTestId('native-webview');
  expect(webview.props.source).toEqual({ uri: secureDestination });
});

test('WebView upgrades an external link opened from a website and shows a readable error if the site cannot load', () => {
  route.params = { title: 'Donate', url: 'https://www.trm.org/donate/' };
  render(<WebViewScreen />);
  const webview = screen.getByTestId('native-webview');
  expect(webview.props.onShouldStartLoadWithRequest({ url: 'http://support.trm.org/login', isTopFrame: true })).toBe(false);
  expect(navigation.push).toHaveBeenCalledWith('WebView', { url: 'https://support.trm.org/login', title: 'Donate' });
  const error = render(webview.props.renderError());
  expect(error.getByText('This web page is unavailable.')).toBeOnTheScreen();
  error.unmount();
});
