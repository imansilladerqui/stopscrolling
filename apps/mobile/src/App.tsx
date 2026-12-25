import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import {
  Linking,
  ActivityIndicator,
  Dimensions,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Picker } from '@react-native-picker/picker';
import {
  KVStorage,
  Session,
  TmdbClient,
  LANDING,
  ERRORS,
  RECOMMEND,
  SETUP,
  SWIPE,
  detectCountryFromRuntime,
  posterUrl,
  titleSize,
  watchLink,
  type Country,
  type Movie,
  type Provider,
} from '@stopscrolling/core';
import cartelera from '../assets/fonts/ArchivoCartelera.ttf';
import { Cross, Heart, Logo } from './Icons';
import { Meta, NoPoster, SwipeCard } from './SwipeCard';
import { C, DISPLAY } from './theme';

const key = process.env.EXPO_PUBLIC_TMDB_KEY ?? '';
const apiUrl = process.env.EXPO_PUBLIC_API_URL; // e.g. https://tu-app.vercel.app/api/tmdb (keeps the key on the server)
const configured = !!(key || apiUrl);
const api = new TmdbClient(apiUrl ? { proxyUrl: apiUrl } : key);
const store = new KVStorage(AsyncStorage);

const SIGN = { short: 44, medium: 34, long: 24 };

function Btn({
  label,
  onPress,
  secondary,
  disabled,
  style,
}: {
  label: string;
  onPress: () => void;
  secondary?: boolean;
  disabled?: boolean;
  style?: object;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        s.btn,
        secondary ? s.btn2 : { backgroundColor: disabled ? C.surface2 : C.accent },
        pressed && s.pressed,
        style,
      ]}
    >
      <Text style={[s.btnText, { color: secondary ? C.text : disabled ? C.muted : C.ink }]}>
        {label}
      </Text>
    </Pressable>
  );
}

function Round({
  label,
  yes,
  children,
  onPress,
}: {
  label: string;
  yes?: boolean;
  children: ReactNode;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [s.round, yes && s.roundYes, pressed && s.pressed]}
    >
      {children}
    </Pressable>
  );
}

