const PALETTE = {
  black: '#000000',
  white: '#ffffff',
  'amber-100': '#fef3c7',
  'amber-200': '#fde68a',
  'amber-300': '#fcd34d',
  'amber-400': '#fbbf24',
  'amber-500': '#f59e0b',
  'emerald-200': '#a7f3d0',
  'emerald-300': '#6ee7b7',
  'emerald-400': '#34d399',
  'emerald-500': '#10b981',
  'emerald-600': '#059669',
  'emerald-700': '#047857',
  'emerald-800': '#065f46',
  'emerald-900': '#064e3b',
  'emerald-950': '#022c22',
  'rose-100': '#ffe4e6',
  'rose-200': '#fecdd3',
  'rose-300': '#fda4af',
  'rose-400': '#fb7185',
  'rose-500': '#f43f5e',
  'rose-600': '#e11d48',
  'rose-950': '#4c0519',
  'sky-200': '#bae6fd',
  'sky-300': '#7dd3fc',
  'sky-400': '#38bdf8',
  'sky-500': '#0ea5e9',
  'sky-950': '#082f49',
  'stone-100': '#f5f5f4',
  'stone-200': '#e7e5e4',
  'stone-300': '#d6d3d1',
  'stone-400': '#a8a29e',
  'stone-500': '#78716c',
  'stone-600': '#57534e',
  'stone-700': '#44403c',
  'stone-800': '#292524',
  'stone-900': '#1c1917',
  'stone-950': '#0c0a09',
};

