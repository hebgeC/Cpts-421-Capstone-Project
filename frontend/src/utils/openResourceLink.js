import { Linking } from 'react-native';

// Published WordPress content still links to these retired addresses.
const REPLACED_WEB_ADDRESSES = new Map([
  ['pugetsound.va.gov', 'https://www.va.gov/puget-sound-health-care/'],
  ['rescuetacoma.dreamhosters.com/how-can-you-help/give-online', 'https://www.trm.org/donate/'],
  ['lifecentertacoma.com', 'https://www.lifecenter.com/'],
  ['lifecenterdowntown.com', 'https://www.lifecenter.com/locations'],
]);

export function normalizeResourceLink(url) {
  if (typeof url !== 'string') return url;
  const target = url.trim();
  const phoneNumber = target.match(/^http:\/\/(\d{3}-\d{3}-\d{4})\/?$/i)?.[1];
  if (phoneNumber) return `tel:${phoneNumber.replace(/-/g, '')}`;

  const secureTarget = target
    .replace(/^http:\/\/(?:www\.)?trm\.org(?=[/?#]|$)/i, 'https://www.trm.org')
    .replace(/^http:\/\//i, 'https://')
    .replace(/^emailto:/i, 'mailto:');
  if (!isWebResource(secureTarget)) return secureTarget;

  const address = secureTarget.match(/^[^?#]+/)[0];
  const key = address.replace(/^https:\/\/(?:www\.)?/i, '').replace(/\/$/, '').toLowerCase();
  const replacement = REPLACED_WEB_ADDRESSES.get(key);
  return replacement ? replacement + secureTarget.slice(address.length) : secureTarget;
}

export function isWebResource(url) {
  return typeof url === 'string' && /^https?:\/\/[^/\s]/i.test(url);
}

export function openResourceLink(navigation, url, title) {
  const target = normalizeResourceLink(url);
  if (isWebResource(target)) {
    navigation.navigate('WebView', { url: target, title });
  } else if (typeof target === 'string' && /^(tel|mailto):/i.test(target)) {
    Linking.openURL(target).catch(() => {
      // The device may not have a phone or email handler.
    });
  }
}
