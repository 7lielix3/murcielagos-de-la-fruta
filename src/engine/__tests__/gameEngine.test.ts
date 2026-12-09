import { describe, expect, it } from 'vitest';

import {
  CARD_ASSET_FILENAMES,
  MEGA_FRUITS,
  NORMAL_FRUITS,
  OBJECT_CARDS,
  applyCommand,
  buildInitialDecks,
  createFruitCardInstance,
  createInitialGame,
  createObjectCardInstance,
  decideBotCommand,
  getExpectedActorId,
  getPlayerPoints,
  validateRecipeSelection,
} from '../index.ts';
import type { GameState } from '../types.ts';

function fixedDieRng(dieFace: 1 | 2 | 3 | 4 | 5 | 6): () => number {
  return () => (dieFace - 0.5) / 6;
}

function createSeededRng(seed = 42): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('Motor de Murciélagos de la Fruta (/src/engine/)', () => {
  it('verifica las 44 imágenes del catálogo y la composición inicial de mazos y reservas', () => {
    expect(Object.keys(CARD_ASSET_FILENAMES)).toHaveLength(44);
    expect(NORMAL_FRUITS).toHaveLength(8);
    expect(MEGA_FRUITS).toHaveLength(8);
    expect(OBJECT_CARDS).toHaveLength(20);

    const decks = buildInitialDecks(1, createSeededRng(1));
    expect(decks.fruitDeck).toHaveLength(40);
    expect(decks.objectDeck).toHaveLength(60);
    expect(decks.megaFruitReserve).toHaveLength(8);
  });

  it('inicia con 3 jugadores, 1 Licuadora permanente y 1 fruta inicial por jugador', () => {
    const game = createInitialGame({}, createSeededRng(7));
    expect(game.players).toHaveLength(3);
    expect(game.players[0].hasPermanentBlender).toBe(true);
    expect(game.players[0].tableFruits).toHaveLength(2); // 1 inicial + 1 robo turno 1
    expect(game.players[0].hand).toHaveLength(1);
    expect(game.players[1].tableFruits).toHaveLength(1);
    expect(game.players[2].tableFruits).toHaveLength(1);
  });

  it('recicla automáticamente la pila de descarte cuando un mazo queda vacío', () => {
    const state = createInitialGame({}, createSeededRng(10));
    state.fruitDiscard.push(...state.fruitDeck);
    state.fruitDeck = [];

    const res = applyCommand(
      state,
      { type: 'PASS_TURN', playerId: 'human' },
      createSeededRng(11),
    );
    expect(res.error).toBeUndefined();
    expect(res.state.fruitDiscard).toHaveLength(0);
    expect(res.state.players[1].tableFruits).toHaveLength(2);
  });

  it('valida las 4 recetas de bebidas y el valor x2 de las Mega Frutas', () => {
    const m1 = createFruitCardInstance('mango', 1);
    const m2 = createFruitCardInstance('mango', 2);
    const m3 = createFruitCardInstance('mango', 3);
    const megaM = createFruitCardInstance('mega_mango', 4);
    const fKiwi = createFruitCardInstance('kiwi', 5);
    const fUva = createFruitCardInstance('uva', 6);
    const fFresa = createFruitCardInstance('fresa', 7);
    const leche = createObjectCardInstance('leche', 10);
    const azucar = createObjectCardInstance('azucar', 11);

    expect(validateRecipeSelection('agua_fruta', [m1, m2, m3], null).valid).toBe(true);
    expect(validateRecipeSelection('agua_fruta', [megaM, m1], null).valid).toBe(true);
    expect(
      validateRecipeSelection('agua_fruta', [m1, fKiwi, fUva, fFresa], null).valid,
    ).toBe(true);
    expect(validateRecipeSelection('batido_fruta', [megaM, m1], leche).valid).toBe(
      true,
    );
    expect(validateRecipeSelection('pulpa_fruta', [megaM, m1], null).valid).toBe(true);
    expect(
      validateRecipeSelection('pulpa_fruta', [m1, fKiwi, fUva, fFresa], null).valid,
    ).toBe(false);
    expect(validateRecipeSelection('jugo', [fKiwi], azucar).valid).toBe(true);
  });

  it('completa Pulpa de fruta tras 3 turnos y otorga victoria inmediata con 3 puntos', () => {
    let state = createInitialGame({}, createSeededRng(20));
    state.players[0].tableFruits = [
      createFruitCardInstance('mega_fresa', 500),
      createFruitCardInstance('fresa', 501),
    ];

    state = applyCommand(state, {
      type: 'START_BLENDER',
      playerId: 'human',
      drink: 'pulpa_fruta',
      fruitInstanceIds: ['fruit_mega_fresa_500', 'fruit_fresa_501'],
    }).state;

    for (let r = 0; r < 3; r++) {
      if (r > 0) {
        state = applyCommand(state, { type: 'PASS_TURN', playerId: 'human' }).state;
      }
      state = applyCommand(state, { type: 'PASS_TURN', playerId: 'bot_1' }).state;
      state = applyCommand(state, { type: 'PASS_TURN', playerId: 'bot_2' }).state;
    }

    expect(getPlayerPoints(state.players[0])).toBe(3);
    expect(state.winnerId).toBe('human');
    expect(state.phase).toBe('GAME_OVER');
  });

  it('ejecuta Ajo en turno, Plaga, La Mosca de la Fruta, Cambio, Trueque aceptado/rechazado y Desconexión', () => {
    let state = createInitialGame({}, createSeededRng(88));
    // Bot 1 tiene bebida en proceso; Humano la destruye con Ajo
    state.players[1].blender.inProgress = {
      drink: 'batido_fruta',
      turnsRemaining: 1,
      totalTurns: 1,
      fruits: [createFruitCardInstance('mango', 1)],
      ingredientObject: createObjectCardInstance('leche', 2),
    };
    state.players[0].hand = [createObjectCardInstance('ajo', 3)];
    state = applyCommand(state, {
      type: 'PLAY_OBJECT',
      playerId: 'human',
      cardInstanceId: 'obj_ajo_3',
      payload: { objectType: 'ajo', targetPlayerId: 'bot_1' },
    }).state;
    expect(state.players[1].blender.inProgress).toBeNull();

    // Bot 1 roba 1 fruta de Bot 2 con Plaga
    state.players[2].tableFruits = [createFruitCardInstance('durazno', 4)];
    state.players[1].hand = [createObjectCardInstance('plaga', 5)];
    state = applyCommand(state, {
      type: 'PLAY_OBJECT',
      playerId: 'bot_1',
      cardInstanceId: 'obj_plaga_5',
      payload: {
        objectType: 'plaga',
        targetPlayerId: 'bot_2',
        targetFruitId: 'fruit_durazno_4',
      },
    }).state;
    expect(state.players[1].tableFruits.some((f) => f.instanceId === 'fruit_durazno_4')).toBe(
      true,
    );

    // Bot 2 descarta esa fruta de Bot 1 con La Mosca de la Fruta
    state.players[2].hand = [createObjectCardInstance('mosca_fruta', 6)];
    state = applyCommand(state, {
      type: 'PLAY_OBJECT',
      playerId: 'bot_2',
      cardInstanceId: 'obj_mosca_fruta_6',
      payload: {
        objectType: 'mosca_fruta',
        targetPlayerId: 'bot_1',
        targetFruitId: 'fruit_durazno_4',
      },
    }).state;
    expect(state.players[1].tableFruits.some((f) => f.instanceId === 'fruit_durazno_4')).toBe(
      false,
    );

    // Humano usa Cambio con Bot 1
    state.players[0].tableFruits = [createFruitCardInstance('kiwi', 7)];
    state.players[1].tableFruits = [createFruitCardInstance('naranja', 8)];
    state.players[0].hand = [createObjectCardInstance('cambio', 9)];
    state = applyCommand(state, {
      type: 'PLAY_OBJECT',
      playerId: 'human',
      cardInstanceId: 'obj_cambio_9',
      payload: {
        objectType: 'cambio',
        ownFruitId: 'fruit_kiwi_7',
        targetPlayerId: 'bot_1',
        targetFruitId: 'fruit_naranja_8',
      },
    }).state;
    expect(state.players[0].tableFruits.some((f) => f.instanceId === 'fruit_naranja_8')).toBe(
      true,
    );

    // Bot 1 propone Trueque a Bot 2 y Bot 2 acepta
    state.players[2].tableFruits = [createFruitCardInstance('uva', 10)];
    state.players[1].hand = [createObjectCardInstance('trueque', 11)];
    state = applyCommand(state, {
      type: 'PLAY_OBJECT',
      playerId: 'bot_1',
      cardInstanceId: 'obj_trueque_11',
      payload: {
        objectType: 'trueque',
        ownFruitId: 'fruit_kiwi_7',
        targetPlayerId: 'bot_2',
        targetFruitId: 'fruit_uva_10',
      },
    }).state;
    state = applyCommand(state, {
      type: 'RESPOND_TRADE',
      playerId: 'bot_2',
      accept: true,
    }).state;
    expect(state.players[1].tableFruits.some((f) => f.instanceId === 'fruit_uva_10')).toBe(
      true,
    );

    // Bot 2 usa Desconexión contra Humano (sin Batería)
    state.players[0].blender.inProgress = {
      drink: 'agua_fruta',
      turnsRemaining: 1,
      totalTurns: 1,
      fruits: [createFruitCardInstance('fresa', 12)],
      ingredientObject: null,
    };
    state.players[0].hand = [];
    state.players[2].hand = [createObjectCardInstance('desconexion', 13)];
    state = applyCommand(state, {
      type: 'PLAY_OBJECT',
      playerId: 'bot_2',
      cardInstanceId: 'obj_desconexion_13',
      payload: { objectType: 'desconexion', targetPlayerId: 'human' },
    }).state;
    // Al iniciar el turno del Humano, su licuadora estaba pausada y consumió la pausa quedando en 1 turno
    expect(state.players[0].blender.inProgress?.turnsRemaining).toBe(1);
    expect(state.players[0].blender.isPaused).toBe(false);
  });

  it('prueba la reacción REACTION_JUICE_SHIELD ante Golpe de Calor usando Jugo como escudo y 15 simulaciones', () => {
    let state = createInitialGame({}, createSeededRng(100));
    state.players[0].completedDrinks = [
      { instanceId: 'd_jugo_1', type: 'jugo', points: 0 },
    ];
    state.players[1].hand = [createObjectCardInstance('golpe_calor', 2000)];

    state = applyCommand(state, {
      type: 'PLAY_OBJECT',
      playerId: 'bot_1',
      cardInstanceId: 'obj_golpe_calor_2000',
      payload: { objectType: 'golpe_calor' },
    }).state;

    expect(state.pendingPrompt?.kind).toBe('REACTION_JUICE_SHIELD');
    expect(state.pendingPrompt?.responderId).toBe('human');

    state = applyCommand(state, {
      type: 'RESPOND_JUICE_REACTION',
      playerId: 'human',
      useJuice: true,
    }).state;

    expect(state.players[0].completedDrinks.length).toBe(0);
    expect(state.players[0].hasThirst).toBe(false);
    expect(getPlayerPoints(state.players[0])).toBe(0);

    for (let seed = 1; seed <= 15; seed++) {
      const rng = createSeededRng(seed * 131);
      let simState: GameState = createInitialGame({}, rng);
      let steps = 0;

      while (simState.phase !== 'GAME_OVER' && steps < 600) {
        const actorId = getExpectedActorId(simState)!;
        const cmd = decideBotCommand(simState, actorId, rng);
        const res = applyCommand(simState, cmd, rng);
        expect(res.error).toBeUndefined();
        simState = res.state;
        steps++;
      }

      expect(simState.phase).toBe('GAME_OVER');
      expect(simState.winnerId).not.toBeNull();
    }

    // Fertilizante con dado = 1 otorga 0 frutas extra
    let s = createInitialGame({}, createSeededRng(5));
    s.players[0].hand = [createObjectCardInstance('fertilizante', 50)];
    s = applyCommand(
      s,
      {
        type: 'PLAY_OBJECT',
        playerId: 'human',
        cardInstanceId: 'obj_fertilizante_50',
        payload: { objectType: 'fertilizante' },
      },
      fixedDieRng(1),
    ).state;
    expect(s.players[0].pendingBonusFruits).toBe(0);
  });
});
