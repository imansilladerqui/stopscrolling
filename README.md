# Stop Scrolling

Elegí país y plataforma, hacé swipe en 10 películas y recibí recomendaciones. "Ya la vi" no vuelve a sugerirla.

- `packages/core` – lógica compartida (TMDB, modelo de gustos, sesión, storage abstracto)
- `apps/web` – React + Vite · `cp .env.example .env` y poné `VITE_TMDB_KEY` → `pnpm web`
- `apps/mobile` – Expo · `.env` con `EXPO_PUBLIC_TMDB_KEY` → `pnpm mobile`

Tests: `pnpm test`. Key gratis en https://www.themoviedb.org/settings/api
Datos de TMDB; disponibilidad por JustWatch.

## CI

GitHub Actions (`.github/workflows/ci.yml`) corre en cada push y PR: tests unitarios, typecheck de core/web/mobile, build de la web (PWA) y bundle de Metro para mobile.
