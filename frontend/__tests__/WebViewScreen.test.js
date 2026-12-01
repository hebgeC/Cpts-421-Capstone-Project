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
