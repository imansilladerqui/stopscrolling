import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { StatusBar } from 'expo-status-bar';
import {
  Linking,
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Picker } from '@react-native-picker/picker';
import { LinearGradient } from 'expo-linear-gradient';
import {
  KVStorage,
  Session,
  TmdbClient,
  LANDING,
  ERRORS,
  SETUP,
  detectCountryFromRuntime,
  posterUrl,
  watchLink,
  type Country,
  type Provider,
} from '@stopscrolling/core';
import { NoPoster, SwipeCard } from './SwipeCard';

const key = process.env.EXPO_PUBLIC_TMDB_KEY ?? '';
const apiUrl = process.env.EXPO_PUBLIC_API_URL; // e.g. https://tu-app.vercel.app/api/tmdb (keeps the key on the server)
const configured = !!(key || apiUrl);
const api = new TmdbClient(apiUrl ? { proxyUrl: apiUrl } : key);
const store = new KVStorage(AsyncStorage);

const C = {
  bg: '#0b0b10',
  surface: '#17171f',
  surface2: '#21212c',
  text: '#f5f5f7',
  muted: '#9a9aa8',
  accent: '#ff3d5a',
  accent2: '#ff8a3d',
  // Text on the gradient: white would not reach the minimum contrast.
  onAccent: '#16060a',
};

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
  const inner = <Text style={[s.btnText, !secondary && { color: C.onAccent }]}>{label}</Text>;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      style={[{ opacity: disabled ? 0.35 : 1 }, style]}
    >
      {secondary ? (
        <View style={[s.btn, s.btn2]}>{inner}</View>
      ) : (
        <LinearGradient
          colors={[C.accent, C.accent2]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={s.btn}
        >
          {inner}
        </LinearGradient>
      )}
    </Pressable>
  );
}

function Round({
  icon,
  label,
  color,
  onPress,
}: {
  icon: string;
  label: string;
  color: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [s.round, pressed && { transform: [{ scale: 0.92 }] }]}
    >
      <Text style={[s.roundText, { color }]}>{icon}</Text>
    </Pressable>
  );
}

