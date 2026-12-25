/** Landing copy shared by web and mobile. */
export const LANDING = {
  title: 'Dejá de scrollear. Mirá algo bueno.',
  subtitle:
    'Elegís una plataforma, nos decís qué te gusta con un swipe, y te recomendamos una sola película para ver hoy.',
  steps: [
    {
      icon: '📍',
      title: 'Elegí tu país y plataforma',
      text: 'Solo te mostramos películas que están disponibles ahí.',
    },
    {
      icon: '👆',
      title: 'Deslizá 10 películas',
      text: '♥ me gusta · ✕ no me gusta · 🙈 no la vi (esa no cuenta para tus gustos).',
    },
    {
      icon: '✨',
      title: 'Recibí tu recomendación',
      text: 'Si ya la viste, marcala y no te la sugerimos más. Cada respuesta afina tus gustos.',
    },
  ],
} as const;

export const ERRORS = {
  load: 'No pudimos cargar las películas. Revisá tu conexión e intentá de nuevo.',
  setup: 'No pudimos cargar las plataformas. Revisá tu conexión e intentá de nuevo.',
} as const;

export const SETUP = {
  noProviders: 'No encontramos plataformas disponibles en este país. Probá con otro.',
  loading: 'Buscando plataformas…',
  retry: 'Reintentar',
  back: 'Volver',
  restart:
    'Si cambiás de país o plataforma, volvés a deslizar 10 películas. Las que ya viste no se sugieren de nuevo.',
} as const;
