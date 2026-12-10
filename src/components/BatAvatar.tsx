import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { getBlindCardCount } from '../engine/gameEngine.ts';
import type { GameState, PlayerState } from '../engine/types.ts';

export type BatExpression =
  | 'neutral'
  | 'feliz'
  | 'mareado'
  | 'congelado'
  | 'acalorado';

const EXPRESSION_LABELS: Record<BatExpression, string> = {
  neutral: 'Atento',
  feliz: '¡Bebida lista!',
  mareado: 'Mareado (Rata Ciega)',
  congelado: 'Congelado (Vampiro)',
  acalorado: 'Acalorado (Sed / Calor)',
};

/**
 * Deriva la expresión emocional del murciélago a partir del estado real del jugador
 * sin modificar la lógica de /src/engine/.
 */
export function getPlayerBatExpression(
  player: PlayerState,
  state: GameState,
): BatExpression {
  if (player.skipNextTurn) return 'congelado';
  if (getBlindCardCount(player) > 0) return 'mareado';

  const isHeatwaveTarget =
    state.pendingPrompt !== null &&
    (state.pendingPrompt.kind === 'HEATWAVE_DECISION' ||
      state.pendingPrompt.kind === 'REACTION_JUICE_SHIELD') &&
    state.pendingPrompt.responderId === player.id;

  if (player.hasThirst || isHeatwaveTarget) return 'acalorado';

  if (state.winnerId === player.id) return 'feliz';

  const recentLogs = state.log.slice(-4);
  const justCompletedDrink = recentLogs.some(
    (entry) =>
      (entry.category === 'blender' || entry.category === 'victory') &&
      entry.actorId === player.id &&
      (entry.message.toLowerCase().includes('completa') ||
        entry.message.toLowerCase().includes('termina') ||
        entry.message.toLowerCase().includes('punto')),
  );
  if (justCompletedDrink) return 'feliz';

  return 'neutral';
}

interface BatAvatarProps {
  expression: BatExpression;
  size?: 'sm' | 'md' | 'lg';
  dangerPulse?: boolean;
  className?: string;
  alt?: string;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'h-10 w-10',
  md: 'h-12 w-12',
  lg: 'h-16 w-16',
};

const BG_BY_EXPRESSION: Record<BatExpression, string> = {
  neutral: 'bg-[#2a1b10] border-[#9e6730]/60',
  feliz: 'bg-[#1f3a24] border-amber-400/80',
  mareado: 'bg-[#2f2313] border-amber-400/75',
  congelado: 'bg-[#142a38] border-sky-400/80',
  acalorado: 'bg-[#3b1914] border-orange-400/80',
};