function hexToRgba(hex, alphaPct) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${(alphaPct / 100).toFixed(2)})`;
}

function resolveColor(token) {
  let colorPart = token;
  let alpha = null;
  if (token.includes('/')) {
    const [c, a] = token.split('/');
    colorPart = c;
    alpha = Number(a);
  }
  let hex = null;
  if (colorPart.startsWith('[') && colorPart.endsWith(']')) {
    hex = colorPart.slice(1, -1);
  } else if (PALETTE[colorPart]) {
    hex = PALETTE[colorPart];
  }
  if (!hex) return null;
  return alpha !== null ? hexToRgba(hex, alpha) : hex;
}

function escapeSelector(cls) {
  return cls.replace(/([^a-zA-Z0-9_-])/g, '\\$1');
}

function remSpacing(numStr) {
  const n = Number(numStr);
  if (Number.isNaN(n)) return null;
  if (n === 0) return '0px';
  return `${(n * 0.25).toFixed(3).replace(/\.?0+$/, '')}rem`;
}

export function compileBaseDeclaration(base) {
  // Display & Visibility
  const exactMap = {
    block: 'display: block;',
    'inline-block': 'display: inline-block;',
    flex: 'display: flex;',
    grid: 'display: grid;',
    hidden: 'display: none;',
    'flex-1': 'flex: 1 1 0%;',
    'flex-col': 'flex-direction: column;',
    'flex-row': 'flex-direction: row;',
    'flex-wrap': 'flex-wrap: wrap;',
    'shrink-0': 'flex-shrink: 0;',
    'items-center': 'align-items: center;',
    'items-start': 'align-items: flex-start;',
    'items-end': 'align-items: flex-end;',
    'justify-between': 'justify-content: space-between;',
    'justify-center': 'justify-content: center;',
    'justify-end': 'justify-content: flex-end;',
    'justify-around': 'justify-content: space-around;',
    'grid-cols-1': 'grid-template-columns: repeat(1, minmax(0, 1fr));',
    'grid-cols-2': 'grid-template-columns: repeat(2, minmax(0, 1fr));',
    'grid-cols-4': 'grid-template-columns: repeat(4, minmax(0, 1fr));',
    relative: 'position: relative;',
    fixed: 'position: fixed;',
    'inset-0': 'inset: 0px;',
    'z-50': 'z-index: 50;',
    'w-full': 'width: 100%;',
    'h-full': 'height: 100%;',
    'h-screen': 'height: 100vh;',
    'min-h-screen': 'min-height: 100vh;',
    'min-w-0': 'min-width: 0px;',
    'max-w-sm': 'max-width: 24rem;',
    'max-w-md': 'max-width: 28rem;',
    'max-w-lg': 'max-width: 32rem;',
    'max-w-xl': 'max-width: 36rem;',
    'overflow-hidden': 'overflow: hidden;',
    'overflow-x-auto': 'overflow-x: auto;',
    'overflow-y-auto': 'overflow-y: auto;',
    'object-cover': 'object-fit: cover;',
    'select-none': 'user-select: none;',
    'whitespace-nowrap': 'white-space: nowrap;',
    truncate: 'overflow: hidden; text-overflow: ellipsis; white-space: nowrap;',
    italic: 'font-style: italic;',
    uppercase: 'text-transform: uppercase;',
    'text-left': 'text-align: left;',
    'text-center': 'text-align: center;',
    'font-normal': 'font-weight: 400;',
    'font-semibold': 'font-weight: 600;',
    'font-bold': 'font-weight: 700;',
    'font-extrabold': 'font-weight: 800;',
    'font-mono': 'font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;',
    'text-xs': 'font-size: 0.75rem; line-height: 1rem;',
    'text-sm': 'font-size: 0.875rem; line-height: 1.25rem;',
    'text-base': 'font-size: 1rem; line-height: 1.5rem;',
    'text-lg': 'font-size: 1.125rem; line-height: 1.75rem;',
    'text-2xl': 'font-size: 1.5rem; line-height: 2rem;',
    'text-3xl': 'font-size: 1.875rem; line-height: 2.25rem;',
    'leading-relaxed': 'line-height: 1.625;',
    'tracking-wider': 'letter-spacing: 0.05em;',
    underline: 'text-decoration: underline;',
    'outline-none': 'outline: 2px solid transparent; outline-offset: 2px;',
    'list-decimal': 'list-style-type: decimal;',
    antialiased: '-webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale;',
    rounded: 'border-radius: 0.25rem;',
    'rounded-lg': 'border-radius: 0.5rem;',
    'rounded-xl': 'border-radius: 0.75rem;',
    'rounded-2xl': 'border-radius: 1rem;',
    'rounded-t-2xl': 'border-top-left-radius: 1rem; border-top-right-radius: 1rem;',
    'rounded-full': 'border-radius: 9999px;',
    border: 'border-width: 1px;',
    'border-t': 'border-top-width: 1px;',
    'border-b': 'border-bottom-width: 1px;',
    'border-l': 'border-left-width: 1px;',
    'border-l-2': 'border-left-width: 2px;',
    'shadow-lg': 'box-shadow: 0 10px 15px -3px rgba(0,0,0,0.45), 0 4px 6px -4px rgba(0,0,0,0.4);',
    'shadow-2xl': 'box-shadow: 0 25px 50px -12px rgba(0,0,0,0.72);',
    'animate-pulse': 'animation: twPulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;',
    'opacity-40': 'opacity: 0.4;',
    'opacity-50': 'opacity: 0.5;',
    'opacity-65': 'opacity: 0.65;',
    'opacity-70': 'opacity: 0.7;',
    'opacity-88': 'opacity: 0.88;',
    'aspect-[16/9]': 'aspect-ratio: 16 / 9;',
  };

  if (exactMap[base]) return exactMap[base];

  // Arbitrary max-h-[..vh]
  const maxHMatch = base.match(/^max-h-\[([^\]]+)\]$/);
  if (maxHMatch) return `max-height: ${maxHMatch[1]};`;

  // Width / Height numeric scale
  const whMatch = base.match(/^(w|h)-(\d+(?:\.\d+)?)$/);
  if (whMatch) {
    const val = remSpacing(whMatch[2]);
    if (val) return `${whMatch[1] === 'w' ? 'width' : 'height'}: ${val};`;
  }

  // Gap
  const gapMatch = base.match(/^gap-(\d+(?:\.\d+)?)$/);
  if (gapMatch) {
    const val = remSpacing(gapMatch[1]);
    if (val) return `gap: ${val};`;
  }

  // Padding & Margin
  const pmMatch = base.match(/^(p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|ml|mr)-(\d+(?:\.\d+)?)$/);
  if (pmMatch) {
    const val = remSpacing(pmMatch[2]);
    if (val) {
      const map = {
        p: `padding: ${val};`,
        px: `padding-left: ${val}; padding-right: ${val};`,
        py: `padding-top: ${val}; padding-bottom: ${val};`,
        pt: `padding-top: ${val};`,
        pb: `padding-bottom: ${val};`,
        pl: `padding-left: ${val};`,
        pr: `padding-right: ${val};`,
        m: `margin: ${val};`,
        mx: `margin-left: ${val}; margin-right: ${val};`,
        my: `margin-top: ${val}; margin-bottom: ${val};`,
        mt: `margin-top: ${val};`,
        mb: `margin-bottom: ${val};`,
        ml: `margin-left: ${val};`,
        mr: `margin-right: ${val};`,
      };
      return map[pmMatch[1]];
    }
  }

  // Background color
  if (base.startsWith('bg-')) {
    const col = resolveColor(base.slice(3));
    if (col) return `background-color: ${col};`;
  }

  // Text color
  if (base.startsWith('text-')) {
    const col = resolveColor(base.slice(5));
    if (col) return `color: ${col};`;
  }

  // Border color
  if (base.startsWith('border-')) {
    const col = resolveColor(base.slice(7));
    if (col) return `border-color: ${col};`;
  }

  return null;
}

export function generateOfflineTailwindCss(classTokens) {
  let css = `
