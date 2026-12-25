import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Dimensions, Image, PanResponder, StyleSheet, Text, View } from 'react-native';
import { posterUrl, type Movie, type SwipeDirection } from '@stopscrolling/core';

const W = Dimensions.get('window').width;
const THRESHOLD = 110;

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

  useEffect(() => () => pos.stopAnimation(), [pos]);

  const pan = useMemo(
    () =>
      // The ref is read when the gesture ends, not while rendering.
      // eslint-disable-next-line react-hooks/refs
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onPanResponderMove: Animated.event([null, { dx: pos.x, dy: pos.y }], {
          useNativeDriver: false,
        }),
        onPanResponderRelease: (_, g) => {
          const dir = g.dx > THRESHOLD ? 'like' : g.dx < -THRESHOLD ? 'dislike' : null;
          if (!dir)
            return void Animated.spring(pos, {
              toValue: { x: 0, y: 0 },
              useNativeDriver: false,
            }).start();
          Animated.timing(pos, {
            toValue: { x: dir === 'like' ? W * 1.5 : -W * 1.5, y: g.dy },
            duration: 180,
            useNativeDriver: false,
          }).start(({ finished }) => {
            // Stopped halfway: a button already answered this movie.
            if (finished) cb.current(dir);
          });
        },
      }),
    [pos],
  );

  const rotate = pos.x.interpolate({
    inputRange: [-W, 0, W],
    outputRange: ['-15deg', '0deg', '15deg'],
  });
  const likeOp = pos.x.interpolate({
    inputRange: [0, THRESHOLD],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const nopeOp = pos.x.interpolate({
    inputRange: [-THRESHOLD, 0],
    outputRange: [1, 0],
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
      <Animated.Text style={[s.badge, s.like, { opacity: likeOp }]}>ME GUSTA</Animated.Text>
      <Animated.Text style={[s.badge, s.nope, { opacity: nopeOp }]}>NO ME GUSTA</Animated.Text>
      <View style={s.info}>
        <Text style={s.title}>{movie.title}</Text>
        <Text style={s.meta}>
          {movie.year ? `${movie.year}  ·  ` : ''}★ {movie.voteAverage.toFixed(1)}
        </Text>
        <Text style={s.overview} numberOfLines={3}>
          {movie.overview}
        </Text>
      </View>
    </Animated.View>
  );
}

export const NoPoster = () => (
  <View
    style={s.noPoster}
    importantForAccessibility="no-hide-descendants"
    accessibilityElementsHidden
  >
    <Text style={{ fontSize: 72 }}>🎬</Text>
  </View>
);

const s = StyleSheet.create({
  noPoster: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#21212c',
  },
  card: { flex: 1, borderRadius: 24, overflow: 'hidden', backgroundColor: '#17171f' },
  meta: { color: '#ccc', fontSize: 13, marginTop: 2 },
  info: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 18,
    paddingTop: 40,
    backgroundColor: '#000b',
  },
  title: { color: '#fff', fontSize: 21, fontWeight: '800' },
  overview: { color: '#ddd', marginTop: 4, fontSize: 13 },
  badge: {
    position: 'absolute',
    top: 28,
    fontSize: 24,
    fontWeight: '800',
    borderWidth: 3,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  like: { left: 20, color: '#34d399', borderColor: '#34d399', transform: [{ rotate: '-12deg' }] },
  nope: {
    right: 16,
    fontSize: 20,
    color: '#fb7185',
    borderColor: '#fb7185',
    transform: [{ rotate: '12deg' }],
  },
});
