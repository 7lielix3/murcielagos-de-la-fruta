import type {
  CardAssetId,
  DrinkType,
  MegaFruitType,
  NormalFruitType,
  ObjectCardType,
  ObjectCategory,
} from './types.ts';

export const POINTS_TO_WIN = 3;
export const NORMAL_FRUIT_COPIES = 5;
export const OBJECT_CARD_COPIES = 3;

export const NORMAL_FRUITS: readonly NormalFruitType[] = [
  'ciruela',
  'durazno',
  'manzana',
  'kiwi',
  'uva',
  'mango',
  'fresa',
  'naranja',
] as const;

export const MEGA_FRUITS: readonly MegaFruitType[] = [
  'mega_ciruela',
  'mega_durazno',
  'mega_manzana',
  'mega_kiwi',
  'mega_uva',
  'mega_mango',
  'mega_fresa',
  'mega_naranja',
] as const;

export const OBJECT_CARDS: readonly ObjectCardType[] = [
  'azucar',
  'leche',
  'abono',
  'fertilizante',
  'hormonas_vegetales',
  'raiz_abundancia',
  'bateria',
  'pesticida',
  'ajo',
  'ecolocalizacion',
  'rata_ciega',
  'tormenta_electrica',
  'desconexion',
  'golpe_calor',
  'plaga',
  'mosca_fruta',
  'moho',
  'vampiro',
  'cambio',
  'trueque',
] as const;

export const DRINK_TYPES: readonly DrinkType[] = [
  'agua_fruta',
  'batido_fruta',
  'pulpa_fruta',
  'jugo',
] as const;

/**
 * Mapeo exacto de las 44 imágenes (id_carta.png) especificadas para /public/cards/
 */
export const CARD_ASSET_FILENAMES: Record<CardAssetId, string> = {
  // Base y Bebidas (5)
  licuadora: 'licuadora.png',
  agua_fruta: 'agua_fruta.png',
  batido_fruta: 'batido_fruta.png',
  pulpa_fruta: 'pulpa_fruta.png',
  jugo: 'jugo.png',
  // Frutas Normales (8)
  ciruela: 'ciruela.png',
  durazno: 'durazno.png',
  manzana: 'manzana.png',
  kiwi: 'kiwi.png',
  uva: 'uva.png',
  mango: 'mango.png',
  fresa: 'fresa.png',
  naranja: 'naranja.png',
  // Mega Frutas (8)
  mega_ciruela: 'mega_ciruela.png',
  mega_durazno: 'mega_durazno.png',
  mega_manzana: 'mega_manzana.png',
  mega_kiwi: 'mega_kiwi.png',
  mega_uva: 'mega_uva.png',
  mega_mango: 'mega_mango.png',
  mega_fresa: 'mega_fresa.png',
  mega_naranja: 'mega_naranja.png',
  // Objetos - Recolección (6)
  azucar: 'azucar.png',
  leche: 'leche.png',
  abono: 'abono.png',
  fertilizante: 'fertilizante.png',
  hormonas_vegetales: 'hormonas_vegetales.png',
  raiz_abundancia: 'raiz_abundancia.png',
  // Objetos - Defensa (4)
  bateria: 'bateria.png',
  pesticida: 'pesticida.png',
  ajo: 'ajo.png',
  ecolocalizacion: 'ecolocalizacion.png',
  // Objetos - Sabotaje/Clima (10)
  rata_ciega: 'rata_ciega.png',
  tormenta_electrica: 'tormenta_electrica.png',
  desconexion: 'desconexion.png',
  golpe_calor: 'golpe_calor.png',
  plaga: 'plaga.png',
  mosca_fruta: 'mosca_fruta.png',
  moho: 'moho.png',
  vampiro: 'vampiro.png',
  cambio: 'cambio.png',
  trueque: 'trueque.png',
  // Extras de UI (3)
  dorso_fruta: 'dorso_fruta.png',
  dorso_objeto: 'dorso_objeto.png',
  portada: 'portada.png',
};

export function getCardAssetPath(id: CardAssetId): string {
  return `./cards/${CARD_ASSET_FILENAMES[id]}`;
}

export const FRUIT_NAMES: Record<NormalFruitType | MegaFruitType, string> = {
  ciruela: 'Ciruela',
  durazno: 'Durazno',
  manzana: 'Manzana',
  kiwi: 'Kiwi',
  uva: 'Uva',
  mango: 'Mango',
  fresa: 'Fresa',
  naranja: 'Naranja',
  mega_ciruela: 'Mega Ciruela',
  mega_durazno: 'Mega Durazno',
  mega_manzana: 'Mega Manzana',
  mega_kiwi: 'Mega Kiwi',
  mega_uva: 'Mega Uva',
  mega_mango: 'Mega Mango',
  mega_fresa: 'Mega Fresa',
  mega_naranja: 'Mega Naranja',
};

