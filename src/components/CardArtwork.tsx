import React, { useEffect, useState } from 'react';
import {
  CARD_ASSET_FILENAMES,
  DRINK_RECIPES,
  FRUIT_NAMES,
  OBJECT_CARD_META,
} from '../engine/constants.ts';
import type {
  CardAssetId,
  DrinkType,
  NormalFruitType,
  ObjectCardType,
} from '../engine/types.ts';

interface CardArtworkProps {
  assetId: CardAssetId;
  alt?: string;
  className?: string;
  compact?: boolean;
}

const FRUIT_PALETTE: Record<
  NormalFruitType,
  { bg: string; fill: string; accent: string; leaf: string }
> = {
  ciruela: { bg: '#271519', fill: '#be185d', accent: '#f472b6', leaf: '#34d399' },
  durazno: { bg: '#2a1812', fill: '#fb923c', accent: '#fed7aa', leaf: '#4ade80' },
  manzana: { bg: '#281314', fill: '#ef4444', accent: '#fca5a5', leaf: '#22c55e' },
  kiwi: { bg: '#152516', fill: '#84cc16', accent: '#ecfccb', leaf: '#a16207' },
  uva: { bg: '#26141d', fill: '#e11d48', accent: '#fda4af', leaf: '#34d399' },
  mango: { bg: '#291d0e', fill: '#f59e0b', accent: '#fde68a', leaf: '#10b981' },
  fresa: { bg: '#291217', fill: '#f43f5e', accent: '#fecdd3', leaf: '#22c55e' },
  naranja: { bg: '#2a1a0c', fill: '#f97316', accent: '#fed7aa', leaf: '#22c55e' },
};

function renderFruitGlyph(fruit: NormalFruitType): React.ReactNode {
  const pal = FRUIT_PALETTE[fruit];
  switch (fruit) {
    case 'manzana':
      return (
        <g>
          <path
            d="M40 28 C28 26, 20 36, 22 50 C24 63, 33 70, 40 67 C47 70, 56 63, 58 50 C60 36, 52 26, 40 28 Z"
            fill={pal.fill}
          />
          <path d="M40 28 Q41 19 45 16" stroke="#92400e" strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d="M42 22 Q52 17 54 24 Q47 28 42 22 Z" fill={pal.leaf} />
          <ellipse cx="31" cy="41" rx="4" ry="7" fill={pal.accent} opacity="0.45" transform="rotate(-15 31 41)" />
        </g>
      );
    case 'kiwi':
      return (
        <g>
          <circle cx="40" cy="47" r="21" fill="#78350f" />
          <circle cx="40" cy="47" r="17" fill={pal.fill} />
          <circle cx="40" cy="47" r="7" fill={pal.accent} />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            const cx = 40 + Math.cos(rad) * 10.5;
            const cy = 47 + Math.sin(rad) * 10.5;
            return <circle key={deg} cx={cx} cy={cy} r="1.4" fill="#1c1917" />;
          })}
        </g>
      );
    case 'uva':
      return (
        <g>
          <path d="M40 23 Q44 16 49 19" stroke={pal.leaf} strokeWidth="2.8" fill="none" strokeLinecap="round" />
          {[
            [33, 34],
            [47, 34],
            [28, 45],
            [40, 45],
            [52, 45],
            [34, 56],
            [46, 56],
            [40, 65],
          ].map(([cx, cy], idx) => (
            <g key={idx}>
              <circle cx={cx} cy={cy} r="7.2" fill={pal.fill} />
              <circle cx={cx - 2} cy={cy - 2} r="2" fill={pal.accent} opacity="0.5" />
            </g>
          ))}
        </g>
      );
    case 'mango':
      return (
        <g>
          <path
            d="M44 23 C58 24, 62 41, 53 56 C45 68, 28 70, 24 59 C20 49, 28 22, 44 23 Z"
            fill={pal.fill}
          />
          <path d="M44 23 Q52 17 57 22 Q50 27 44 23 Z" fill={pal.leaf} />
          <ellipse cx="37" cy="42" rx="5" ry="10" fill={pal.accent} opacity="0.4" transform="rotate(20 37 42)" />
        </g>
      );
    case 'fresa':
      return (
        <g>
          <path
            d="M25 35 C23 27, 57 27, 55 35 C54 51, 46 67, 40 69 C34 67, 26 51, 25 35 Z"
            fill={pal.fill}
          />
          <path d="M27 29 L35 33 L40 25 L45 33 L53 29 L47 36 L33 36 Z" fill={pal.leaf} />
          {[
            [34, 43],
            [45, 43],
            [40, 51],
            [33, 55],
            [47, 54],
            [40, 61],
          ].map(([x, y], idx) => (
            <circle key={idx} cx={x} cy={y} r="1.4" fill="#fef08a" />
          ))}
        </g>
      );
    case 'naranja':
      return (
        <g>
          <circle cx="40" cy="48" r="20" fill={pal.fill} />
          <circle cx="40" cy="48" r="16" fill="none" stroke={pal.accent} strokeWidth="1.5" opacity="0.55" />
          <path d="M40 27 Q48 20 53 25 Q46 30 40 27 Z" fill={pal.leaf} />
          <circle cx="33" cy="40" r="3.5" fill={pal.accent} opacity="0.45" />
        </g>
      );
    case 'durazno':
      return (
        <g>
          <path
            d="M40 29 C26 24, 18 40, 24 55 C29 65, 38 69, 40 70 C42 69, 51 65, 56 55 C62 40, 54 24, 40 29 Z"
            fill={pal.fill}
          />
          <path d="M40 29 C36 41, 37 55, 40 68" stroke="#c2410c" strokeWidth="2" fill="none" opacity="0.45" />
          <path d="M40 28 Q49 20 54 25 Q47 30 40 28 Z" fill={pal.leaf} />
        </g>
      );
    case 'ciruela':
    default:
      return (
        <g>
          <ellipse cx="40" cy="49" rx="18" ry="20" fill={pal.fill} />
          <path d="M39 29 C34 40, 35 55, 39 67" stroke="#831843" strokeWidth="2" fill="none" opacity="0.5" />
          <path d="M40 29 Q43 20 47 18" stroke="#92400e" strokeWidth="2.6" fill="none" strokeLinecap="round" />
          <ellipse cx="32" cy="42" rx="3.5" ry="7" fill={pal.accent} opacity="0.4" />
        </g>
      );
  }
}