export default function App() {
  const session = useMemo(() => new Session(api, store), []);
  const phase = useSyncExternalStore(
    (cb) => session.subscribe(cb),
    () => session.phase,
  );
  useEffect(() => {
    if (configured) void session.start();
  }, [session]);

  return (
    <SafeAreaProvider>
      <SafeAreaView style={s.root}>
        <StatusBar style="light" />
        <View style={s.header}>
          <View style={s.logoRow}>
            <LinearGradient colors={[C.accent, C.accent2]} style={s.logoIcon}>
              <Text>🎬</Text>
            </LinearGradient>
            <Text style={s.logo}>Stop Scrolling</Text>
          </View>
          {phase.name === 'recommend' && (
            <Pressable
              accessibilityRole="button"
              onPress={() => session.changeSettings()}
              style={s.chip}
            >
              <Text style={s.chipText}>Cambiar plataforma</Text>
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
            <View>
              <Text style={s.h2}>¿Te gusta?</Text>
              <Text style={s.sub}>
                Deslizá a la derecha si sí, a la izquierda si no · {phase.index + 1} de{' '}
                {phase.deck.length}
              </Text>
            </View>
            <View style={s.dots}>
              {phase.deck.map((_, i) => (
                <View key={i} style={[s.dot, i < phase.index && { backgroundColor: C.accent }]} />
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
              <Round
                icon="✕"
                label="No me gusta"
                color="#fb7185"
                onPress={() => session.swipe('dislike')}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="No la vi"
                onPress={() => session.swipe('skip')}
                style={s.pill}
              >
                <Text style={s.pillText}>🙈 No la vi</Text>
              </Pressable>
              <Round
                icon="♥"
                label="Me gusta"
                color="#34d399"
                onPress={() => session.swipe('like')}
              />
            </View>
          </>
        )}

        {phase.name === 'recommend' && (
          <ScrollView
            contentContainerStyle={{ gap: 14, paddingBottom: 8 }}
            showsVerticalScrollIndicator={false}
          >
            {phase.movie ? (
              <>
                <View style={s.tag}>
                  <Text style={s.tagText}>✨ Elegida para vos</Text>
                </View>
                {phase.movie.posterPath ? (
                  <Image
                    source={{ uri: posterUrl(phase.movie.posterPath)! }}
                    style={s.poster}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={[s.poster, { overflow: 'hidden' }]}>
                    <NoPoster />
                  </View>
                )}
                <Text style={s.recTitle}>{phase.movie.title}</Text>
                <Text style={s.muted}>
                  {phase.movie.year ? `${phase.movie.year}  ·  ` : ''}★{' '}
                  {phase.movie.voteAverage.toFixed(1)}
                </Text>
                <Text style={s.muted}>{phase.movie.overview}</Text>
                {session.settings &&
                  (() => {
                    const l = watchLink(
                      phase.movie!,
                      session.settings!.providerId,
                      session.settings!.country,
                    );
                    return (
                      <Btn
                        secondary
                        label={`▶ ${l.label}`}
                        onPress={() => void Linking.openURL(l.url)}
                      />
                    );
                  })()}
                <View style={s.row}>
                  <Btn
                    secondary
                    label="👁 Ya la vi"
                    onPress={() => session.watched()}
                    style={{ flex: 1 }}
                  />
                  <Btn
                    secondary
                    label="🙈 No la vi"
                    onPress={() => session.notSeen()}
                    style={{ flex: 1 }}
                  />
                </View>
                <View style={s.row}>
                  <Btn
                    secondary
                    label="👎 No me interesa"
                    onPress={() => session.skip()}
                    style={{ flex: 1 }}
                  />
                  <Btn label="♥ La veo" onPress={() => session.like()} style={{ flex: 1 }} />
                </View>
              </>
            ) : (
              <View style={s.center}>
                <Text style={s.h2}>Listo 🎉</Text>
                <Text style={s.muted}>
                  No hay más películas para recomendarte en esta plataforma.
                </Text>
              </View>
            )}
          </ScrollView>
        )}
        <Text style={s.footer}>Datos de TMDB · Disponibilidad por JustWatch</Text>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function Setup({ session }: { session: Session }) {
  const [countries, setCountries] = useState<Country[]>([]);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [country, setCountry] = useState(session.settings?.country ?? detectCountryFromRuntime());
  const [provider, setProvider] = useState<number | null>(session.settings?.providerId ?? null);

  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);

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
      <View>
        <Text style={[s.h2, { fontSize: 30 }]}>{LANDING.title}</Text>
        <Text style={s.sub}>{LANDING.subtitle}</Text>
        <View style={{ gap: 10, marginTop: 18 }}>
          {LANDING.steps.map((st, i) => (
            <View key={i} style={s.step}>
              <View style={s.stepIcon}>
                <Text style={{ fontSize: 20 }}>{st.icon}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.stepTitle}>
                  {i + 1}. {st.title}
                </Text>
                <Text style={s.stepText}>{st.text}</Text>
              </View>
            </View>
          ))}
        </View>
      </View>
      {status === 'error' ? (
        <View style={{ gap: 14 }}>
          <Text style={s.muted}>{ERRORS.setup}</Text>
          <Btn secondary label={SETUP.retry} onPress={retry} />
        </View>
      ) : (
        <>
          <View>
            <Text style={s.label}>PAÍS</Text>
            <View style={s.picker}>
              <Picker
                selectedValue={country}
                onValueChange={(v) => {
                  setCountry(v);
                  setProvider(null);
                  setProviders([]);
                  setStatus('loading');
                }}
                dropdownIconColor="#fff"
                style={{ color: '#fff' }}
                itemStyle={{ color: '#fff' }}
              >
                {countries.map((c) => (
                  <Picker.Item key={c.code} label={c.name} value={c.code} />
                ))}
              </Picker>
            </View>
          </View>
          <View>
            <Text style={s.label}>PLATAFORMA</Text>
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
                  <Text style={s.pname} numberOfLines={1}>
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
    </ScrollView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg, paddingHorizontal: 20, paddingTop: 8, gap: 16 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logoIcon: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: { color: C.text, fontSize: 20, fontWeight: '800' },
  chip: {
    backgroundColor: C.surface,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipText: { color: C.muted, fontSize: 13 },
  h2: { color: C.text, fontSize: 26, fontWeight: '800' },
  sub: { color: C.muted, fontSize: 14, marginTop: 6 },
  label: { color: C.muted, fontSize: 12, letterSpacing: 1, marginBottom: 8 },
  muted: { color: C.muted, fontSize: 14, lineHeight: 21 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 },
  row: { flexDirection: 'row', gap: 10 },
  btn: { paddingVertical: 15, borderRadius: 16, alignItems: 'center' },
  btn2: { backgroundColor: C.surface },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  picker: { backgroundColor: C.surface, borderRadius: 14, overflow: 'hidden' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  platform: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: C.surface,
    borderRadius: 16,
    padding: 12,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  platformOn: { borderColor: C.accent, backgroundColor: '#2a1620' },
  plogo: { width: 40, height: 40, borderRadius: 10, backgroundColor: C.surface2 },
  pname: { color: C.text, fontWeight: '600', fontSize: 14, flex: 1 },
  step: {
    flexDirection: 'row',
    gap: 14,
    backgroundColor: C.surface,
    borderRadius: 16,
    padding: 14,
  },
  stepIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: C.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepTitle: { color: C.text, fontWeight: '700', fontSize: 15 },
  stepText: { color: C.muted, fontSize: 13, lineHeight: 19, marginTop: 3 },
  dots: { flexDirection: 'row', gap: 5 },
  dot: { flex: 1, height: 4, borderRadius: 4, backgroundColor: C.surface2 },
  actions: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
    paddingBottom: 4,
  },
  pill: {
    backgroundColor: C.surface,
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  pillText: { color: C.text, fontWeight: '600', fontSize: 14 },
  round: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: C.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundText: { fontSize: 28 },
  tag: {
    alignSelf: 'flex-start',
    backgroundColor: '#ffffff1a',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  tagText: { color: C.text, fontSize: 12, fontWeight: '600' },
  poster: { width: '100%', aspectRatio: 2 / 3, borderRadius: 26 },
  recTitle: { color: C.text, fontSize: 24, fontWeight: '800' },
  footer: { color: C.muted, fontSize: 11, textAlign: 'center' },
});
