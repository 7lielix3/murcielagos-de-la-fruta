import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire, stripTypeScriptTypes } from 'node:module';
import { generateOfflineTailwindCss } from './offline_tailwind.mjs';

const require = createRequire(import.meta.url);
const parser = require('/opt/nvm/versions/node/v22.23.5/lib/node_modules/jest/node_modules/@babel/parser');

const WORKSPACE = '/home/antigravity';
const SCRATCH = '/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/e960f39c-e520-4776-87bf-eebc6f090e19/scratch';
const PORT = 5173;

function stripEsmSyntax(jsCode) {
  const ast = parser.parse(jsCode, { sourceType: 'module' });
  const edits = [];
  for (const node of ast.program.body) {
    if (node.type === 'ImportDeclaration' || node.type === 'ExportAllDeclaration') {
      edits.push([node.start, node.end, '']);
    } else if (node.type === 'ExportNamedDeclaration') {
      if (node.declaration) {
        edits.push([node.start, node.declaration.start, '']);
      } else {
        edits.push([node.start, node.end, '']);
      }
    }
  }
  edits.sort((a, b) => b[0] - a[0]);
  let out = jsCode;
  for (const [s, e, rep] of edits) {
    out = out.slice(0, s) + rep + out.slice(e);
  }
  return out;
}

function extractAllUtilityTokens(jsSource) {
  const tokens = new Set(['bg-[#08100d]', 'text-[#f5f2ea]', 'antialiased', 'm-0', 'p-0']);
  const ast = parser.parse(jsSource, { sourceType: 'script' });
  function visit(node) {
    if (!node || typeof node !== 'object') return;
    if (node.type === 'StringLiteral' && typeof node.value === 'string') {
      for (const t of node.value.split(/\s+/)) if (t) tokens.add(t);
    } else if (node.type === 'TemplateElement' && node.value?.raw) {
      for (const m of node.value.raw.matchAll(/class="([^"]*)"/g)) {
        for (const t of m[1].split(/\s+/)) if (t) tokens.add(t);
      }
      // Also capture partial class="... before ${...} and after }..."
      for (const part of node.value.raw.split(/\s+/)) {
        const cleaned = part.replace(/^class="/, '').replace(/"$/, '');
        if (cleaned && !cleaned.includes('<') && !cleaned.includes('=')) {
          tokens.add(cleaned);
        }
      }
    }
    for (const key of Object.keys(node)) {
      const val = node[key];
      if (Array.isArray(val)) val.forEach(visit);
      else if (val && typeof val.type === 'string') visit(val);
    }
  }
  visit(ast);
  return tokens;
}

function buildEngineBundle() {
  const order = [
    'src/engine/constants.ts',
    'src/engine/deck.ts',
    'src/engine/recipes.ts',
    'src/engine/gameEngine.ts',
    'src/engine/botAI.ts',
  ];
  let combined = '(function(){\n"use strict";\n';
  for (const rel of order) {
    const ts = fs.readFileSync(path.join(WORKSPACE, rel), 'utf8');
    combined += `\n// --- ${rel} ---\n` + stripEsmSyntax(stripTypeScriptTypes(ts)) + '\n';
  }
  combined +=
    '\nwindow.MurcielagosEngine = { POINTS_TO_WIN, NORMAL_FRUITS, MEGA_FRUITS, OBJECT_CARDS, DRINK_TYPES, CARD_ASSET_FILENAMES, getCardAssetPath, FRUIT_NAMES, DRINK_RECIPES, OBJECT_CARD_META, createInitialGame, applyCommand, decideBotCommand, getExpectedActorId, getActivePlayer, getPlayerById, getPlayerPoints, getBlindCardCount, getSearchableFruitTypesInDeck, findAvailableRecipesForPlayer, validateRecipeSelection };\n})();\n';
  return combined;
}

function buildFullHtml() {
  const engineJs = buildEngineBundle();
  const uiJs = fs.readFileSync(path.join(SCRATCH, 'ui_app.js'), 'utf8');
  const css = generateOfflineTailwindCss(extractAllUtilityTokens(uiJs));

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>Murciélagos de la Fruta — Beta 1 vs 2 Bots</title>
  <style>${css}</style>
</head>
<body class="bg-[#08100d] text-[#f5f2ea] antialiased m-0 p-0">
  <div id="app"></div>
  <script>${engineJs}</script>
  <script>${uiJs}</script>
</body>
</html>`;
}

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath.startsWith('/cards/')) {
    const fileName = path.basename(urlPath);
    let cardPath = path.join(WORKSPACE, 'public', 'cards', fileName);
    if (!fs.existsSync(cardPath)) {
      const altFileName = fileName.replace(/\.png$/, '.jpg').replace(/\.jpg$/, '.png');
      const altPath = path.join(WORKSPACE, 'public', 'cards', altFileName);
      if (fs.existsSync(altPath)) {
        cardPath = altPath;
      }
    }
    if (fs.existsSync(cardPath) && fs.statSync(cardPath).isFile()) {
      const ext = path.extname(cardPath).toLowerCase();
      const contentType = ext === '.png' ? 'image/png' : 'image/jpeg';
      res.writeHead(200, { 'Content-Type': contentType, 'Cache-Control': 'no-cache' });
      fs.createReadStream(cardPath).pipe(res);
      return;
    }
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Card asset not found');
    return;
  }

  if (urlPath === '/' || urlPath === '/index.html') {
    const html = buildFullHtml();
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
    res.end(html);
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not found');
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Murciélagos de la Fruta server listening on http://localhost:${PORT}`);
});