function renderDrinkGlyph(drink: DrinkType): React.ReactNode {
  const palette: Record<DrinkType, { liquid: string; rim: string; straw: string }> = {
    agua_fruta: { liquid: '#38bdf8', rim: '#bae6fd', straw: '#34d399' },
    batido_fruta: { liquid: '#f472b6', rim: '#fbcfe8', straw: '#fbbf24' },
    pulpa_fruta: { liquid: '#f59e0b', rim: '#fde68a', straw: '#f43f5e' },
    jugo: { liquid: '#fb923c', rim: '#fed7aa', straw: '#4ade80' },
  };
  const pal = palette[drink];
  return (
    <g>
      <path d="M46 18 L53 14" stroke={pal.straw} strokeWidth="3.2" strokeLinecap="round" />
      <path d="M42 36 L46 18" stroke={pal.straw} strokeWidth="3.2" strokeLinecap="round" />
      <path
        d="M25 28 L55 28 L51 68 C50.5 71, 29.5 71, 29 68 Z"
        fill="#1e293b"
        stroke={pal.rim}
        strokeWidth="2.2"
      />
      <path d="M26.8 37 L53.2 37 L50.2 66.5 L29.8 66.5 Z" fill={pal.liquid} />
      {drink === 'batido_fruta' && (
        <path
          d="M26 35 Q33 28 40 33 Q47 28 54 35 Z"
          fill="#fffbeb"
        />
      )}
      {drink === 'pulpa_fruta' && (
        <circle cx="53" cy="28" r="6" fill="#fbbf24" stroke="#78350f" strokeWidth="1.5" />
      )}
    </g>
  );
}

