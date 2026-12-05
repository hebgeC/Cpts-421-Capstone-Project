import {
  getArticles, getArticleById, getHomeCarousel, getPageBySlug, getResources, getSiteMap, getUpdates,
} from '../src/services/wordpress';
import { getEvents } from '../src/services/events';
import { response, wpPost } from '../test/helpers';

test('WordPress services request public posts and preserve pagination metadata', async () => {
  fetch.mockResolvedValueOnce(response([wpPost({ id: 3, title: 'A &amp; B', kind: 'articles' })], true, {
    'x-wp-totalpages': 4,
  }));
  const articles = await getArticles(2);
  expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/wp-json/wp/v2/posts?categories=1&per_page=20&page=2&_embed=wp%3Afeaturedmedia%2Cauthor'));
  expect(articles.totalPages).toBe(4);
  expect(articles.articles[0].title).toBe('A & B');

  fetch.mockResolvedValueOnce(response([wpPost({ id: 8, title: 'News', kind: 'updates' })], true, {
    'x-wp-total': 25, 'x-wp-totalpages': 3,
  }));
  const resources = await getResources({ page: 2, perPage: 10, kind: 'updates' });
  expect(fetch).toHaveBeenLastCalledWith(expect.stringContaining('categories=14&per_page=10&page=2'));
  expect(resources).toEqual(expect.objectContaining({ total: 25, totalPages: 3, page: 2 }));
  expect(resources.resources[0]).toEqual(expect.objectContaining({ kind: 'updates', title: 'News' }));
  expect(resources.resources[0]).not.toHaveProperty('contentHtml');
});

test('WordPress detail services map posts and restrict pages to the site map', async () => {
  fetch.mockResolvedValueOnce(response(wpPost({ id: 8, title: 'News', contentHtml: '<p>Full text</p>' })));
  expect(await getArticleById(8)).toEqual(expect.objectContaining({ id: 8, contentHtml: '<p>Full text</p>' }));
  expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/posts/8?_embed=wp%3Afeaturedmedia%2Cauthor'));

  fetch.mockResolvedValueOnce(response([{
    title: { rendered: 'About &amp; Us' }, content: { rendered: '<p>Welcome</p>' },
    modified: '2026-10-01', link: 'https://www.trm.org/about/',
  }]));
  expect(await getPageBySlug('about')).toEqual(expect.objectContaining({
    slug: 'about', title: 'About & Us', contentHtml: '<p>Welcome</p>',
  }));
  await expect(getPageBySlug('unknown-slug')).rejects.toThrow('Unknown page');
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(getSiteMap().items.some((item) => item.slug === 'about')).toBe(true);
});

test('Contact Us updates the Human Resources careers link and preserves the section heading', async () => {
  const heading = '<h2>Employment Opportunities</h2>';
  const email = '<a href="mailto:CatS@trm.org">CatS@trm.org</a>';
  const employment = '<a href="https://www.trm.org/about-us/employment/">Employment Opportunities</a>';
  const careers = '<a href="https://www.trm.org/careers">www.trm.org/careers</a>';
  const contactCard = `<p>${email}<br><strong>${employment}</strong></p>`;
  const rendered = heading + contactCard;
  fetch.mockResolvedValue(response([{ content: { rendered } }]));

  expect((await getPageBySlug('contact')).contentHtml).toBe(heading + contactCard.replace(employment, careers));
  expect((await getPageBySlug('about')).contentHtml).toBe(rendered);
});

test('Culinary Arts corrects the catering button label and preserves its destination', async () => {
  const href = 'https://fs27.formsite.com/tacomarescuemission/2si8y3rj0n/index';
  const rendered = `<a class="wp-block-button__link" href="${href}">NEED CATERING? cLICK HERE!</a>`;
  fetch.mockResolvedValueOnce(response([{ content: { rendered } }]));

  const page = await getPageBySlug('culinaryarts');
  expect(page.contentHtml).toBe(`<a class="wp-block-button__link" href="${href}">NEED CATERING? CLICK HERE!</a>`);
});

