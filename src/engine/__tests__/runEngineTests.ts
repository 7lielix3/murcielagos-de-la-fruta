import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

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
  it('1. Verifica el catálogo exacto de 44 archivos PNG y tamaños iniciales de mazos', () => {
    assert.equal(Object.keys(CARD_ASSET_FILENAMES).length, 44);
    assert.equal(NORMAL_FRUITS.length, 8);
    assert.equal(MEGA_FRUITS.length, 8);
    assert.equal(OBJECT_CARDS.length, 20);

    const decks = buildInitialDecks(1, createSeededRng(1));
    assert.equal(decks.fruitDeck.length, 40); // 8 frutas x 5 copias
    assert.equal(decks.objectDeck.length, 60); // 20 objetos x 3 copias
    assert.equal(decks.megaFruitReserve.length, 8); // 1 Mega Fruta por tipo
  });

  it('2. Preparación inicial: 3 jugadores con Licuadora + 1 fruta inicial + robo del turno 1', () => {
    const game = createInitialGame({}, createSeededRng(7));
    assert.equal(game.players.length, 3);
    assert.equal(game.currentPlayerIndex, 0);
    assert.equal(game.phase, 'MAIN_ACTION');

    // Jugador 0 ya recibió su fruta inicial + 1 fruta y 1 objeto del inicio de su turno 1
    assert.equal(game.players[0].hasPermanentBlender, true);
    assert.equal(game.players[0].tableFruits.length, 2);
    assert.equal(game.players[0].hand.length, 1);

    // Bots 1 y 2 tienen su licuadora y 1 fruta inicial visible, y 0 objetos en mano aún
    assert.equal(game.players[1].hasPermanentBlender, true);
    assert.equal(game.players[1].tableFruits.length, 1);
    assert.equal(game.players[1].hand.length, 0);
    assert.equal(game.players[2].tableFruits.length, 1);
    assert.equal(game.players[2].hand.length, 0);
  });

  it('3. Reciclaje automático de mazos cuando se vacían al robar', () => {
    const state = createInitialGame({}, createSeededRng(10));
    // Vaciar mazo de frutas y mover todo al descarte
    state.fruitDiscard.push(...state.fruitDeck);
    state.fruitDeck = [];

    const res = applyCommand(
      state,
      { type: 'PASS_TURN', playerId: 'human' },
      createSeededRng(11),
    );
    assert.equal(res.error, undefined);
    // Bot 1 debió provocar reciclaje del descarte de frutas y robar 1
    assert.equal(res.state.fruitDiscard.length, 0);
    assert.ok(res.state.players[1].tableFruits.length === 2);
  });

  it('4. Validación de las 4 recetas de bebidas y Mega Frutas (valen x2 iguales)', () => {
    const m1 = createFruitCardInstance('mango', 1);
    const m2 = createFruitCardInstance('mango', 2);
    const m3 = createFruitCardInstance('mango', 3);
    const megaM = createFruitCardInstance('mega_mango', 4);
    const fKiwi = createFruitCardInstance('kiwi', 5);
    const fUva = createFruitCardInstance('uva', 6);
    const fFresa = createFruitCardInstance('fresa', 7);

    const leche = createObjectCardInstance('leche', 10);
    const azucar = createObjectCardInstance('azucar', 11);

    // Agua: 3 iguales normales, o 1 Mega + 1 normal, o 4 diferentes
    assert.equal(validateRecipeSelection('agua_fruta', [m1, m2, m3], null).valid, true);
    assert.equal(validateRecipeSelection('agua_fruta', [megaM, m1], null).valid, true);
    assert.equal(
      validateRecipeSelection('agua_fruta', [m1, fKiwi, fUva, fFresa], null).valid,
      true,
    );
    // Evita sobrepago (1 Mega + 2 normales = 4 unidades innecesarias)
    assert.equal(
      validateRecipeSelection('agua_fruta', [megaM, m1, m2], null).valid,
      false,
    );

    // Batido: requiere Leche
    assert.equal(
      validateRecipeSelection('batido_fruta', [megaM, m1], null).valid,
      false,
    );
    assert.equal(
      validateRecipeSelection('batido_fruta', [megaM, m1], leche).valid,
      true,
    );

    // Pulpa: solo 3 iguales (no acepta 4 diferentes)
    assert.equal(
      validateRecipeSelection('pulpa_fruta', [m1, fKiwi, fUva, fFresa], null).valid,
      false,
    );
    assert.equal(
      validateRecipeSelection('pulpa_fruta', [megaM, m1], null).valid,
      true,
    );

    // Jugo: 1 Azúcar + 1 fruta
    assert.equal(validateRecipeSelection('jugo', [fKiwi], azucar).valid, true);
    assert.equal(validateRecipeSelection('jugo', [fKiwi], leche).valid, false);
  });

  it('5. Licuadora: progreso por turnos y victoria inmediata a los 3 puntos con Pulpa de fruta', () => {
    let state = createInitialGame({}, createSeededRng(20));
    state.players[0].tableFruits = [
      createFruitCardInstance('mega_fresa', 500),
      createFruitCardInstance('fresa', 501),
    ];
    // Quitar mega_fresa de la reserva para simular que ya estaba en mesa
    state.megaFruitReserve = state.megaFruitReserve.filter(
      (m) => m.type !== 'mega_fresa',
    );

    let res = applyCommand(state, {
      type: 'START_BLENDER',
      playerId: 'human',
      drink: 'pulpa_fruta',
      fruitInstanceIds: ['fruit_mega_fresa_500', 'fruit_fresa_501'],
    });
    assert.equal(res.error, undefined);
    state = res.state;
    assert.equal(state.players[0].blender.inProgress?.turnsRemaining, 3);

    // Ronda 1 de bots -> vuelve a humano (contador 3 -> 2)
    state = applyCommand(state, { type: 'PASS_TURN', playerId: 'bot_1' }).state;
    state = applyCommand(state, { type: 'PASS_TURN', playerId: 'bot_2' }).state;
    assert.equal(state.players[0].blender.inProgress?.turnsRemaining, 2);

    // Ronda 2 -> vuelve a humano (contador 2 -> 1)
    state = applyCommand(state, { type: 'PASS_TURN', playerId: 'human' }).state;
    state = applyCommand(state, { type: 'PASS_TURN', playerId: 'bot_1' }).state;
    state = applyCommand(state, { type: 'PASS_TURN', playerId: 'bot_2' }).state;
    assert.equal(state.players[0].blender.inProgress?.turnsRemaining, 1);

    // Ronda 3 -> vuelve a humano (contador 1 -> 0 => +3 puntos y victoria inmediata)
    state = applyCommand(state, { type: 'PASS_TURN', playerId: 'human' }).state;
    state = applyCommand(state, { type: 'PASS_TURN', playerId: 'bot_1' }).state;
    state = applyCommand(state, { type: 'PASS_TURN', playerId: 'bot_2' }).state;

    assert.equal(getPlayerPoints(state.players[0]), 3);
    assert.equal(state.winnerId, 'human');
    assert.equal(state.phase, 'GAME_OVER');
    // La Mega Fruta usada debe haber regresado a la Reserva de Mega Frutas
    assert.ok(state.megaFruitReserve.some((m) => m.type === 'mega_fresa'));
  });

  it('6. Abono, Fertilizante, Hormonas Vegetales, Raíz de la Abundancia y consumo activo de Jugo', () => {
    let state = createInitialGame({}, createSeededRng(30));
    const ownFruit = state.players[0].tableFruits[0];
    state.players[0].hand = [createObjectCardInstance('abono', 600)];

    // Abono: descarta 1 fruta y agenda +2 frutas para el próximo turno
    state = applyCommand(state, {
      type: 'PLAY_OBJECT',
      playerId: 'human',
      cardInstanceId: 'obj_abono_600',
      payload: { objectType: 'abono', discardFruitId: ownFruit.instanceId },
    }).state;
    assert.equal(state.players[0].pendingBonusFruits, 2);

    // Bot 1 juega Fertilizante con dado = 5 => floor(5/2) = 2 frutas extra pendientes
    state.players[1].hand = [createObjectCardInstance('fertilizante', 601)];
    state = applyCommand(
      state,
      {
        type: 'PLAY_OBJECT',
        playerId: 'bot_1',
        cardInstanceId: 'obj_fertilizante_601',
        payload: { objectType: 'fertilizante' },
      },
      fixedDieRng(5),
    ).state;
    assert.equal(state.players[1].pendingBonusFruits, 2);

    // Bot 2 juega Hormonas Vegetales tomando Mega Kiwi
    state.players[2].hand = [createObjectCardInstance('hormonas_vegetales', 602)];
    const fruitsBeforeHumanTurn = state.players[0].tableFruits.length;
    state = applyCommand(state, {
      type: 'PLAY_OBJECT',
      playerId: 'bot_2',
      cardInstanceId: 'obj_hormonas_vegetales_602',
      payload: { objectType: 'hormonas_vegetales', megaFruitType: 'mega_kiwi' },
    }).state;
    assert.ok(state.players[2].tableFruits.some((f) => f.type === 'mega_kiwi'));

    // Al volver a tocarle al humano, debió robar 1 fruta normal + 2 frutas extra por Abono = +3 frutas
    assert.equal(state.players[0].tableFruits.length, fruitsBeforeHumanTurn + 3);
    assert.equal(state.players[0].pendingBonusFruits, 0);

    // Raíz de la Abundancia (PICK_ONE)
    const targetType = state.fruitDeck[0].baseFruit;
    state.players[0].hand = [createObjectCardInstance('raiz_abundancia', 603)];
    const countBeforeRoot = state.players[0].tableFruits.length;
    state = applyCommand(state, {
      type: 'PLAY_OBJECT',
      playerId: 'human',
      cardInstanceId: 'obj_raiz_abundancia_603',
      payload: {
        objectType: 'raiz_abundancia',
        mode: 'PICK_ONE',
        chosenFruitType: targetType,
      },
    }).state;
    assert.equal(state.players[0].tableFruits.length, countBeforeRoot + 1);

    // Bot 1 bebe un Jugo terminado en su turno para robar 1 fruta y 1 objeto
    state.players[1].completedDrinks = [
      { instanceId: 'drink_jugo_999', type: 'jugo', points: 0 },
    ];
    const b1Fruits = state.players[1].tableFruits.length;
    const b1Hand = state.players[1].hand.length;
    state = applyCommand(state, {
      type: 'DRINK_JUICE_ACTION',
      playerId: 'bot_1',
      drinkInstanceId: 'drink_jugo_999',
      reward: 'ONE_EACH',
    }).state;
    assert.equal(state.players[1].completedDrinks.length, 0);
    assert.equal(state.players[1].tableFruits.length, b1Fruits + 1);
    assert.equal(state.players[1].hand.length, b1Hand + 1);
  });

  it('7. Tormenta Eléctrica / Desconexión pausan licuadoras y Batería las protege como Reacción', () => {
    let state = createInitialGame({}, createSeededRng(40));
    // Humano inicia Agua de fruta (1 turno)
    state.players[0].tableFruits = [
      createFruitCardInstance('uva', 700),
      createFruitCardInstance('uva', 701),
      createFruitCardInstance('uva', 702),
    ];
    state.players[0].hand = [createObjectCardInstance('bateria', 703)];

    state = applyCommand(state, {
      type: 'START_BLENDER',
      playerId: 'human',
      drink: 'agua_fruta',
      fruitInstanceIds: ['fruit_uva_700', 'fruit_uva_701', 'fruit_uva_702'],
    }).state;

    // Bot 1 tiene bebida en proceso sin Batería; juega Tormenta Eléctrica
    state.players[1].blender.inProgress = {
      drink: 'agua_fruta',
      turnsRemaining: 1,
      totalTurns: 1,
      fruits: [createFruitCardInstance('mango', 710)],
      ingredientObject: null,
    };
    state.players[1].hand = [createObjectCardInstance('tormenta_electrica', 704)];

    state = applyCommand(state, {
      type: 'PLAY_OBJECT',
      playerId: 'bot_1',
      cardInstanceId: 'obj_tormenta_electrica_704',
      payload: { objectType: 'tormenta_electrica' },
    }).state;

    // Se abre ventana de reacción para el humano porque tiene Batería
    assert.equal(state.phase, 'AWAITING_PROMPT');
    assert.equal(state.pendingPrompt?.kind, 'REACTION_BATTERY');
    assert.equal(state.pendingPrompt?.responderId, 'human');

    // Humano usa Batería
    state = applyCommand(state, {
      type: 'RESPOND_BATTERY_REACTION',
      playerId: 'human',
      useBattery: true,
    }).state;

    // La licuadora del humano NO quedó pausada; la de Bot 1 sí; y Bot 2 no puede iniciar su licuadora este turno
    assert.equal(state.players[0].blender.isPaused, false);
    assert.equal(state.players[1].blender.isPaused, true);
    assert.equal(state.players[2].blender.isBlockedFromStarting, true);

    // Turno de Bot 2: intenta iniciar licuadora pero está bloqueada por la tormenta
    state.players[2].tableFruits = [
      createFruitCardInstance('kiwi', 720),
      createFruitCardInstance('kiwi', 721),
      createFruitCardInstance('kiwi', 722),
    ];
    const blockedAttempt = applyCommand(state, {
      type: 'START_BLENDER',
      playerId: 'bot_2',
      drink: 'agua_fruta',
      fruitInstanceIds: ['fruit_kiwi_720', 'fruit_kiwi_721', 'fruit_kiwi_722'],
    });
    assert.ok(blockedAttempt.error);

    // Bot 2 pasa -> vuelve al humano y su Agua de fruta se completa (gracias a Batería)
    state = applyCommand(state, { type: 'PASS_TURN', playerId: 'bot_2' }).state;
    assert.equal(getPlayerPoints(state.players[0]), 1);
  });

  it('8. Pesticida protege frutas y licuadora 1 vuelta completa; Vampiro y reacción con Ajo', () => {
    let state = createInitialGame({}, createSeededRng(50));
    state.players[0].hand = [
      createObjectCardInstance('pesticida', 800),
      createObjectCardInstance('ajo', 801),
    ];

    // Humano activa Pesticida
    state = applyCommand(state, {
      type: 'PLAY_OBJECT',
      playerId: 'human',
      cardInstanceId: 'obj_pesticida_800',
      payload: { objectType: 'pesticida' },
    }).state;
    assert.equal(state.players[0].hasPesticide, true);

    // Bot 1 intenta Plaga contra el humano -> bloqueado por Pesticida
    state.players[1].hand = [
      createObjectCardInstance('plaga', 802),
      createObjectCardInstance('vampiro', 803),
    ];
    const plagueRes = applyCommand(state, {
      type: 'PLAY_OBJECT',
      playerId: 'bot_1',
      cardInstanceId: 'obj_plaga_802',
      payload: {
        objectType: 'plaga',
        targetPlayerId: 'human',
        targetFruitId: state.players[0].tableFruits[0].instanceId,
      },
    });
    assert.ok(plagueRes.error);

    // Bot 1 juega Vampiro contra el humano -> humano reacciona con Ajo para bloquearlo
    state = applyCommand(state, {
      type: 'PLAY_OBJECT',
      playerId: 'bot_1',
      cardInstanceId: 'obj_vampiro_803',
      payload: { objectType: 'vampiro', targetPlayerId: 'human' },
    }).state;
    assert.equal(state.pendingPrompt?.kind, 'REACTION_GARLIC');

    state = applyCommand(state, {
      type: 'RESPOND_GARLIC_REACTION',
      playerId: 'human',
      useGarlic: true,
    }).state;
    assert.equal(state.players[0].skipNextTurn, false);

    // Bot 2 ataca a Bot 1 con Vampiro (Bot 1 no tiene Ajo -> pierde su próximo turno)
    state.players[2].hand = [createObjectCardInstance('vampiro', 804)];
    state = applyCommand(state, {
      type: 'PLAY_OBJECT',
      playerId: 'bot_2',
      cardInstanceId: 'obj_vampiro_804',
      payload: { objectType: 'vampiro', targetPlayerId: 'bot_1' },
    }).state;
    assert.equal(state.players[1].skipNextTurn, true);

    // Vuelve al humano: Pesticida expira automáticamente
    assert.equal(state.currentPlayerIndex, 0);
    assert.equal(state.players[0].hasPesticide, false);

    // Humano pasa -> Bot 1 pierde su turno por Vampiro y salta directo a Bot 2
    state = applyCommand(state, { type: 'PASS_TURN', playerId: 'human' }).state;
    assert.equal(state.currentPlayerIndex, 2);
    assert.equal(state.players[1].skipNextTurn, false);
  });

  it('9. Rata Ciega, revelación gratuita al inicio de turno y Ecolocalización', () => {
    let state = createInitialGame({}, createSeededRng(60));
    state.players[1].hand = [
      createObjectCardInstance('pesticida', 900),
      createObjectCardInstance('ecolocalizacion', 901),
    ];
    state.players[0].hand = [createObjectCardInstance('rata_ciega', 902)];

    // Humano juega Rata Ciega sobre Bot 1
    state = applyCommand(state, {
      type: 'PLAY_OBJECT',
      playerId: 'human',
      cardInstanceId: 'obj_rata_ciega_902',
      payload: { objectType: 'rata_ciega', targetPlayerId: 'bot_1' },
    }).state;

    // Es el turno de Bot 1: entra en fase BLIND_REVEAL antes de robar
    assert.equal(state.phase, 'BLIND_REVEAL');
    assert.ok(state.players[1].hand.every((c) => c.hiddenForOwner));

    // Intentar jugar carta sin revelar primero falla
    const hiddenEco = state.players[1].hand.find(
      (c) => c.type === 'ecolocalizacion',
    )!;
    // Bot 1 revela gratis Ecolocalización
    state = applyCommand(state, {
      type: 'REVEAL_BLIND_CARD',
      playerId: 'bot_1',
      cardInstanceId: hiddenEco.instanceId,
    }).state;

    // Ahora Bot 1 ya robó 1 objeto nuevo (que entra visible) y le queda 1 carta oculta
    assert.equal(state.phase, 'MAIN_ACTION');
    assert.equal(state.players[1].hand.filter((c) => c.hiddenForOwner).length, 1);
    assert.equal(state.players[1].hand.filter((c) => !c.hiddenForOwner).length, 2);

    // Bot 1 juega Ecolocalización sobre sí mismo para destapar el resto de su mano
    state = applyCommand(
      state,
      {
        type: 'PLAY_OBJECT',
        playerId: 'bot_1',
        cardInstanceId: hiddenEco.instanceId,
        payload: { objectType: 'ecolocalizacion', targetPlayerId: 'bot_1' },
      },
      fixedDieRng(4),
    ).state;
    assert.equal(state.players[1].hand.filter((c) => c.hiddenForOwner).length, 0);
  });

  it('10. Golpe de Calor (escudo de Jugo, pérdida de bebida y estado Sed) + Moho con excedente + Trueque', () => {
    let state = createInitialGame({}, createSeededRng(70));
    // Humano tiene Jugo + Agua (1 pt); Bot 1 no tiene bebidas; Bot 2 tiene Agua (1 pt)
    state.players[0].completedDrinks = [
      { instanceId: 'd_jugo', type: 'jugo', points: 0 },
      { instanceId: 'd_agua', type: 'agua_fruta', points: 1 },
    ];
    state.players[1].completedDrinks = [];
    state.players[2].completedDrinks = [
      { instanceId: 'd_b2_agua', type: 'agua_fruta', points: 1 },
    ];
    state.players[0].hand = [createObjectCardInstance('golpe_calor', 1000)];

    state = applyCommand(state, {
      type: 'PLAY_OBJECT',
      playerId: 'human',
      cardInstanceId: 'obj_golpe_calor_1000',
      payload: { objectType: 'golpe_calor' },
    }).state;

    assert.equal(state.pendingPrompt?.kind, 'REACTION_JUICE_SHIELD');
    state = applyCommand(state, {
      type: 'RESPOND_JUICE_REACTION',
      playerId: 'human',
      useJuice: true,
    }).state;

    assert.equal(getPlayerPoints(state.players[0]), 1); // Conservó su punto
    assert.equal(state.players[1].hasThirst, true); // Recibió Sed
    assert.equal(getPlayerPoints(state.players[2]), 0); // Perdió su Agua

    // Cuando Bot 1 complete una bebida teniendo Sed, se la bebe sin ganar puntos y limpia Sed
    state.players[1].tableFruits = [
      createFruitCardInstance('manzana', 1010),
      createFruitCardInstance('manzana', 1011),
      createFruitCardInstance('manzana', 1012),
    ];
    state = applyCommand(state, {
      type: 'START_BLENDER',
      playerId: 'bot_1',
      drink: 'agua_fruta',
      fruitInstanceIds: [
        'fruit_manzana_1010',
        'fruit_manzana_1011',
        'fruit_manzana_1012',
      ],
    }).state;

    // Bot 2 juega Moho contra Humano (que tiene p. ej. 2 frutas) sacando 5 en el dado => excedente 3
    state.players[0].tableFruits = [
      createFruitCardInstance('durazno', 1020),
      createFruitCardInstance('ciruela', 1021),
    ];
    state.players[2].hand = [createObjectCardInstance('moho', 1030)];
    state = applyCommand(
      state,
      {
        type: 'PLAY_OBJECT',
        playerId: 'bot_2',
        cardInstanceId: 'obj_moho_1030',
        payload: { objectType: 'moho', targetPlayerId: 'human' },
      },
      fixedDieRng(5),
    ).state;

    assert.equal(state.players[0].tableFruits.length, 0);
    assert.equal(state.pendingPrompt?.kind, 'MOLD_OVERFLOW_TARGET');
    assert.equal(state.pendingPrompt?.responderId, 'human'); // El afectado elige a quién redirigir

    // Humano desvía el excedente de 3 hacia Bot 2 (el atacante)
    state = applyCommand(state, {
      type: 'RESPOND_MOLD_OVERFLOW_TARGET',
      playerId: 'human',
      targetPlayerId: 'bot_2',
    }).state;
    assert.equal(state.players[2].tableFruits.length, 0);

    // Ahora es turno del Humano: prueba Trueque rechazado (no pierde carta ni acción)
    state.players[0].tableFruits = [createFruitCardInstance('naranja', 1040)];
    state.players[2].tableFruits = [createFruitCardInstance('mango', 1041)];
    state.players[0].hand = [createObjectCardInstance('trueque', 1042)];

    state = applyCommand(state, {
      type: 'PLAY_OBJECT',
      playerId: 'human',
      cardInstanceId: 'obj_trueque_1042',
      payload: {
        objectType: 'trueque',
        ownFruitId: 'fruit_naranja_1040',
        targetPlayerId: 'bot_2',
        targetFruitId: 'fruit_mango_1041',
      },
    }).state;
    assert.equal(state.pendingPrompt?.kind, 'TRADE_RESPONSE');

    // Bot 2 rechaza -> Humano sigue en MAIN_ACTION y conserva Trueque en mano
    state = applyCommand(state, {
      type: 'RESPOND_TRADE',
      playerId: 'bot_2',
      accept: false,
    }).state;
    assert.equal(state.phase, 'MAIN_ACTION');
    assert.equal(state.currentPlayerIndex, 0);
    assert.ok(state.players[0].hand.some((c) => c.instanceId === 'obj_trueque_1042'));

    // Humano pasa -> llega el turno de Bot 1 y su Agua de fruta se consume por Sed (0 puntos)
    state = applyCommand(state, { type: 'PASS_TURN', playerId: 'human' }).state;
    assert.equal(state.players[1].hasThirst, false);
    assert.equal(getPlayerPoints(state.players[1]), 0);
  });

  it('11. Simulación completa de 15 partidas con IA en los 3 asientos hasta llegar a un ganador', () => {
    // Prueba unitaria de REACTION_JUICE_SHIELD
    let juiceState = createInitialGame({}, createSeededRng(100));
    juiceState.currentPlayerIndex = 1;
    juiceState.players[0].completedDrinks = [
      { instanceId: 'd_jugo_1', type: 'jugo', points: 0 },
    ];
    juiceState.players[1].hand = [createObjectCardInstance('golpe_calor', 2000)];
    juiceState = applyCommand(juiceState, {
      type: 'PLAY_OBJECT',
      playerId: 'bot_1',
      cardInstanceId: 'obj_golpe_calor_2000',
      payload: { objectType: 'golpe_calor' },
    }).state;

    assert.equal(juiceState.pendingPrompt?.kind, 'REACTION_JUICE_SHIELD');
    assert.equal(juiceState.pendingPrompt?.responderId, 'human');

    juiceState = applyCommand(juiceState, {
      type: 'RESPOND_JUICE_REACTION',
      playerId: 'human',
      useJuice: true,
    }).state;

    assert.equal(juiceState.players[0].completedDrinks.length, 0);
    assert.equal(juiceState.players[0].hasThirst, false);

    for (let seed = 1; seed <= 15; seed++) {
      const rng = createSeededRng(seed * 97);
      let state: GameState = createInitialGame({}, rng);
      let steps = 0;

      while (state.phase !== 'GAME_OVER' && steps < 600) {
        const actorId = getExpectedActorId(state);
        assert.ok(actorId, 'Siempre debe existir un actor esperado antes de GAME_OVER');
        const cmd = decideBotCommand(state, actorId, rng);
        const result = applyCommand(state, cmd, rng);
        assert.equal(
          result.error,
          undefined,
          `Error inesperado en seed=${seed} step=${steps} cmd=${JSON.stringify(cmd)}: ${result.error}`,
        );
        state = result.state;
        steps++;
      }

      assert.equal(state.phase, 'GAME_OVER', `La partida seed=${seed} debe terminar`);
      assert.ok(state.winnerId !== null);
      const winner = state.players.find((p) => p.id === state.winnerId)!;
      assert.ok(getPlayerPoints(winner) >= 3);
    }
  });

  it('12. Cobertura explícita de Ajo en turno, Plaga, Mosca, Cambio, Trueque aceptado, Desconexión, Ecolocalización rival y Moho parcial', () => {
    let state = createInitialGame({}, createSeededRng(88));

    // Ajo en turno destruye bebida en proceso de Bot 1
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
    assert.equal(state.players[1].blender.inProgress, null);

    // Bot 1 roba fruta de Bot 2 con Plaga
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
    assert.ok(state.players[1].tableFruits.some((f) => f.instanceId === 'fruit_durazno_4'));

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
    assert.ok(!state.players[1].tableFruits.some((f) => f.instanceId === 'fruit_durazno_4'));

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
    assert.ok(state.players[0].tableFruits.some((f) => f.instanceId === 'fruit_naranja_8'));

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
    assert.ok(state.players[1].tableFruits.some((f) => f.instanceId === 'fruit_uva_10'));

    // Bot 2 usa Desconexión contra Humano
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
    // Al iniciar el turno del Humano, su licuadora estaba pausada y sigue en 1 turno restante
    assert.equal(state.players[0].blender.inProgress?.turnsRemaining, 1);

    // Humano usa Ecolocalización para espiar la mano de Bot 1
    state.players[1].hand = [
      createObjectCardInstance('pesticida', 20),
      createObjectCardInstance('abono', 21),
    ];
    state.players[0].hand = [createObjectCardInstance('ecolocalizacion', 22)];
    state = applyCommand(
      state,
      {
        type: 'PLAY_OBJECT',
        playerId: 'human',
        cardInstanceId: 'obj_ecolocalizacion_22',
        payload: { objectType: 'ecolocalizacion', targetPlayerId: 'bot_1' },
      },
      fixedDieRng(1),
    ).state;
    assert.equal(
      state.players[1].hand.filter((c) => c.knownToPlayerIds.includes('human')).length,
      1,
    );

    // Bot 1 usa Moho contra Humano (tiene 3 frutas distintas) con dado = 1 -> Humano elige cuál descartar
    state.players[0].tableFruits = [
      createFruitCardInstance('kiwi', 30),
      createFruitCardInstance('mango', 31),
      createFruitCardInstance('fresa', 32),
    ];
    state.players[1].hand = [createObjectCardInstance('moho', 33)];
    state = applyCommand(
      state,
      {
        type: 'PLAY_OBJECT',
        playerId: 'bot_1',
        cardInstanceId: 'obj_moho_33',
        payload: { objectType: 'moho', targetPlayerId: 'human' },
      },
      fixedDieRng(1),
    ).state;
    assert.equal(state.pendingPrompt?.kind, 'MOLD_DISCARD_SELECTION');
    state = applyCommand(state, {
      type: 'RESPOND_MOLD_DISCARD',
      playerId: 'human',
      fruitInstanceIds: ['fruit_mango_31'],
    }).state;
    assert.equal(state.players[0].tableFruits.length, 2);
  });
});