function renderObjectGlyph(obj: ObjectCardType): React.ReactNode {
  const meta = OBJECT_CARD_META[obj];
  const color =
    meta.category === 'recoleccion'
      ? '#34d399'
      : meta.category === 'defensa'
        ? '#38bdf8'
        : '#fb7185';

  switch (obj) {
    case 'azucar':
      return (
        <g>
          <rect x="25" y="38" width="16" height="16" rx="3" fill="#f8fafc" />
          <rect x="39" y="32" width="16" height="16" rx="3" fill="#e2e8f0" />
          <circle cx="33" cy="60" r="2" fill="#f8fafc" />
          <circle cx="46" cy="57" r="2" fill="#f8fafc" />
        </g>
      );
    case 'leche':
      return (
        <g>
          <path d="M29 33 L35 23 L45 23 L51 33 L51 66 L29 66 Z" fill="#f8fafc" />
          <rect x="29" y="43" width="22" height="12" fill="#38bdf8" />
          <path d="M35 23 L45 23 L43 18 L37 18 Z" fill="#cbd5e1" />
        </g>
      );
    case 'bateria':
      return (
        <g>
          <rect x="34" y="20" width="12" height="5" rx="1.5" fill="#94a3b8" />
          <rect x="26" y="25" width="28" height="42" rx="5" fill="#0f172a" stroke={color} strokeWidth="2.5" />
          <path d="M42 32 L33 46 L40 46 L38 59 L47 44 L40 44 Z" fill="#fbbf24" />
        </g>
      );
    case 'pesticida':
      return (
        <g>
          <path
            d="M40 21 L57 28 L57 45 C57 57, 48 65, 40 69 C32 65, 23 57, 23 45 L23 28 Z"
            fill="#0c4a6e"
            stroke={color}
            strokeWidth="2.5"
          />
          <path d="M34 45 L38 50 L47 39" stroke="#34d399" strokeWidth="3.5" fill="none" strokeLinecap="round" />
        </g>
      );
    case 'ajo':
      return (
        <g>
          <path
            d="M40 22 C37 31, 23 36, 24 51 C25 63, 34 67, 40 67 C46 67, 55 63, 56 51 C57 36, 43 31, 40 22 Z"
            fill="#fef3c7"
          />
          <path d="M40 26 C35 40, 35 55, 40 67" stroke="#d97706" strokeWidth="1.6" fill="none" opacity="0.55" />
          <path d="M40 26 C45 40, 45 55, 40 67" stroke="#d97706" strokeWidth="1.6" fill="none" opacity="0.55" />
        </g>
      );
    case 'ecolocalizacion':
      return (
        <g fill="none" stroke={color} strokeLinecap="round">
          <circle cx="40" cy="47" r="4" fill={color} />
          <path d="M30 37 A14 14 0 0 1 50 37" strokeWidth="2.8" />
          <path d="M24 31 A22 22 0 0 1 56 31" strokeWidth="2.8" opacity="0.75" />
          <path d="M18 25 A30 30 0 0 1 62 25" strokeWidth="2.5" opacity="0.45" />
        </g>
      );
    case 'tormenta_electrica':
    case 'desconexion':
      return (
        <g>
          <path d="M44 21 L28 45 L39 45 L35 67 L53 41 L42 41 Z" fill="#fbbf24" />
          {obj === 'desconexion' && (
            <line x1="23" y1="24" x2="57" y2="64" stroke="#fb7185" strokeWidth="3.5" strokeLinecap="round" />
          )}
        </g>
      );
    case 'golpe_calor':
      return (
        <g>
          <circle cx="40" cy="45" r="13" fill="#f59e0b" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            return (
              <line
                key={deg}
                x1={40 + Math.cos(rad) * 17}
                y1={45 + Math.sin(rad) * 17}
                x2={40 + Math.cos(rad) * 23}
                y2={45 + Math.sin(rad) * 23}
                stroke="#fbbf24"
                strokeWidth="3"
                strokeLinecap="round"
              />
            );
          })}
        </g>
      );
    case 'vampiro':
      return (
        <g>
          <path
            d="M16 42 C24 31, 33 34, 40 40 C47 34, 56 31, 64 42 C57 44, 53 50, 49 55 C45 49, 42 48, 40 52 C38 48, 35 49, 31 55 C27 50, 23 44, 16 42 Z"
            fill="#fb7185"
          />
          <polygon points="35,51 37,61 39,51" fill="#fff1f2" />
          <polygon points="41,51 43,61 45,51" fill="#fff1f2" />
        </g>
      );
    case 'cambio':
    case 'trueque':
      return (
        <g fill="none" stroke={obj === 'trueque' ? '#fbbf24' : color} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M24 37 L54 37 L47 30" />
          <path d="M56 53 L26 53 L33 60" />
        </g>
      );
    default:
      return (
        <g>
          <circle cx="40" cy="45" r="17" fill="none" stroke={color} strokeWidth="2.5" opacity="0.65" />
          <path
            d="M40 30 C47 35, 50 45, 40 60 C30 45, 33 35, 40 30 Z"
            fill={color}
          />
        </g>
      );
  }
}

