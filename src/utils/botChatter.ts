export type BotPersonality = 'dramatic' | 'cocky' | 'calculating';

export type PlayerReactionId =
  | 'laugh'
  | 'angry'
  | 'sweat'
  | 'surprise'
  | 'wing_bump'
  | 'wave';

export interface PlayerReactionMeta {
  id: PlayerReactionId;
  emoji: string;
  label: string;
}

export const PLAYER_REACTIONS: PlayerReactionMeta[] = [
  { id: 'laugh', emoji: '😂', label: 'Risa' },
  { id: 'angry', emoji: '😠', label: 'Enojo' },
  { id: 'sweat', emoji: '😅', label: 'Sudor' },
  { id: 'surprise', emoji: '😮', label: 'Sorpresa' },
  { id: 'wing_bump', emoji: '🦇', label: 'Choque de alas' },
  { id: 'wave', emoji: '👋', label: 'Saludo' },
];

export type BotChatterEvent =
  | 'sabotaged_blender'
  | 'cast_blind'
  | 'cast_vampire'
  | 'cast_mold'
  | 'trade_accept'
  | 'trade_reject'
  | 'danger_alert';

export function getBotPersonality(botId: string): BotPersonality {
  if (botId === 'bot_1') return 'dramatic';
  if (botId === 'bot_2') return 'cocky';
  return 'calculating';
}

const BOT_LINES: Record<BotPersonality, Record<BotChatterEvent, string[]>> = {
  dramatic: {
    sabotaged_blender: [
      '¡Oye, mi batido!',
      '¡Justo cuando iba a licuar!',
      '¡Mi pobre licuadora, nooo!',
    ],
    cast_blind: [
      '¡Perdón, pero a volar a ciegas!',
      '¡Rata Ciega al ataque! ¡No me odies!',
    ],
    cast_vampire: [
      '¡Dulces sueños... lo siento mucho!',
      '¡Un turno de siesta obligatoria!',
    ],
    cast_mold: [
      '¡Uy, ese moho se ve terrible!',
      '¡A limpiar esas frutas!',
    ],
    trade_accept: [
      '¡Acepto! Pero sin trucos, ¿eh?',
      'Bueno, trato hecho... ¡qué nervios!',
    ],
    trade_reject: [
      '¡Jamás! ¡Es mi fruta favorita!',
      '¡No, no y no! ¡No la suelto!',
    ],
    danger_alert: [
      '¡Deténganlo ya, pánico total!',
      '¡Auxilio, está a 1 turno de ganar!',
    ],
  },
  cocky: {
    sabotaged_blender: [
      '¿En serio? ¡Ni así me paran!',
      '¡Ja! Qué golpe tan bajo...',
      '¡Oye, mi batido de campeón!',
    ],
    cast_blind: [
      '¡A volar a ciegas, jaja!',
      '¿No ves tus cartas? ¡Qué pena!',
    ],
    cast_vampire: [
      'Dulces sueños... 🧛',
      '¡Descansa un turno mientras gano!',
    ],
    cast_mold: [
      '¡Un poco de moho para decorar!',
      '¡Adiós a tus preciosas frutas!',
    ],
    trade_accept: [
      '¡Trato hecho! Salgo ganando yo.',
      '¡Acepto! Gracias por el favor.',
    ],
    trade_reject: [
      '¡Jaja, ni en tus sueños!',
      '¿Eso ofreces? ¡Paso!',
    ],
    danger_alert: [
      '¡Deténganlo ya! ¡Todos contra él!',
      '¡Eh, nadie deje que licúe eso!',
    ],
  },
  calculating: {
    sabotaged_blender: [
      'Interrupción registrada. Recalculando...',
      'Sabotaje inoportuno. Habrá respuesta.',
    ],
    cast_blind: [
      'Visibilidad reducida a cero.',
      'Desorientación táctica aplicada.',
    ],
    cast_vampire: [
      'Turno neutralizado óptimamente.',
      'Pausa forzada ejecutada.',
    ],
    cast_mold: [
      'Descarte probabilístico iniciado.',
      'Contaminación frutal desplegada.',
    ],
    trade_accept: [
      'Intercambio favorable. Acepto.',
      'Trato matemáticamente óptimo.',
    ],
    trade_reject: [
      'Propuesta desfavorable. Rechazada.',
      'Balance negativo. No acepto.',
    ],
    danger_alert: [
      'Amenaza crítica. ¡Deténganlo ya!',
      'Alerta: 1 turno para derrota inminente.',
    ],
  },
};

const BOT_EMOJI_REPLIES: Record<BotPersonality, Record<PlayerReactionId, string[]>> = {
  dramatic: {
    laugh: ['😅 ¡No te rías, me pongo nervioso!', '¡Oye, no es gracioso!'],
    angry: ['😱 ¡Tranquilo, yo no fui!', '¡Ay, qué miedo!'],
    sweat: ['😅 Yo también estoy sudando...'],
    surprise: ['😮 ¡Lo sé, qué giro dramático!'],
    wing_bump: ['🦇 ¡Choque de alas dramático!'],
    wave: ['👋 ¡Hola! Por favor no me sabotees.'],
  },
  cocky: {
    laugh: ['😂 ¡A ver quién ríe al final!', '😏 Ríe mientras puedas...'],
    angry: ['😎 ¿Enojado ya? ¡Buena señal!'],
    sweat: ['😏 ¿Nervioso? Normal frente a mí.'],
    surprise: ['😎 ¡Pura magia de murciélago!'],
    wing_bump: ['🦇 ¡Choque de alas de campeón!'],
    wave: ['👋 ¡Prepárate para perder!'],
  },
  calculating: {
    laugh: ['🤔 Humor detectado. Sigamos.'],
    angry: ['😐 La ira nubla la estrategia.'],
    sweat: ['📊 Nivel de estrés elevado.'],
    surprise: ['🧐 Resultado dentro de lo previsto.'],
    wing_bump: ['🦇 Saludo táctico correspondido.'],
    wave: ['👋 Saludos. Que gane el más óptimo.'],
  },
};

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function pickBotLine(botId: string, event: BotChatterEvent): string {
  const personality = getBotPersonality(botId);
  return pickRandom(BOT_LINES[personality][event]);
}

export function pickBotEmojiReply(botId: string, reaction: PlayerReactionId): string {
  const personality = getBotPersonality(botId);
  return pickRandom(BOT_EMOJI_REPLIES[personality][reaction]);
}