test('WordPress Home reads the carousel block and preserves slide order, responsive images and links', async () => {
  fetch.mockResolvedValueOnce(response({
    link: 'https://www.trm.org/',
    content: { rendered: `
      <img src="/unrelated.jpg">
      <div data-autoplay="1" data-autoplayspeed="3" class="theme-block hero-carousel">
        <div class="slides">
          <div class="slide clickable" data-href="/holidays/?ref=home&amp;campaign=winter">
            <div class="block-content"><img src="/inline.jpg"></div>
            <div class="block-image">
              <img alt="Warm meals &amp; shelter" src="/large.png"
                   srcset="/large.png 2560w, /medium.png 768w, /small.png 300w">
            </div>
          </div>
          <div class="slide"><div class="block-image"><img src="javascript:invalid"></div></div>
          <div class="slide" data-href="https://www.trm.org/donate/">
            <div class="block-image"><img src="//www.trm.org/donate.png" alt=""></div>
          </div>
          <div class="slide" data-href="javascript:invalid">
            <div class="block-image"><img src="/information.png" alt="Information"></div>
          </div>
        </div>
      </div>` },
  }));

  const banner = await getHomeCarousel();
  expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/pages/17355?_fields=link%2Ccontent.rendered'));
  expect(banner.autoplayMs).toBe(3000);
  expect(banner.slides).toEqual([
    {
      imageUrl: 'https://www.trm.org/large.png', label: 'Warm meals & shelter', title: 'Holidays',
      url: 'https://www.trm.org/holidays/?ref=home&campaign=winter',
      sources: [
        { uri: 'https://www.trm.org/small.png', width: 300 },
        { uri: 'https://www.trm.org/medium.png', width: 768 },
        { uri: 'https://www.trm.org/large.png', width: 2560 },
      ],
    },
    {
      imageUrl: 'https://www.trm.org/donate.png', label: 'Donate', title: 'Donate',
      url: 'https://www.trm.org/donate/', sources: [],
    },
    {
      imageUrl: 'https://www.trm.org/information.png', label: 'Information', title: '',
      url: null, sources: [],
    },
  ]);
});

test('Updates reject HTTP errors', async () => {
  fetch.mockResolvedValueOnce(response({}, false));
  await expect(getUpdates()).rejects.toThrow('WordPress request failed');
});

test('Post mapping uses WordPress image sizes for cards and thumbnails', async () => {
  const post = wpPost({ id: 9, title: 'Story' });
  post._embedded['wp:featuredmedia'] = [{
    source_url: 'https://www.trm.org/full.jpg',
    media_details: { sizes: {
      medium_large: { source_url: 'https://www.trm.org/medium.jpg' },
      thumbnail: { source_url: 'https://www.trm.org/thumb.jpg' },
    } },
  }];
  fetch.mockResolvedValueOnce(response([post]));
  const result = await getArticles(1, 5);
  expect(fetch).toHaveBeenCalledWith(expect.stringContaining('per_page=5'));
  expect(result.articles[0]).toEqual(expect.objectContaining({
    image: 'https://www.trm.org/medium.jpg',
    imageOriginal: 'https://www.trm.org/full.jpg',
    imageThumbnail: 'https://www.trm.org/thumb.jpg',
    contentHtml: '',
  }));
});

test('Updates request featured media so update photos can load', async () => {
  const post = wpPost({ id: 10, title: 'Update', kind: 'updates' });
  post._embedded['wp:featuredmedia'] = [{ source_url: 'https://www.trm.org/update.jpg' }];
  fetch.mockResolvedValueOnce(response([post]));
  const updates = await getUpdates();
  expect(fetch).toHaveBeenCalledWith(expect.stringContaining('_embed=wp%3Afeaturedmedia%2Cauthor'));
  expect(updates[0].image).toBe('https://www.trm.org/update.jpg');
});

test('Events service maps the public Events Calendar response', async () => {
  fetch.mockResolvedValueOnce(response({ events: [{
    id: 7, title: 'Dinner &amp; Music', description: '<p>Join us</p>',
    start_date: '2026-11-15 17:00:00', end_date: '2026-11-15 19:00:00',
    venue: { venue: 'Main Hall', address: '425 S Tacoma Way', city: 'Tacoma', state: 'WA' },
    image: { url: 'https://www.trm.org/dinner.jpg' }, cost: 'Free',
  }], total: 1, total_pages: 1 }));
  const result = await getEvents({ perPage: 50, startDate: '2026-11-01', endDate: '2026-11-30' });
  expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/wp-json/tribe/events/v1/events?page=1&per_page=50&start_date=2026-11-01&end_date=2026-11-30'));
  expect(result.events[0]).toEqual(expect.objectContaining({
    title: 'Dinner & Music', description: 'Join us', venue: 'Main Hall',
    address: '425 S Tacoma Way, Tacoma, WA', image: 'https://www.trm.org/dinner.jpg',
  }));
});
