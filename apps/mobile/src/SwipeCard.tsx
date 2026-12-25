import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Dimensions, Image, PanResponder, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  SWIPE,
  SWIPE_DISTANCE,
  posterUrl,
  swipeDirection,
  titleSize,
  type Movie,
  type SwipeDirection,
} from '@stopscrolling/core';
import { C, DISPLAY } from './theme';

const { width: W, height: H } = Dimensions.get('window');
const TITLE = { short: 30, medium: 24, long: 19 };

/** Remount it for every movie (`key`): the card that leaves stays away until the next one. */
export function SwipeCard({
  movie,
  onSwipe,
}: {
  movie: Movie;
  onSwipe: (d: SwipeDirection) => void;
}) {
  const [pos] = useState(() => new Animated.ValueXY());
  const cb = useRef(onSwipe);
  useEffect(() => {
    cb.current = onSwipe;
  });
  const startedAt = useRef(0);

  useEffect(() => () => pos.stopAnimation(), [pos]);

  const pan = useMemo(() => {
    const putBack = () =>
      Animated.spring(pos, { toValue: { x: 0, y: 0 }, useNativeDriver: false }).start();
    return (
      // The refs are read during the gesture, not while rendering.
      // eslint-disable-next-line react-hooks/refs
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onPanResponderGrant: (e) => {
          startedAt.current = e.nativeEvent.timestamp;
        },
        // Down means nothing, so the card does not follow.
        onPanResponderMove: (_, g) => pos.setValue({ x: g.dx, y: Math.min(0, g.dy) }),
        onPanResponderRelease: (e, g) => {
          const time = e.nativeEvent.timestamp - startedAt.current;
          const dir = swipeDirection(g.dx, Math.min(0, g.dy), time);
          if (!dir) return putBack();
          Animated.timing(pos, {
            toValue: {
              like: { x: W * 1.5, y: g.dy },
              dislike: { x: -W * 1.5, y: g.dy },
              skip: { x: 0, y: -H },
            }[dir],
            duration: 180,
            useNativeDriver: false,
          }).start(({ finished }) => {
            // Stopped halfway: a button already answered this movie.
            if (finished) cb.current(dir);
          });
        },
        onPanResponderTerminate: putBack,
      })
    );
  }, [pos]);

  const rotate = pos.x.interpolate({
    inputRange: [-W, 0, W],
    outputRange: ['-15deg', '0deg', '15deg'],
  });
  const fade = (value: Animated.Value, to: number) =>
    value.interpolate({
      inputRange: to > 0 ? [0, to] : [to, 0],
      outputRange: to > 0 ? [0, 1] : [1, 0],
      extrapolate: 'clamp',
    });

  return (
    <Animated.View
      {...pan.panHandlers}
      style={[s.card, { transform: [{ translateX: pos.x }, { translateY: pos.y }, { rotate }] }]}
    >
      {movie.posterPath ? (
        <Image
          source={{ uri: posterUrl(movie.posterPath)! }}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
        />
      ) : (
        <NoPoster />
      )}
      <Animated.Text style={[s.stamp, s.like, { opacity: fade(pos.x, SWIPE_DISTANCE) }]}>
        {SWIPE.like}
      </Animated.Text>
      <Animated.Text style={[s.stamp, s.nope, { opacity: fade(pos.x, -SWIPE_DISTANCE) }]}>
        {SWIPE.dislike}
      </Animated.Text>
      <LinearGradient colors={['#0000', '#000c', '#000e']} locations={[0, 0.3, 1]} style={s.info}>
        <Text
          style={[s.title, { fontSize: TITLE[titleSize(movie.title)] }]}
          numberOfLines={4}
          maxFontSizeMultiplier={1.4}
        >
          {movie.title}
        </Text>
        <Meta movie={movie} />
        {!!movie.overview && (
          <Text style={s.overview} numberOfLines={3} maxFontSizeMultiplier={1.4}>
            {movie.overview}
          </Text>
        )}
      </LinearGradient>
    </Animated.View>
  );
}

/** Year and rating. A movie nobody has rated has no rating, not a zero. */
export const Meta = ({ movie }: { movie: Movie }) => (
  <Text style={s.meta}>
    {[movie.year, movie.voteAverage > 0 && `★ ${movie.voteAverage.toFixed(1)}`]
      .filter(Boolean)
      .join('   ')}
  </Text>
);

/** A sign with no letters yet. */
export const NoPoster = () => (
  <View
    style={s.noPoster}
    importantForAccessibility="no-hide-descendants"
    accessibilityElementsHidden
  >
    {[0, 1, 2, 3, 4, 5].map((i) => (
      <View key={i} style={s.rail} />
    ))}
  </View>
);

const s = StyleSheet.create({
  noPoster: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'space-evenly',
    backgroundColor: C.surface2,
  },
  rail: { height: 3, backgroundColor: C.line, opacity: 0.55 },
  card: { flex: 1, borderRadius: 10, overflow: 'hidden', backgroundColor: C.surface2 },
  info: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 16, paddingTop: 56 },
  title: { color: C.text, fontFamily: DISPLAY },
  meta: { color: C.text, fontSize: 15, marginTop: 2, fontVariant: ['tabular-nums'] },
  overview: { color: C.text, marginTop: 4, fontSize: 14, lineHeight: 20 },
  // Ink on a solid colour, so it reads on any poster.
  stamp: {
    position: 'absolute',
    top: 24,
    borderRadius: 4,
    overflow: 'hidden',
    paddingHorizontal: 14,
    paddingVertical: 6,
    color: C.ink,
    fontFamily: DISPLAY,
    fontSize: 28,
    textTransform: 'uppercase',
  },
  like: { left: 18, backgroundColor: C.accent, transform: [{ rotate: '-8deg' }] },
  nope: { right: 18, backgroundColor: C.sign, transform: [{ rotate: '8deg' }] },
});
