import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo, AppState, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { colors } from '../theme/colors';
import { normalizeResourceLink } from '../utils/openResourceLink';

const DEFAULT_AUTOPLAY_MS = 3000;

export default function HomeBannerCarousel({ slides, autoplayMs, focused, onOpen }) {
  const scrollView = useRef(null);
  const currentPage = useRef(0);
  const [width, setWidth] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(true);
  const [inForeground, setInForeground] = useState(
    () => AppState.currentState === null || AppState.currentState === 'active',
  );
  const { scale } = useWindowDimensions();
  const height = width * 9 / 16;
  const canAutoplay = slides.length > 1 && !reduceMotion;
  const rotationInterval = autoplayMs || DEFAULT_AUTOPLAY_MS;
  const isWeb = Platform.OS === 'web';

  useEffect(() => {
    let subscribed = true;
    let motionChanged = false;
    const motionSubscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (value) => {
      motionChanged = true;
      setReduceMotion(value);
    });
    AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (subscribed && !motionChanged) setReduceMotion(value);
    }).catch(() => {});
    const appSubscription = AppState.addEventListener('change', (state) => {
      setInForeground(state === 'active');
    });
    return () => {
      subscribed = false;
      motionSubscription?.remove();
      appSubscription.remove();
    };
  }, []);

  useEffect(() => {
    scrollView.current?.scrollTo({ x: currentPage.current * width, animated: false });
  }, [width]);

  useEffect(() => {
    if (!width || !focused || !inForeground || !canAutoplay || dragging) return;
    const nextIndex = (activeIndex + 1) % slides.length;
    const timer = setTimeout(() => {
      scrollView.current?.scrollTo({ x: nextIndex * width, animated: nextIndex !== 0 });
    }, rotationInterval);
    return () => clearTimeout(timer);
  }, [activeIndex, canAutoplay, dragging, focused, inForeground, rotationInterval, slides.length, width]);

  const updatePage = ({ nativeEvent }) => {
    const index = Math.max(0, Math.min(slides.length - 1, Math.round(nativeEvent.contentOffset.x / width)));
    if (currentPage.current !== index) {
      currentPage.current = index;
      setActiveIndex(index);
    }
  };

  return (
    <View
      testID="home-banner-carousel"
      style={styles.carousel}
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
    >
      <View style={[styles.artwork, width > 0 && { height }]}>
        {width > 0 && (
          <ScrollView
            ref={scrollView}
            testID="home-banner-pages"
            style={{ height }}
            horizontal
            pagingEnabled
            scrollEnabled={slides.length > 1}
            showsHorizontalScrollIndicator={false}
            onScroll={updatePage}
            onScrollBeginDrag={() => setDragging(true)}
            onScrollEndDrag={() => setDragging(false)}
            scrollEventThrottle={16}
          >
            {slides.map((slide, index) => {
              const size = slide.sources.find((source) => source.width >= width * scale);
              const uri = size?.uri || slide.imageUrl;
              const active = index === activeIndex;
              const artwork = (
                <Image
                  source={{ uri }}
                  style={styles.image}
                  contentFit="contain"
                  cachePolicy="memory-disk"
                  accessible={false}
                />
              );
              return (
                <View
                  key={`${slide.imageUrl}-${index}`}
                  style={{ width, height }}
                  accessibilityElementsHidden={!active}
                  importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}
                  aria-hidden={!active}
                >
                  {slide.url ? (
                    <Pressable
                      style={styles.image}
                      accessibilityRole="link"
                      accessibilityLabel={slide.label}
                      tabIndex={active ? 0 : -1}
                      href={isWeb ? normalizeResourceLink(slide.url) : undefined}
                      hrefAttrs={isWeb ? { target: '_blank', rel: 'noopener noreferrer' } : undefined}
                      onPress={isWeb ? undefined : () => onOpen(slide.url, slide.title)}
                    >
                      {artwork}
                    </Pressable>
                  ) : (
                    <View style={styles.image} accessible accessibilityRole="image" accessibilityLabel={slide.label}>
                      {artwork}
                    </View>
                  )}
                </View>
              );
            })}
          </ScrollView>
        )}
      </View>
      {slides.length > 1 && (
        <View style={styles.controls}>
          {slides.map((slide, index) => (
            <Pressable
              key={`${slide.imageUrl}-${index}`}
              accessibilityRole="button"
              accessibilityLabel={`Show banner ${index + 1} of ${slides.length}`}
              accessibilityState={{ selected: index === activeIndex }}
              onPress={() => scrollView.current?.scrollTo({ x: index * width, animated: !reduceMotion })}
              style={styles.control}
            >
              <View style={[styles.dot, index === activeIndex && styles.activeDot]} />
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  carousel: { marginHorizontal: 20, marginTop: 20 },
  artwork: { aspectRatio: 16 / 9, borderRadius: 16, overflow: 'hidden', backgroundColor: colors.warm },
  image: { width: '100%', height: '100%' },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap' },
  control: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4, borderWidth: 1, borderColor: colors.primary },
  activeDot: { backgroundColor: colors.primary },
});
