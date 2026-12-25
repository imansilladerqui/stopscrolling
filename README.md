# Stop Scrolling

Swipe through 10 movies from your streaming platform and get one recommendation for tonight. No endless scrolling.

**Live:** [stopscrolling-flax.vercel.app](https://stopscrolling-flax.vercel.app) (the interface is in Spanish)

## How it works

1. **Pick your country and platform.** The country is guessed from your browser's language and time zone, and you can change it. Only movies included in that platform's subscription are shown.
2. **Swipe 10 movies.** Like, dislike or "haven't seen it", which does not affect your taste profile. You can drag the card right, left or up, use the buttons or, on the web, the arrow keys.
3. **Get one recommendation.** Open it on your platform, mark it as watched or ask for another. Every answer refines the next one, and movies you have already answered are not suggested again. Changing country or platform starts the 10 movies again, but the ones you marked as watched stay out.

There are no accounts. Your answers and taste profile stay on your device.

## Project structure

This is a pnpm monorepo. The web and mobile apps share all their logic.

| Path                   | What it contains                                                        |
| ---------------------- | ----------------------------------------------------------------------- |
| `packages/core`        | TMDB client, taste model, session flow, storage and shared copy. No UI. |
| `apps/web`             | Installable web app (PWA) built with React and Vite.                    |
| `apps/web/api/tmdb.ts` | Vercel function that calls TMDB, so the API key stays on the server.    |
| `apps/mobile`          | iOS and Android app built with Expo and React Native.                   |

## Getting started

You need Node.js 22, [pnpm](https://pnpm.io/installation) and a free [TMDB API key](https://www.themoviedb.org/settings/api). Both TMDB credentials work: the v3 API key and the v4 read access token.

```bash
pnpm install
```

### Web

```bash
cp apps/web/.env.example apps/web/.env
```

Set `VITE_TMDB_KEY` in `apps/web/.env`, then start the app:

```bash
pnpm web
```

### Mobile

```bash
cp apps/mobile/.env.example apps/mobile/.env
```

Set `EXPO_PUBLIC_TMDB_KEY` in `apps/mobile/.env`, then start Expo:

```bash
pnpm mobile
```

## Environment variables

| Variable               | Where              | Purpose                                                                                                                    |
| ---------------------- | ------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| `TMDB_KEY`             | Vercel             | TMDB key used by the server function. Required in production.                                                              |
| `VITE_TMDB_KEY`        | `apps/web/.env`    | TMDB key for local development only.                                                                                       |
| `EXPO_PUBLIC_TMDB_KEY` | `apps/mobile/.env` | TMDB key for local development only.                                                                                       |
| `EXPO_PUBLIC_API_URL`  | Mobile builds      | URL of the deployed function, for example `https://your-app.vercel.app/api/tmdb`. If it is set, the key above is not used. |

> [!WARNING]
> Variables that start with `VITE_` or `EXPO_PUBLIC_` are included in the app, where anyone can read them. Never set the two TMDB key variables above in a published build.

## Commands

| Command              | What it does                             |
| -------------------- | ---------------------------------------- |
| `pnpm web`           | Starts the web app in development.       |
| `pnpm mobile`        | Starts the Expo development server.      |
| `pnpm test`          | Runs the tests (Vitest).                 |
| `pnpm test:coverage` | Runs the tests and measures coverage.    |
| `pnpm lint`          | Checks the code with ESLint.             |
| `pnpm format`        | Formats the code with Prettier.          |
| `pnpm typecheck`     | Checks types in all three packages.      |
| `pnpm build:web`     | Builds the web app into `apps/web/dist`. |

## CI and deployment

[GitHub Actions](.github/workflows/ci.yml) runs on every pull request and every push to `main`. It checks formatting, lint, types and tests, builds the web app and bundles the mobile app for iOS and Android. On pull requests it also runs Lighthouse and posts a quality report with suggested fixes.

Vercel deploys the web app from this repository without waiting for GitHub Actions. Its own build runs the type checks and tests first, so a commit that fails them is not published. The build command and the security headers are in [`apps/web/vercel.json`](apps/web/vercel.json).

## Credits

Movie data and images come from [TMDB](https://www.themoviedb.org), and streaming availability from [JustWatch](https://www.justwatch.com). This product uses the TMDB API but is not endorsed or certified by TMDB.
