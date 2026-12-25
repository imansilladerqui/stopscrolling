/** Time zones whose country can't be read from the locale. Covers the main markets. */
const TZ_COUNTRY: Record<string, string> = {
  'America/Argentina/Buenos_Aires': 'AR',
  'America/Buenos_Aires': 'AR',
  'America/Argentina/Cordoba': 'AR',
  'America/Argentina/Mendoza': 'AR',
  'America/Argentina/Salta': 'AR',
  'America/Argentina/Tucuman': 'AR',
  'America/Sao_Paulo': 'BR',
  'America/Bahia': 'BR',
  'America/Fortaleza': 'BR',
  'America/Manaus': 'BR',
  'America/Santiago': 'CL',
  'America/Bogota': 'CO',
  'America/Lima': 'PE',
  'America/Montevideo': 'UY',
  'America/Asuncion': 'PY',
  'America/La_Paz': 'BO',
  'America/Caracas': 'VE',
  'America/Guayaquil': 'EC',
  'America/Mexico_City': 'MX',
  'America/Monterrey': 'MX',
  'America/Tijuana': 'MX',
  'America/Cancun': 'MX',
  'America/Costa_Rica': 'CR',
  'America/Panama': 'PA',
  'America/Guatemala': 'GT',
  'America/Santo_Domingo': 'DO',
  'America/New_York': 'US',
  'America/Chicago': 'US',
  'America/Denver': 'US',
  'America/Los_Angeles': 'US',
  'America/Phoenix': 'US',
  'America/Toronto': 'CA',
  'America/Vancouver': 'CA',
  'Europe/Madrid': 'ES',
  'Europe/London': 'GB',
  'Europe/Paris': 'FR',
  'Europe/Berlin': 'DE',
  'Europe/Rome': 'IT',
  'Europe/Lisbon': 'PT',
  'Europe/Amsterdam': 'NL',
  'Europe/Dublin': 'IE',
  'Australia/Sydney': 'AU',
  'Asia/Tokyo': 'JP',
};

/**
 * Best-guess ISO country for the user without asking for permissions or calling any service.
 * Order: region of the preferred locales (es-AR → AR), then time zone, then `fallback`.
 * Only returns countries present in `available` (when given).
 */
export function detectCountry(
  locales: readonly string[],
  timeZone: string | undefined,
  available?: string[],
  fallback = 'US',
): string {
  const ok = (c?: string) => !!c && (!available || available.includes(c));
  for (const l of locales) {
    const region = l
      .split(/[-_]/)
      .find((p, i) => i > 0 && /^[A-Za-z]{2}$/.test(p))
      ?.toUpperCase();
    if (ok(region)) return region!;
  }
  const tz = timeZone ? TZ_COUNTRY[timeZone] : undefined;
  return ok(tz) ? tz! : fallback;
}

/** Reads locale + time zone from the runtime (browser or Hermes). */
export function detectCountryFromRuntime(available?: string[], fallback = 'US'): string {
  const locales =
    typeof navigator !== 'undefined' && navigator.languages?.length
      ? navigator.languages
      : [Intl.DateTimeFormat().resolvedOptions().locale];
  return detectCountry(
    locales,
    Intl.DateTimeFormat().resolvedOptions().timeZone,
    available,
    fallback,
  );
}