*, ::before, ::after {
  box-sizing: border-box;
  border-width: 0;
  border-style: solid;
  border-color: #064e3b;
}
html, body {
  margin: 0;
  padding: 0;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  line-height: 1.5;
  background-color: #08100d;
  color: #f5f2ea;
}
h1, h2, h3, h4, p, ol, ul {
  margin: 0;
  padding: 0;
}
h1, h2, h3 {
  font-family: Georgia, "Times New Roman", serif;
  letter-spacing: -0.015em;
}
button, input {
  font-family: inherit;
  font-size: 100%;
  color: inherit;
  margin: 0;
  padding: 0;
  background-color: transparent;
}
button {
  cursor: pointer;
}
button:disabled {
  cursor: not-allowed;
}
img, svg {
  display: block;
  max-width: 100%;
}
@keyframes twPulse {
  50% { opacity: 0.55; }
}
`;

  const smRules = [];
  const lgRules = [];

  for (const rawToken of classTokens) {
    // space-y-*
    const spaceMatch = rawToken.match(/^space-y-(\d+(?:\.\d+)?)$/);
    if (spaceMatch) {
      const val = remSpacing(spaceMatch[1]);
      if (val) {
        css += `.${escapeSelector(rawToken)} > :not([hidden]) ~ :not([hidden]) { margin-top: ${val}; }\n`;
        continue;
      }
    }

    let media = null;
    let pseudo = '';
    let base = rawToken;

    if (base.startsWith('sm:')) {
      media = 'sm';
      base = base.slice(3);
    } else if (base.startsWith('lg:')) {
      media = 'lg';
      base = base.slice(3);
    }

    if (base.startsWith('hover:')) {
      pseudo = ':hover';
      base = base.slice(6);
    } else if (base.startsWith('focus:')) {
      pseudo = ':focus';
      base = base.slice(6);
    } else if (base.startsWith('disabled:')) {
      pseudo = ':disabled';
      base = base.slice(9);
    }

    const decl = compileBaseDeclaration(base);
    if (!decl) continue;

    const rule = `.${escapeSelector(rawToken)}${pseudo} { ${decl} }`;
    if (media === 'sm') smRules.push(rule);
    else if (media === 'lg') lgRules.push(rule);
    else css += `${rule}\n`;
  }

  if (smRules.length > 0) {
    css += `@media (min-width: 640px) {\n  ${smRules.join('\n  ')}\n}\n`;
  }
  if (lgRules.length > 0) {
    css += `@media (min-width: 1024px) {\n  ${lgRules.join('\n  ')}\n}\n`;
  }

  return css;
}
