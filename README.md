# Murciélagos de la Fruta (Beta Web — 1 Jugador vs 2 Bots)

Aplicación web **mobile-first** construida con **React 19, Vite 6, TypeScript, Tailwind CSS v4 y Vitest** para el juego de cartas por turnos *Murciélagos de la Fruta*.

## Arquitectura del Proyecto

- `/src/engine/`: Motor de reglas 100% puro e independiente de la interfaz (`types.ts`, `constants.ts`, `deck.ts`, `recipes.ts`, `gameEngine.ts`, `botAi.ts`).
- `/src/engine/__tests__/`: Pruebas unitarias completas (compatibles con **Vitest** vía `npm test` y con el ejecutor nativo de TypeScript de **Node.js 22** vía `npm run test:node`).
- `/src/components/` y `/src/hooks/`: Interfaz mobile-first conectada al motor, con asistente de recetas, ventanas de reacción fuera de turno y **Registro de Eventos (Game Log)** en vivo.
- `/public/cards/`: Carpeta preparada para depositar las **44 imágenes `.png`** del catálogo oficial (`licuadora.png`, `agua_fruta.png`, ..., `portada.png`). Si alguna imagen aún no está presente, `<CardArtwork />` renderiza automáticamente su ilustración vectorial SVG temática de respaldo.

## Comandos

```bash
# Instalar dependencias
npm install

# Ejecutar servidor de desarrollo
npm run dev

# Ejecutar pruebas unitarias con Vitest
npm test

# Ejecutar pruebas unitarias directamente con Node 22 (sin dependencias externas)
npm run test:node

# Compilar para producción
npm run build
```


## Jugar en línea (celular o PC)
Publicado en GitHub Pages: https://7lielix3.github.io/murcielagos-de-la-fruta/

## Ejecutar localmente
```bash
npm install
npm run dev
```
Tests del motor: `npm run test:node`.
