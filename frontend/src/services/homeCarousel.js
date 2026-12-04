import { DomUtils, parseDocument } from 'htmlparser2';

function hasClass(node, name) {
  return node.attribs?.class?.split(/\s+/).includes(name);
}

function resolveWebUrl(value, pageUrl) {
  const url = value?.trim();
  if (!url || url.startsWith('#') || /[\s\\]/.test(url)) return null;

  // WordPress serves the front page from the site root.
  const origin = pageUrl.match(/^https?:\/\/[^/?#]+/i)?.[0];
  let absolute = url;
  if (url.startsWith('//')) {
    absolute = origin && `${origin.split(':')[0]}:${url}`;
  } else if (!/^[a-z][\w+.-]*:/i.test(url)) {
    absolute = origin && `${origin}/${url.replace(/^\//, '')}`;
  }
  return absolute && /^https?:\/\/[^/?#@]+(?:[/?#]|$)/i.test(absolute) ? absolute : null;
}

function destinationTitle(url) {
  if (!url) return '';
  const [, host, path] = url.match(/^https?:\/\/([^/?#]+)([^?#]*)/i);
  const segment = path.split('/').filter(Boolean).pop();
  if (!segment) return host.replace(/^www\./i, '');
  const words = segment.replace(/[-_]+/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function readSlide(node, pageUrl) {
  const artwork = DomUtils.findOne((child) => hasClass(child, 'block-image'), node.children, true);
  const image = artwork && DomUtils.findOne((child) => child.name === 'img', artwork.children, true);
  const imageUrl = resolveWebUrl(image?.attribs.src, pageUrl);
  if (!imageUrl) return [];

  const sources = (image.attribs.srcset || '').split(',').flatMap((candidate) => {
    const [, path, width] = candidate.trim().match(/^(\S+)\s+(\d+)w$/) || [];
    const uri = resolveWebUrl(path, pageUrl);
    return uri && Number(width) > 0 ? [{ uri, width: Number(width) }] : [];
  }).sort((a, b) => a.width - b.width);
  const url = resolveWebUrl(node.attribs['data-href'], pageUrl);
  const title = destinationTitle(url);
  const label = image.attribs.alt?.trim() || title || 'TRM banner';

  return [{ imageUrl, sources, url, title, label }];
}

export function parseHomeCarousel(html, pageUrl) {
  const { children } = parseDocument(html || '');
  const carousel = DomUtils.findOne((node) => hasClass(node, 'hero-carousel'), children, true);
  const track = carousel && DomUtils.findOne((node) => hasClass(node, 'slides'), carousel.children, false);
  if (!track) return { slides: [], autoplayMs: 0 };

  const slides = track.children
    .filter((node) => hasClass(node, 'slide'))
    .flatMap((node) => readSlide(node, pageUrl));
  const seconds = Number(carousel.attribs['data-autoplayspeed']);
  const autoplayMs = carousel.attribs['data-autoplay'] === '1' && Number.isFinite(seconds) && seconds > 0
    ? seconds * 1000
    : 0;

  return { slides, autoplayMs };
}