export interface DrinkRecipeMeta {
  id: DrinkType;
  name: string;
  turns: number;
  points: number;
  requiredIngredient: 'leche' | 'azucar' | null;
  allowsThreeEqual: boolean;
  allowsFourDifferent: boolean;
  allowsSingleFruit: boolean;
  requirementText: string;
  description: string;
}

export const DRINK_RECIPES: Record<DrinkType, DrinkRecipeMeta> = {
  agua_fruta: {
    id: 'agua_fruta',
    name: 'Agua de fruta',
    turns: 1,
    points: 1,
    requiredIngredient: null,
    allowsThreeEqual: true,
    allowsFourDifferent: true,
    allowsSingleFruit: false,
    requirementText: '3 frutas iguales o 4 diferentes',
    description: '1 turno en licuadora • Otorga 1 punto al completarse.',
  },
  batido_fruta: {
    id: 'batido_fruta',
    name: 'Batido de fruta',
    turns: 1,
    points: 2,
    requiredIngredient: 'leche',
    allowsThreeEqual: true,
    allowsFourDifferent: true,
    allowsSingleFruit: false,
    requirementText: '1 Leche + (3 iguales o 4 diferentes)',
    description: '1 turno en licuadora • Otorga 2 puntos al completarse.',
  },
  pulpa_fruta: {
    id: 'pulpa_fruta',
    name: 'Pulpa de fruta',
    turns: 3,
    points: 3,
    requiredIngredient: null,
    allowsThreeEqual: true,
    allowsFourDifferent: false,
    allowsSingleFruit: false,
    requirementText: '3 frutas iguales',
    description: '3 turnos en licuadora • Otorga 3 puntos (¡victoria directa!).',
  },
  jugo: {
    id: 'jugo',
    name: 'Jugo',
    turns: 1,
    points: 0,
    requiredIngredient: 'azucar',
    allowsThreeEqual: false,
    allowsFourDifferent: false,
    allowsSingleFruit: true,
    requirementText: '1 Azúcar + 1 fruta',
    description:
      '1 turno • 0 puntos. Queda en mesa como escudo ante Golpe de Calor o puedes beberlo en tu turno para robar 2 cartas.',
  },
};

export interface ObjectCardMeta {
  id: ObjectCardType;
  name: string;
  category: ObjectCategory;
  usageBadge: 'Ingrediente' | 'En tu turno' | 'Reacción' | 'Turno / Reacción' | 'Clima';
  playableOnTurn: boolean;
  isReaction: boolean;
  description: string;
}

