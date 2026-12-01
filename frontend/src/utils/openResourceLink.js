import { Linking } from 'react-native';

export function isWebResource(url) {
  return typeof url === 'string' && /^https?:\/\/[^/\s]/i.test(url);
}

export function openResourceLink(navigation, url, title) {
  if (isWebResource(url)) {
    navigation.navigate('WebView', { url, title });
  } else if (typeof url === 'string' && /^(tel|mailto):/i.test(url)) {
    Linking.openURL(url).catch(() => {
      // The device may not have a phone or email handler.
    });
  }
}
