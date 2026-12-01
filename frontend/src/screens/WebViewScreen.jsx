import { colors } from '../theme/colors';
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, SafeAreaView, ActivityIndicator, Platform } from 'react-native';
import { WebView } from 'react-native-webview';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Ionicons as Icon } from '@expo/vector-icons';
import { isWebResource, openResourceLink } from '../utils/openResourceLink';

export default function WebViewScreen() {
  const navigation = useNavigation();
  const { params } = useRoute();
  const url = params?.url;
  const title = params?.title || 'Website';

  function shouldLoad({ url: nextUrl, isTopFrame }) {
    if (isWebResource(nextUrl) || nextUrl === 'about:blank') return true;
    if (isTopFrame !== false) openResourceLink(navigation, nextUrl, title);
    return false;
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity accessibilityLabel="Go back" onPress={() => navigation.goBack()} style={styles.backBtn} activeOpacity={0.7}>
          <Icon name="chevron-back" size={22} color={colors.ink} />
        </TouchableOpacity>
        <Text style={styles.title} numberOfLines={1}>{title}</Text>
        <View style={styles.backBtn} />
      </View>
      {!isWebResource(url) ? (
        <Text style={styles.unavailable}>This web page is unavailable.</Text>
      ) : Platform.OS === 'web' ? (
        <iframe
          title={title}
          src={url}
          sandbox="allow-forms allow-scripts"
          style={{ flex: 1, width: '100%', border: 0 }}
        />
      ) : (
        <WebView
          source={{ uri: url }}
          originWhitelist={['*']}
          onShouldStartLoadWithRequest={shouldLoad}
          onOpenWindow={({ nativeEvent: { targetUrl } }) => {
            if (isWebResource(targetUrl)) navigation.push('WebView', { url: targetUrl, title });
          }}
          startInLoadingState
          renderLoading={() => (
            <View style={styles.loader}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.warm,
    backgroundColor: '#FFFFFF',
  },
  backBtn: { width: 36, alignItems: 'center' },
  title: { flex: 1, fontSize: 16, fontWeight: '700', color: colors.ink, textAlign: 'center' },
  loader: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  unavailable: { padding: 24, color: colors.muted, textAlign: 'center' },
});