function renderFallbackSvg(assetId: CardAssetId, compact: boolean): React.ReactNode {
  if (assetId === 'dorso_fruta' || assetId === 'dorso_objeto') {
    const isFruitBack = assetId === 'dorso_fruta';
    const bg = isFruitBack ? '#132a20' : '#1b2028';
    const accent = isFruitBack ? '#34d399' : '#f59e0b';
    return (
      <svg viewBox="0 0 80 110" className="h-full w-full select-none">
        <rect width="80" height="110" rx="8" fill={bg} />
        <rect
          x="5"
          y="5"
          width="70"
          height="100"
          rx="6"
          fill="none"
          stroke={accent}
          strokeWidth="1.5"
          strokeDasharray="4 2"
          opacity="0.65"
        />
        <circle cx="40" cy="52" r="18" fill={accent} opacity="0.14" />
        <path
          d="M21 50 C28 41, 35 43, 40 48 C45 43, 52 41, 59 50 C53 52, 49 56, 46 61 C43 57, 41 56, 40 59 C39 56, 37 57, 34 61 C31 56, 27 52, 21 50 Z"
          fill={accent}
        />
        {!compact && (
          <text
            x="40"
            y="88"
            textAnchor="middle"
            fill={accent}
            fontSize="7.5"
            fontWeight="700"
            letterSpacing="0.8"
          >
            {isFruitBack ? 'FRUTAS' : 'OBJETOS'}
          </text>
        )}
      </svg>
    );
  }

  if (assetId === 'portada') {
    return (
      <svg viewBox="0 0 240 130" className="h-full w-full select-none">
        <defs>
          <radialGradient id="moonGlow" cx="50%" cy="42%" r="52%">
            <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#08100d" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="240" height="130" rx="14" fill="#0d1a15" />
        <circle cx="120" cy="56" r="56" fill="url(#moonGlow)" />
        <circle cx="120" cy="48" r="24" fill="#fde68a" opacity="0.9" />
        <path
          d="M66 56 C84 36, 104 42, 120 53 C136 42, 156 36, 174 56 C158 59, 148 68, 140 78 C132 69, 124 68, 120 75 C116 68, 108 69, 100 78 C92 68, 82 59, 66 56 Z"
          fill="#111827"
          stroke="#f59e0b"
          strokeWidth="1.6"
        />
        <circle cx="88" cy="96" r="8" fill="#f43f5e" />
        <circle cx="120" cy="99" r="9" fill="#f59e0b" />
        <circle cx="152" cy="96" r="8" fill="#34d399" />
      </svg>
    );
  }

  if (assetId === 'licuadora') {
    return (
      <svg viewBox="0 0 80 110" className="h-full w-full select-none">
        <rect width="80" height="110" rx="8" fill="#13251e" />
        <rect x="27" y="16" width="26" height="6" rx="2" fill="#f59e0b" />
        <path
          d="M25 22 L55 22 L51 62 L29 62 Z"
          fill="#1e3a2f"
          stroke="#94a3b8"
          strokeWidth="2.2"
        />
        <path d="M55 28 L63 28 L61 50 L52 50" fill="none" stroke="#94a3b8" strokeWidth="2.2" />
        <path d="M25 62 L55 62 L58 86 L22 86 Z" fill="#334155" />
        <circle cx="40" cy="74" r="5.5" fill="#f59e0b" />
        {!compact && (
          <text x="40" y="100" textAnchor="middle" fill="#fde68a" fontSize="8" fontWeight="700">
            LICUADORA
          </text>
        )}
      </svg>
    );
  }

  // Fruta Normal o Mega Fruta
  if (assetId in FRUIT_NAMES) {
    const isMega = assetId.startsWith('mega_');
    const baseFruit = (isMega ? assetId.slice(5) : assetId) as NormalFruitType;
    const pal = FRUIT_PALETTE[baseFruit];
    const label = FRUIT_NAMES[assetId as keyof typeof FRUIT_NAMES];
    return (
      <svg viewBox="0 0 80 110" className="h-full w-full select-none">
        <rect width="80" height="110" rx="8" fill={pal.bg} />
        {isMega && (
          <>
            <rect
              x="3"
              y="3"
              width="74"
              height="104"
              rx="6"
              fill="none"
              stroke="#fbbf24"
              strokeWidth="2"
            />
            <circle cx="40" cy="46" r="26" fill="#fbbf24" opacity="0.16" />
            <rect x="49" y="7" width="24" height="14" rx="4" fill="#f59e0b" />
            <text x="61" y="17" textAnchor="middle" fill="#08100d" fontSize="8.5" fontWeight="800">
              x2
            </text>
          </>
        )}
        <g transform={isMega ? 'translate(-4, -5) scale(1.1)' : undefined}>
          {renderFruitGlyph(baseFruit)}
        </g>
        {!compact && (
          <text
            x="40"
            y="96"
            textAnchor="middle"
            fill="#f5f2ea"
            fontSize={isMega ? '7.2' : '8.2'}
            fontWeight="700"
          >
            {label}
          </text>
        )}
      </svg>
    );
  }

  // Bebidas
  if (assetId in DRINK_RECIPES) {
    const drink = assetId as DrinkType;
    const recipe = DRINK_RECIPES[drink];
    return (
      <svg viewBox="0 0 80 110" className="h-full w-full select-none">
        <rect width="80" height="110" rx="8" fill="#132328" />
        <rect x="48" y="7" width="25" height="14" rx="4" fill="#fbbf24" />
        <text x="60.5" y="16.8" textAnchor="middle" fill="#08100d" fontSize="7.5" fontWeight="800">
          {recipe.points} PT
        </text>
        {renderDrinkGlyph(drink)}
        {!compact && (
          <text x="40" y="95" textAnchor="middle" fill="#f5f2ea" fontSize="7.4" fontWeight="700">
            {recipe.name}
          </text>
        )}
      </svg>
    );
  }

  // Objetos (20 cartas)
  const obj = assetId as ObjectCardType;
  const meta = OBJECT_CARD_META[obj];
  const bg =
    meta.category === 'recoleccion'
      ? '#10261d'
      : meta.category === 'defensa'
        ? '#0f222d'
        : '#271419';
  const stroke =
    meta.category === 'recoleccion'
      ? '#34d399'
      : meta.category === 'defensa'
        ? '#38bdf8'
        : '#fb7185';

  return (
    <svg viewBox="0 0 80 110" className="h-full w-full select-none">
      <rect width="80" height="110" rx="8" fill={bg} />
      <rect
        x="3.5"
        y="3.5"
        width="73"
        height="103"
        rx="6"
        fill="none"
        stroke={stroke}
        strokeWidth="1.2"
        opacity="0.45"
      />
      {renderObjectGlyph(obj)}
      {!compact && (
        <text x="40" y="95" textAnchor="middle" fill="#f5f2ea" fontSize="6.9" fontWeight="700">
          {meta.name.length > 15 ? `${meta.name.slice(0, 14)}…` : meta.name}
        </text>
      )}
    </svg>
  );
}

export const CardArtwork: React.FC<CardArtworkProps> = ({
  assetId,
  alt,
  className = '',
  compact = false,
}) => {
  const baseName = CARD_ASSET_FILENAMES[assetId]?.replace(/\.(png|jpg)$/, '') || assetId;
  const [loadStage, setLoadStage] = useState<'png' | 'jpg' | 'fallback'>('png');

  useEffect(() => {
    setLoadStage('png');
  }, [assetId]);

  const handleImgError = () => {
    if (loadStage === 'png') {
      setLoadStage('jpg');
    } else if (loadStage === 'jpg') {
      setLoadStage('fallback');
    }
  };

  const src = loadStage === 'png' ? `./cards/${baseName}.png` : `./cards/${baseName}.jpg`;

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden rounded-lg ${
        loadStage === 'fallback' ? 'bg-[#102019] shadow-inner' : ''
      } ${className}`}
      data-card-asset={assetId}
    >
      {loadStage !== 'fallback' ? (
        <img
          src={src}
          alt={alt ?? assetId}
          loading="lazy"
          onError={handleImgError}
          className="h-full w-full object-contain drop-shadow-md"
        />
      ) : (
        renderFallbackSvg(assetId, compact)
      )}
    </div>
  );
};

