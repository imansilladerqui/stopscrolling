/** Landing copy shared by web and mobile. */
export const LANDING = {
  title: 'Dejá de scrollear. Mirá algo bueno.',
  subtitle:
    'Te recomendamos una sola película para hoy, según tus gustos y lo que hay en tu plataforma.',
  steps: [
    { title: 'Elegí dónde mirás', text: 'Solo salen películas disponibles en tu plataforma.' },
    { title: 'Respondé 10 películas', text: 'Me gusta, no me gusta o no la vi.' },
    { title: 'Recibí una para hoy', text: 'Si ya la viste o no te convence, pedís otra.' },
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

export const SWIPE = {
  title: '¿Te gusta?',
  hint: 'Deslizá la tarjeta o usá los botones.',
  like: 'Me gusta',
  dislike: 'No me gusta',
  skip: 'No la vi',
} as const;

export const RECOMMEND = {
  /** Read together with the title: "Hoy mirá / Mula". */
  lead: 'Hoy mirá',
  watched: 'Ya la vi',
  another: 'Otra',
  chosen: 'La sumamos a tus gustos. ¡Que la disfrutes!',
  change: 'Cambiar plataforma',
  end: 'No hay más películas para recomendarte en esta plataforma.',
} as const;

/** Long titles need smaller letters to fit on the sign. */
export const titleSize = (title: string): 'short' | 'medium' | 'long' =>
  title.length <= 22 ? 'short' : title.length <= 48 ? 'medium' : 'long';