export const OBJECT_CARD_META: Record<ObjectCardType, ObjectCardMeta> = {
  azucar: {
    id: 'azucar',
    name: 'Azúcar',
    category: 'recoleccion',
    usageBadge: 'Ingrediente',
    playableOnTurn: false,
    isReaction: false,
    description: 'Ingrediente para la licuadora: combínala con 1 fruta para preparar Jugo.',
  },
  leche: {
    id: 'leche',
    name: 'Leche',
    category: 'recoleccion',
    usageBadge: 'Ingrediente',
    playableOnTurn: false,
    isReaction: false,
    description:
      'Ingrediente para la licuadora: combínala con 3 frutas iguales o 4 diferentes para preparar Batido de fruta (2 pts).',
  },
  abono: {
    id: 'abono',
    name: 'Abono',
    category: 'recoleccion',
    usageBadge: 'En tu turno',
    playableOnTurn: true,
    isReaction: false,
    description: 'Descarta 1 fruta propia de tu mesa; en tu siguiente turno robas +2 frutas extra.',
  },
  fertilizante: {
    id: 'fertilizante',
    name: 'Fertilizante',
    category: 'recoleccion',
    usageBadge: 'En tu turno',
    playableOnTurn: true,
    isReaction: false,
    description: 'Lanza 1d6; en tu siguiente turno robas floor(dado/2) frutas extra (0 a 3).',
  },
  hormonas_vegetales: {
    id: 'hormonas_vegetales',
    name: 'Hormonas Vegetales',
    category: 'recoleccion',
    usageBadge: 'En tu turno',
    playableOnTurn: true,
    isReaction: false,
    description:
      'Toma 1 Mega Fruta a tu elección de la reserva y colócala en tu mesa (vale por 2 frutas iguales).',
  },
  raiz_abundancia: {
    id: 'raiz_abundancia',
    name: 'Raíz de la Abundancia',
    category: 'recoleccion',
    usageBadge: 'En tu turno',
    playableOnTurn: true,
    isReaction: false,
    description: 'Elige 1 fruta específica del mazo de Frutas o roba 2 frutas al azar.',
  },
  bateria: {
    id: 'bateria',
    name: 'Batería',
    category: 'defensa',
    usageBadge: 'Reacción',
    playableOnTurn: false,
    isReaction: true,
    description:
      'Reacción instantánea: evita que Tormenta Eléctrica o Desconexión pausen o bloqueen tu licuadora.',
  },
  pesticida: {
    id: 'pesticida',
    name: 'Pesticida',
    category: 'defensa',
    usageBadge: 'En tu turno',
    playableOnTurn: true,
    isReaction: false,
    description:
      'Dura 1 turno completo (hasta que te vuelva a tocar); tus frutas y tu licuadora son inmunes a objetos rivales.',
  },
  ajo: {
    id: 'ajo',
    name: 'Ajo',
    category: 'defensa',
    usageBadge: 'Turno / Reacción',
    playableOnTurn: true,
    isReaction: true,
    description:
      'En tu turno destruye la bebida en proceso de un rival, O úsalo como Reacción para bloquear Vampiro.',
  },
  ecolocalizacion: {
    id: 'ecolocalizacion',
    name: 'Ecolocalización',
    category: 'defensa',
    usageBadge: 'En tu turno',
    playableOnTurn: true,
    isReaction: false,
    description:
      'Lanza 1d6 y revela esa cantidad de cartas de la mano de un rival, o de tu propia mano si sufriste Rata Ciega.',
  },
  rata_ciega: {
    id: 'rata_ciega',
    name: 'Rata Ciega',
    category: 'sabotaje',
    usageBadge: 'En tu turno',
    playableOnTurn: true,
    isReaction: false,
    description:
      'Voltea y revuelve la mano actual de objetos de un rival; quedan ocultas para él hasta revelarlas (1 gratis por turno o con Ecolocalización).',
  },
  tormenta_electrica: {
    id: 'tormenta_electrica',
    name: 'Tormenta Eléctrica',
    category: 'sabotaje',
    usageBadge: 'Clima',
    playableOnTurn: true,
    isReaction: false,
    description: 'Pausa todas las licuadoras 1 turno (sin perder ingredientes) e impide iniciarlas esta ronda.',
  },
  desconexion: {
    id: 'desconexion',
    name: 'Desconexión',
    category: 'sabotaje',
    usageBadge: 'En tu turno',
    playableOnTurn: true,
    isReaction: false,
    description: 'Pausa la licuadora de 1 rival durante 1 turno (sin perder ingredientes).',
  },
  golpe_calor: {
    id: 'golpe_calor',
    name: 'Golpe de Calor',
    category: 'sabotaje',
    usageBadge: 'Clima',
    playableOnTurn: true,
    isReaction: false,
    description:
      'Afecta a todos: cada jugador debe consumir 1 bebida terminada (puede usar Jugo como escudo). Quien no tenga bebidas sufre Sed.',
  },
  plaga: {
    id: 'plaga',
    name: 'Plaga',
    category: 'sabotaje',
    usageBadge: 'En tu turno',
    playableOnTurn: true,
    isReaction: false,
    description: 'Roba 1 fruta visible de la mesa de un rival y pásala a la tuya.',
  },
  mosca_fruta: {
    id: 'mosca_fruta',
    name: 'La Mosca de la Fruta',
    category: 'sabotaje',
    usageBadge: 'En tu turno',
    playableOnTurn: true,
    isReaction: false,
    description: 'Elige 1 fruta visible de un rival para descartarla.',
  },
  moho: {
    id: 'moho',
    name: 'Moho',
    category: 'sabotaje',
    usageBadge: 'En tu turno',
    playableOnTurn: true,
    isReaction: false,
    description:
      'Elige rival y lanza 1d6; descarta esa cantidad de sus frutas. Si el dado supera sus frutas, el afectado elige otro jugador para descartar el excedente.',
  },
  vampiro: {
    id: 'vampiro',
    name: 'Vampiro',
    category: 'sabotaje',
    usageBadge: 'En tu turno',
    playableOnTurn: true,
    isReaction: false,
    description: 'El rival afectado pierde su siguiente turno completo (bloqueable con Ajo).',
  },
  cambio: {
    id: 'cambio',
    name: 'Cambio',
    category: 'sabotaje',
    usageBadge: 'En tu turno',
    playableOnTurn: true,
    isReaction: false,
    description: 'Intercambia directamente 1 fruta tuya por 1 fruta de un rival, sin negociación.',
  },
  trueque: {
    id: 'trueque',
    name: 'Trueque',
    category: 'sabotaje',
    usageBadge: 'En tu turno',
    playableOnTurn: true,
    isReaction: false,
    description:
      'Propón cambiar 1 fruta tuya por 1 de un rival; si rechaza, conservas la carta de Trueque y tu acción del turno.',
  },
};