/** The lit cinema sign: it announces the app first, and then your movie. */
function Sign({ lead, title }: { lead?: string; title: string }) {
  return (
    <View style={s.sign}>
      <View style={s.signRail} />
      <View style={s.signBody}>
        {lead && <Text style={s.signLead}>{lead}</Text>}
        <Text
          accessibilityRole="header"
          maxFontSizeMultiplier={1.4}
          style={[s.signTitle, { fontSize: SIGN[titleSize(title)] }]}
        >
          {title}
        </Text>
      </View>
      <View style={s.signRail} />
    </View>
  );
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    [DISPLAY]: cartelera,
  });
  const session = useMemo(() => new Session(api, store), []);
  const phase = useSyncExternalStore(
    (cb) => session.subscribe(cb),
    () => session.phase,
  );
  useEffect(() => {
    if (configured) void session.start();
  }, [session]);

  if (!fontsLoaded && !fontError) return <View style={s.root} />;
  return (
    <SafeAreaProvider>
      <SafeAreaView style={s.root}>
        <StatusBar style="light" />
        <View style={s.header}>
          <View style={s.logoRow}>
            <Logo />
            <Text style={s.logo}>Stop Scrolling</Text>
          </View>
          {phase.name === 'recommend' && (
            <Pressable
              accessibilityRole="button"
              onPress={() => session.changeSettings()}
              hitSlop={8}
            >
              <Text style={s.chipText}>{RECOMMEND.change}</Text>
            </Pressable>
          )}
        </View>

        {!configured && (
          <Text style={s.muted}>
            Falta EXPO_PUBLIC_TMDB_KEY o EXPO_PUBLIC_API_URL (ver .env.example).
          </Text>
        )}
        {configured && phase.name === 'loading' && (
          <View style={s.center}>
            <ActivityIndicator color={C.accent} size="large" />
            <Text style={s.muted}>Buscando películas…</Text>
          </View>
        )}
        {phase.name === 'error' && (
          <View style={s.center}>
            <Text style={s.muted}>{phase.message}</Text>
            <Btn
              label="Reintentar"
              onPress={() => session.start()}
              style={{ alignSelf: 'stretch' }}
            />
          </View>
        )}
        {phase.name === 'setup' && <Setup session={session} />}

        {phase.name === 'onboarding' && (
          <>
            <View style={s.question}>
              <Text accessibilityRole="header" style={s.h2}>
                {SWIPE.title}
              </Text>
              <Text style={s.count}>
                {phase.index + 1} de {phase.deck.length}
              </Text>
            </View>
            <View style={s.dots}>
              {phase.deck.map((_, i) => (
                <View key={i} style={[s.dot, i < phase.index && s.dotDone]} />
              ))}
            </View>
            <View style={{ flex: 1 }}>
              <SwipeCard
                key={phase.deck[phase.index].id}
                movie={phase.deck[phase.index]}
                onSwipe={(d) => session.swipe(d)}
              />
            </View>
            <View style={s.actions}>
              <Round label={SWIPE.dislike} onPress={() => session.swipe('dislike')}>
                <Cross size={28} color={C.text} />
              </Round>
              <Pressable
                accessibilityRole="button"
                onPress={() => session.swipe('skip')}
                style={({ pressed }) => [s.pill, pressed && s.pressed]}
              >
                <Text style={s.pillText}>{SWIPE.skip}</Text>
              </Pressable>
              <Round yes label={SWIPE.like} onPress={() => session.swipe('like')}>
                <Heart size={30} color={C.ink} />
              </Round>
            </View>
          </>
        )}

        {phase.name === 'recommend' && phase.movie && (
          <>
            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={{ gap: 16, paddingBottom: 8 }}
              showsVerticalScrollIndicator={false}
            >
              <Sign lead={RECOMMEND.lead} title={phase.movie.title} />
              <View style={s.poster}>
                {phase.movie.posterPath ? (
                  <Image
                    source={{ uri: posterUrl(phase.movie.posterPath)! }}
                    style={StyleSheet.absoluteFill}
                    resizeMode="cover"
                  />
                ) : (
                  <NoPoster />
                )}
              </View>
              <Meta movie={phase.movie} />
              {!!phase.movie.overview && <Text style={s.overview}>{phase.movie.overview}</Text>}
            </ScrollView>
            {/* Outside the scroll: what to do is always in sight. */}
            <View style={{ gap: 10 }}>
              {phase.chosen && (
                <Text accessibilityLiveRegion="polite" style={s.count}>
                  {RECOMMEND.chosen}
                </Text>
              )}
              <Watch session={session} movie={phase.movie} />
              <View style={s.row}>
                <Btn
                  secondary
                  label={RECOMMEND.watched}
                  onPress={() => session.watched()}
                  style={{ flex: 1 }}
                />
                <Btn
                  secondary
                  label={RECOMMEND.another}
                  onPress={() => session.another()}
                  style={{ flex: 1 }}
                />
              </View>
            </View>
          </>
        )}
        {phase.name === 'recommend' && !phase.movie && (
          <View style={s.center}>
            <Text style={s.h2}>Listo</Text>
            <Text style={s.muted}>{RECOMMEND.end}</Text>
          </View>
        )}
        <Text style={s.footer}>Datos de TMDB · Disponibilidad por JustWatch</Text>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function Watch({ session, movie }: { session: Session; movie: Movie }) {
  if (!session.settings) return null;
  const { label, url } = watchLink(movie, session.settings.providerId, session.settings.country);
  return (
    <Btn
      label={label}
      onPress={() => {
        void Linking.openURL(url);
        void session.watch();
      }}
    />
  );
}

function Setup({ session }: { session: Session }) {
  const [countries, setCountries] = useState<Country[]>([]);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [country, setCountry] = useState(session.settings?.country ?? detectCountryFromRuntime());
  const [provider, setProvider] = useState<number | null>(session.settings?.providerId ?? null);

  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [choosing, setChoosing] = useState(false);

  useEffect(() => {
    let current = true;
    api.countries().then(
      (list) => {
        if (!current) return;
        setCountries(list);
        if (!session.settings) setCountry(detectCountryFromRuntime(list.map((c) => c.code)));
      },
      () => current && setStatus('error'),
    );
    return () => {
      current = false;
    };
  }, [session, attempt]);
  useEffect(() => {
    // The answer for a country the user has already left must not be shown.
    let current = true;
    api.providers(country).then(
      (list) => {
        if (!current) return;
        setProviders(list);
        setStatus((s) => (s === 'error' ? s : 'ready'));
      },
      () => current && setStatus('error'),
    );
    return () => {
      current = false;
    };
  }, [country, attempt]);

  const retry = () => {
    setStatus('loading');
    setAttempt((n) => n + 1);
  };

  return (
    <ScrollView contentContainerStyle={{ gap: 18 }} showsVerticalScrollIndicator={false}>
      <Sign title={LANDING.title} />
      <Text style={s.muted}>{LANDING.subtitle}</Text>
      {status === 'error' ? (
        <View style={{ gap: 14 }}>
          <Text style={s.muted}>{ERRORS.setup}</Text>
          <Btn secondary label={SETUP.retry} onPress={retry} />
        </View>
      ) : (
        <>
          <View>
            <Text style={s.label}>País</Text>
            {/* On iOS the picker is a tall wheel: it opens only when it is needed. */}
            {Platform.OS === 'ios' && (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: choosing }}
                onPress={() => setChoosing((open) => !open)}
                style={[s.picker, s.country]}
              >
                <Text style={s.pname}>
                  {countries.find((c) => c.code === country)?.name ?? country}
                </Text>
                <Text style={s.chipText}>{choosing ? 'Listo' : 'Cambiar'}</Text>
              </Pressable>
            )}
            {(Platform.OS !== 'ios' || choosing) && (
              <View style={s.picker}>
                <Picker
                  selectedValue={country}
                  onValueChange={(v) => {
                    setCountry(v);
                    setProvider(null);
                    setProviders([]);
                    setStatus('loading');
                  }}
                  dropdownIconColor={C.text}
                  style={{ color: C.text }}
                  itemStyle={{ color: C.text }}
                >
                  {countries.map((c) => (
                    <Picker.Item key={c.code} label={c.name} value={c.code} />
                  ))}
                </Picker>
              </View>
            )}
          </View>
          <View>
            <Text style={s.label}>Plataforma</Text>
            {status === 'loading' && <Text style={s.muted}>{SETUP.loading}</Text>}
            {status === 'ready' && !providers.length && (
              <Text style={s.muted}>{SETUP.noProviders}</Text>
            )}
            <View style={s.grid}>
              {providers.map((p) => (
                <Pressable
                  key={p.id}
                  onPress={() => setProvider(p.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: provider === p.id }}
                  style={[s.platform, provider === p.id && s.platformOn]}
                >
                  {p.logoPath && (
                    <Image
                      source={{ uri: posterUrl(p.logoPath, 'w92') ?? undefined }}
                      style={s.plogo}
                    />
                  )}
                  <Text style={s.pname} numberOfLines={2}>
                    {p.name}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        </>
      )}
      {session.settings && <Text style={s.muted}>{SETUP.restart}</Text>}
      <Btn
        label="Empezar"
        disabled={!provider || status !== 'ready'}
        onPress={() => session.chooseSettings({ country, providerId: provider! })}
      />
      {session.canCancelSettings && (
        <Btn secondary label={SETUP.back} onPress={() => session.cancelSettings()} />
      )}
      <View style={{ gap: 12, marginTop: 8 }}>
        {LANDING.steps.map((step, i) => (
          <View key={step.title} style={{ flexDirection: 'row', gap: 12 }}>
            <Text style={s.stepNumber}>{i + 1}.</Text>
            <View style={{ flex: 1 }}>
              <Text style={s.pillText}>{step.title}</Text>
              <Text style={s.muted}>{step.text}</Text>
            </View>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg, paddingHorizontal: 20, paddingTop: 8, gap: 16 },
  header: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logo: { color: C.text, fontFamily: DISPLAY, fontSize: 24 },
  chipText: { color: C.text, fontSize: 14, textDecorationLine: 'underline' },
  sign: { backgroundColor: C.sign, borderRadius: 4, paddingVertical: 4, gap: 2 },
  signRail: {
    height: 5,
    borderTopWidth: 1.5,
    borderBottomWidth: 1.5,
    borderColor: C.ink,
    opacity: 0.45,
  },
  signBody: { paddingHorizontal: 16, paddingVertical: 8 },
  signLead: { color: C.ink, fontSize: 16, fontWeight: '600' },
  signTitle: { color: C.ink, fontFamily: DISPLAY, textTransform: 'uppercase' },
  h2: { color: C.text, fontFamily: DISPLAY, fontSize: 36 },
  question: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  count: { color: C.text, fontSize: 16, fontWeight: '600', fontVariant: ['tabular-nums'] },
  label: { color: C.text, fontSize: 15, fontWeight: '600', marginBottom: 6 },
  muted: { color: C.muted, fontSize: 15, lineHeight: 22 },
  overview: { color: C.text, fontSize: 16, lineHeight: 24 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 },
  row: { flexDirection: 'row', gap: 10 },
  btn: {
    minHeight: 52,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btn2: { borderWidth: 2, borderColor: C.line },
  btnText: { fontWeight: '700', fontSize: 17, textAlign: 'center' },
  pressed: { transform: [{ scale: 0.97 }] },
  picker: { borderWidth: 2, borderColor: C.line, borderRadius: 8, overflow: 'hidden' },
  country: { flexDirection: 'row', alignItems: 'center', minHeight: 48, padding: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
  platform: {
    width: '48.8%',
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: C.surface,
    borderRadius: 8,
    padding: 6,
    borderWidth: 3,
    borderColor: C.surface,
  },
  platformOn: { borderColor: C.accent },
  plogo: { width: 40, height: 40, borderRadius: 6 },
  pname: { color: C.text, fontWeight: '600', fontSize: 15, flex: 1 },
  stepNumber: { color: C.accent, fontFamily: DISPLAY, fontSize: 20, width: 20 },
  dots: { flexDirection: 'row', gap: 4 },
  dot: { flex: 1, height: 6, borderRadius: 1, borderWidth: 1.5, borderColor: C.line },
  dotDone: { backgroundColor: C.accent, borderColor: C.accent },
  actions: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 18,
  },
  pill: {
    minHeight: 48,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: C.line,
    paddingHorizontal: 18,
    justifyContent: 'center',
  },
  pillText: { color: C.text, fontWeight: '600', fontSize: 16 },
  round: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 2,
    borderColor: C.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundYes: { backgroundColor: C.accent, borderColor: C.accent },
  poster: {
    height: Math.min(440, Dimensions.get('window').height * 0.4),
    aspectRatio: 2 / 3,
    alignSelf: 'center',
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: C.surface,
  },
  footer: { color: C.muted, fontSize: 12, textAlign: 'center' },
});
