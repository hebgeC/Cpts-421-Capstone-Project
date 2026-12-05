import { colors } from '../theme/colors';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, SafeAreaView,
  ActivityIndicator, Image as NativeImage, Platform,
} from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { Ionicons as Icon } from '@expo/vector-icons';
import { getArticles, getHomeCarousel, getSiteMap } from '../services/wordpress';
import { openResourceLink } from '../utils/openResourceLink';
import HomeBannerCarousel from '../components/HomeBannerCarousel';
import ScreenHeader from '../components/ScreenHeader';

const contactPages = getSiteMap().items.filter((item) => item.category === 'contact');
const BANNER_CACHE_MS = 5 * 60 * 1000;

function formatDate(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function FeaturedStoryImage({ article }) {
  const [uri, setUri] = useState(article.image);

  useEffect(() => { setUri(article.image); }, [article.id, article.image]);

  if (!uri) {
    return (
      <View style={styles.featuredImageBg}>
        <Icon name="heart" size={100} color="rgba(255,255,255,0.4)" />
      </View>
    );
  }

  return (
    <NativeImage
      testID="featured-story-image"
      source={{ uri }}
      style={styles.featuredImage}
      resizeMode="cover"
      onError={({ nativeEvent }) => {
        console.warn('Featured story photo failed to load:', uri, nativeEvent?.error);
        setUri(uri === article.image && article.imageOriginal && article.imageOriginal !== uri
          ? article.imageOriginal : null);
      }}
    />
  );
}

export default function HomeScreen({ navigation }) {
  const [articles, setArticles] = useState([]);
  const [banner, setBanner] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const isFocused = useIsFocused();
  const bannerRequest = useRef(null);
  const bannerExpiresAt = useRef(0);

  const load = useCallback(async () => {
    try {
      setError(null);
      setLoading(true);
      const articlesData = await getArticles(1, 1);
      setArticles((articlesData.articles || []).map((a) => ({ ...a, kind: 'articles' })));
    } catch (e) {
      setError('Could not load content. Please check your connection.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!isFocused || Date.now() < bannerExpiresAt.current) return;
    let focused = true;
    if (!bannerRequest.current) {
      bannerRequest.current = getHomeCarousel().finally(() => { bannerRequest.current = null; });
    }
    bannerRequest.current.then((result) => {
      if (!focused) return;
      bannerExpiresAt.current = Date.now() + BANNER_CACHE_MS;
      setBanner(result);
    }).catch(() => {
      if (focused) setBanner(null);
    });
    return () => { focused = false; };
  }, [isFocused]);

  const featured = articles[0];
  const bannerCount = banner?.slides.length ?? 0;

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <ScreenHeader title="Stories & news" />
        {Platform.OS === 'web' && <a href="#XRZQFLRF" />}

        {loading && (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        )}

        {!loading && error && (
          <View testID="home-error" style={styles.errorBox}>
            <Icon name="wifi-outline" size={24} color={colors.primary} />
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={load}>
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        )}

        {!loading && !error && (
          <View testID="home-ready">
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Featured Article</Text>
              <TouchableOpacity onPress={() => navigation.navigate('Explore', { screen: 'Landing', params: { section: 'articles' }, pop: true })}>
                <Text style={styles.seeAll}>See all</Text>
              </TouchableOpacity>
            </View>

            {featured ? (
              <TouchableOpacity
                style={styles.featuredCard}
                activeOpacity={0.92}
                onPress={() => navigation.navigate('Article', { article: featured })}
              >
                <FeaturedStoryImage article={featured} />
                <View style={styles.featuredOverlay}>
                  <View style={styles.featuredTag}>
                    <Text style={styles.featuredTagText}>FEATURED</Text>
                  </View>
                  <Text style={styles.featuredTitle} numberOfLines={2}>{featured.title}</Text>
                  <View style={styles.featuredMeta}>
                    <Icon name="time-outline" size={13} color="rgba(255,255,255,0.8)" />
                    <Text style={styles.featuredMetaText}>{formatDate(featured.date)}</Text>
                  </View>
                </View>
              </TouchableOpacity>
            ) : (
              <View style={styles.emptyState}>
                <Text style={styles.emptyStateText}>No stories available right now.</Text>
              </View>
            )}

          </View>
        )}

        {bannerCount > 0 && (
          <>
            <View style={styles.sectionHeader}>
              <Text accessibilityRole="header" style={styles.sectionTitle}>What's Happening</Text>
            </View>
            <HomeBannerCarousel
              key={JSON.stringify(banner.slides)}
              slides={banner.slides}
              autoplayMs={banner.autoplayMs}
              focused={isFocused}
              onOpen={(url, title) => openResourceLink(navigation, url, title)}
            />
          </>
        )}

        <View style={[styles.sectionHeader, bannerCount > 1 && styles.contactHeaderAfterCarousel]}>
          <Text style={styles.sectionTitle}>Get in touch</Text>
        </View>
        <View style={styles.contactRow}>
          {contactPages.map((item) => (
            <TouchableOpacity
              key={item.key}
              style={styles.contactButton}
              activeOpacity={0.88}
              accessibilityRole="button"
              accessibilityLabel={item.title}
              onPress={() => navigation.navigate('PageDetail', { slug: item.slug, title: item.title })}
            >
              <View style={styles.contactIcon}>
                <Icon name={item.icon} size={22} color={colors.primary} />
              </View>
              <Text style={styles.contactTitle}>{item.title}</Text>
              <Icon name="arrow-forward" size={16} color={colors.primary} />
            </TouchableOpacity>
          ))}
        </View>

        <View style={{ height: 20 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  loadingBox: { alignItems: 'center', paddingVertical: 50, gap: 14 },
  errorBox: { alignItems: 'center', paddingVertical: 40, paddingHorizontal: 30, gap: 12 },
  errorText: { fontSize: 14, color: colors.muted, textAlign: 'center', lineHeight: 20 },
  retryBtn: { backgroundColor: colors.primary, borderRadius: 8, paddingHorizontal: 24, paddingVertical: 10 },
  retryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  sectionHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, marginTop: 20, marginBottom: 12,
  },
  contactHeaderAfterCarousel: { marginTop: 4 },
  sectionTitle: {
    fontSize: 18, fontWeight: '700', color: colors.ink,
    borderBottomWidth: 3, borderBottomColor: colors.accent, paddingBottom: 4,
  },
  seeAll: { fontSize: 13, color: colors.primary, fontWeight: '600' },
  featuredCard: {
    marginHorizontal: 20, borderRadius: 20, overflow: 'hidden',
    height: 220, backgroundColor: colors.primary,
    shadowColor: colors.primary, shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.25, shadowRadius: 16, elevation: 8,
  },
  featuredImage: { width: '100%', height: 220 },
  featuredImageBg: {
    ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center',
  },
  featuredOverlay: {
    position: 'absolute', bottom: 0, left: 0, right: 0, padding: 20,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  featuredTag: {
    backgroundColor: colors.primary, borderLeftWidth: 4, borderLeftColor: colors.secondary,
    alignSelf: 'flex-start',
    borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4, marginBottom: 8,
  },
  featuredTagText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },
  featuredTitle: { color: '#FFFFFF', fontSize: 19, fontWeight: '800', lineHeight: 25, marginBottom: 10 },
  featuredMeta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  featuredMetaText: { color: 'rgba(255,255,255,0.8)', fontSize: 12 },
  emptyState: { alignItems: 'center', paddingVertical: 40, paddingHorizontal: 20 },
  emptyStateText: { fontSize: 14, color: colors.muted, fontStyle: 'italic' },
  contactRow: { flexDirection: 'row', paddingHorizontal: 20, gap: 10 },
  contactButton: {
    flex: 1, minHeight: 118, backgroundColor: colors.primarySoft, borderRadius: 16,
    padding: 14, justifyContent: 'space-between', alignItems: 'flex-start',
    borderBottomWidth: 3, borderBottomColor: colors.secondary,
  },
  contactIcon: {
    width: 36, height: 36, borderRadius: 10, backgroundColor: '#FFFFFF',
    alignItems: 'center', justifyContent: 'center',
  },
  contactTitle: { fontSize: 15, fontWeight: '700', color: colors.ink },
});