function renderCartoonBatSvg(expression: BatExpression): React.ReactNode {
  const isFrozen = expression === 'congelado';
  const bodyColor = isFrozen ? '#465463' : '#4a2b18';
  const wingColor = isFrozen ? '#323f4d' : '#351e10';
  const innerEarColor = isFrozen ? '#8fb7cf' : '#c98863';
  const chestColor = isFrozen ? '#d9eef7' : '#f6deb5';
  const stroke = '#120b07';

  return (
    <svg
      viewBox="0 0 100 100"
      className="h-full w-full"
      role="img"
      aria-label={`Murciélago ${EXPRESSION_LABELS[expression]}`}
    >
      {/* Alas plegadas a los lados */}
      <path
        d="M22 56 C8 50, 5 64, 11 76 C15 72, 18 75, 22 79 Z"
        fill={wingColor}
        stroke={stroke}
        strokeWidth="3.6"
        strokeLinejoin="round"
      />
      <path
        d="M78 56 C92 50, 95 64, 89 76 C85 72, 82 75, 78 79 Z"
        fill={wingColor}
        stroke={stroke}
        strokeWidth="3.6"
        strokeLinejoin="round"
      />

      {/* Orejas puntiagudas */}
      <path
        d="M28 42 L20 14 L42 29 Z"
        fill={bodyColor}
        stroke={stroke}
        strokeWidth="3.6"
        strokeLinejoin="round"
      />
      <path d="M29 36 L25 21 L37 30 Z" fill={innerEarColor} />

      <path
        d="M72 42 L80 14 L58 29 Z"
        fill={bodyColor}
        stroke={stroke}
        strokeWidth="3.6"
        strokeLinejoin="round"
      />
      <path d="M71 36 L75 21 L63 30 Z" fill={innerEarColor} />

      {/* Cuerpo y cabeza redonda caricatura */}
      <ellipse
        cx="50"
        cy="60"
        rx="30"
        ry="29"
        fill={bodyColor}
        stroke={stroke}
        strokeWidth="3.8"
      />

      {/* Pecho crema característico */}
      <ellipse
        cx="50"
        cy="74"
        rx="17"
        ry="13"
        fill={chestColor}
        stroke={stroke}
        strokeWidth="2.8"
      />
      {/* Mechoncito crema superior */}
      <path
        d="M44 63 L50 58 L56 63"
        fill={chestColor}
        stroke={stroke}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />

      {/* Expresión facial según estado */}
      {expression === 'neutral' && (
        <>
          <circle cx="38" cy="48" r="7.2" fill="#fff7df" stroke={stroke} strokeWidth="2.8" />
          <circle cx="62" cy="48" r="7.2" fill="#fff7df" stroke={stroke} strokeWidth="2.8" />
          <circle cx="39.5" cy="48" r="3.4" fill="#18100b" />
          <circle cx="60.5" cy="48" r="3.4" fill="#18100b" />
          <circle cx="40.8" cy="46.3" r="1.3" fill="#ffffff" />
          <circle cx="61.8" cy="46.3" r="1.3" fill="#ffffff" />
          {/* Nariz y sonrisa con colmillitos */}
          <ellipse cx="50" cy="54" rx="2.8" ry="2" fill="#1d110a" />
          <path
            d="M41 59 Q50 65 59 59"
            fill="none"
            stroke={stroke}
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <polygon points="44,60 46,64.5 48,60.5" fill="#ffffff" stroke={stroke} strokeWidth="1.2" />
          <polygon points="52,60.5 54,64.5 56,60" fill="#ffffff" stroke={stroke} strokeWidth="1.2" />
        </>
      )}

      {expression === 'feliz' && (
        <>
          {/* Ojos cerrados felices */}
          <path
            d="M31 49 Q38 40 45 49"
            fill="none"
            stroke={stroke}
            strokeWidth="3.4"
            strokeLinecap="round"
          />
          <path
            d="M55 49 Q62 40 69 49"
            fill="none"
            stroke={stroke}
            strokeWidth="3.4"
            strokeLinecap="round"
          />
          {/* Mejillas alegres */}
          <ellipse cx="32" cy="55" rx="4.5" ry="2.6" fill="#f59e0b" opacity="0.6" />
          <ellipse cx="68" cy="55" rx="4.5" ry="2.6" fill="#f59e0b" opacity="0.6" />
          {/* Gran sonrisa */}
          <path
            d="M39 56 Q50 68 61 56 Z"
            fill="#8c2626"
            stroke={stroke}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <polygon points="43,56.5 45.5,61.5 48,56.5" fill="#ffffff" />
          <polygon points="52,56.5 54.5,61.5 57,56.5" fill="#ffffff" />
          {/* Estrellitas doradas */}
          <path d="M16 26 L18 21 L20 26 L25 28 L20 30 L18 35 L16 30 L11 28 Z" fill="#fbbf24" />
          <path d="M82 22 L83.5 18 L85 22 L89 23.5 L85 25 L83.5 29 L82 25 L78 23.5 Z" fill="#fbbf24" />
        </>
      )}

      {expression === 'mareado' && (
        <>
          {/* Ojos en espiral */}
          <circle cx="38" cy="48" r="7.5" fill="#fff7df" stroke={stroke} strokeWidth="2.8" />
          <circle cx="62" cy="48" r="7.5" fill="#fff7df" stroke={stroke} strokeWidth="2.8" />
          <path
            d="M38 48 m-1 0 a1 1 0 1 0 2 0 a2.5 2.5 0 1 0 -5 0 a4.2 4.2 0 1 0 8 0"
            fill="none"
            stroke={stroke}
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          <path
            d="M62 48 m-1 0 a1 1 0 1 0 2 0 a2.5 2.5 0 1 0 -5 0 a4.2 4.2 0 1 0 8 0"
            fill="none"
            stroke={stroke}
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          {/* Boca ondulada mareada */}
          <path
            d="M40 60 Q45 56 50 60 Q55 64 60 60"
            fill="none"
            stroke={stroke}
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          {/* Halo de estrellas giratorias */}
          <ellipse cx="50" cy="18" rx="18" ry="4.5" fill="none" stroke="#fbbf24" strokeWidth="1.8" strokeDasharray="4 3" />
          <circle cx="35" cy="17" r="2.6" fill="#fde047" stroke={stroke} strokeWidth="1.2" />
          <circle cx="65" cy="19" r="2.6" fill="#fde047" stroke={stroke} strokeWidth="1.2" />
        </>
      )}

      {expression === 'congelado' && (
        <>
          {/* Ojos tiritando */}
          <circle cx="38" cy="48" r="6.8" fill="#e0f2fe" stroke={stroke} strokeWidth="2.8" />
          <circle cx="62" cy="48" r="6.8" fill="#e0f2fe" stroke={stroke} strokeWidth="2.8" />
          <circle cx="38" cy="48" r="2.6" fill="#0f172a" />
          <circle cx="62" cy="48" r="2.6" fill="#0f172a" />
          {/* Cejas preocupadas */}
          <path d="M31 39 L43 42" stroke={stroke} strokeWidth="2.6" strokeLinecap="round" />
          <path d="M69 39 L57 42" stroke={stroke} strokeWidth="2.6" strokeLinecap="round" />
          {/* Dientes castañeteando */}
          <rect x="40" y="57" width="20" height="7" rx="2.5" fill="#ffffff" stroke={stroke} strokeWidth="2.2" />
          <line x1="45" y1="57" x2="45" y2="64" stroke={stroke} strokeWidth="1.5" />
          <line x1="50" y1="57" x2="50" y2="64" stroke={stroke} strokeWidth="1.5" />
          <line x1="55" y1="57" x2="55" y2="64" stroke={stroke} strokeWidth="1.5" />
          {/* Carámbanos de hielo */}
          <polygon points="34,26 38,38 42,26" fill="#7dd3fc" stroke="#0369a1" strokeWidth="1.5" />
          <polygon points="58,26 62,36 66,26" fill="#bae6fd" stroke="#0369a1" strokeWidth="1.5" />
        </>
      )}

      {expression === 'acalorado' && (
        <>
          {/* Ojos entrecerrados por el calor */}
          <path d="M31 46 L44 49 L31 52" fill="none" stroke={stroke} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M69 46 L56 49 L69 52" fill="none" stroke={stroke} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          {/* Mejillas muy rojas */}
          <ellipse cx="32" cy="55" rx="5.2" ry="3.2" fill="#ef4444" opacity="0.72" />
          <ellipse cx="68" cy="55" rx="5.2" ry="3.2" fill="#ef4444" opacity="0.72" />
          {/* Boca jadeando con lengua */}
          <path d="M42 58 Q50 55 58 58 Q56 66 50 66 Q44 66 42 58 Z" fill="#7f1d1d" stroke={stroke} strokeWidth="2.4" />
          <path d="M46 61 Q50 70 54 61 Z" fill="#fb7185" stroke={stroke} strokeWidth="1.6" />
          {/* Gota de sudor */}
          <path d="M74 34 Q78 41 74 44 Q70 41 74 34 Z" fill="#38bdf8" stroke="#0369a1" strokeWidth="1.5" />
          {/* Ondas de calor */}
          <path d="M42 22 Q44 18 42 14" fill="none" stroke="#fb923c" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M58 22 Q60 18 58 14" fill="none" stroke="#fb923c" strokeWidth="2.2" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

export const BatAvatar: React.FC<BatAvatarProps> = ({
  expression,
  size = 'md',
  dangerPulse = false,
  className = '',
  alt,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [expression]);

  return (
    <motion.div
      key={expression}
      initial={{ scale: 0.88, rotate: expression === 'mareado' ? -8 : 0 }}
      animate={{ scale: 1, rotate: 0 }}
      transition={{ type: 'spring', stiffness: 360, damping: 20 }}
      title={EXPRESSION_LABELS[expression]}
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 shadow-md ${SIZE_CLASSES[size]} ${
        dangerPulse
          ? 'border-rose-500 ring-2 ring-rose-500/80 shadow-[0_0_16px_rgba(244,63,94,0.85)] animate-pulse'
          : BG_BY_EXPRESSION[expression]
      } ${className}`}
      data-bat-expression={expression}
    >
      {!imgFailed ? (
        <img
          src={`./avatars/${expression}.png`}
          alt={alt ?? `Murciélago ${EXPRESSION_LABELS[expression]}`}
          onError={() => setImgFailed(true)}
          className="h-full w-full object-contain"
        />
      ) : (
        renderCartoonBatSvg(expression)
      )}
    </motion.div>
  );
};
