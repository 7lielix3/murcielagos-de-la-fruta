export type RngFn = () => number;

export type NormalFruitType =
  | 'ciruela'
  | 'durazno'
  | 'manzana'
  | 'kiwi'
  | 'uva'
  | 'mango'
  | 'fresa'
  | 'naranja';

export type MegaFruitType = `mega_${NormalFruitType}`;
export type FruitCardType = NormalFruitType | MegaFruitType;

export type DrinkType = 'agua_fruta' | 'batido_fruta' | 'pulpa_fruta' | 'jugo';

export type ObjectCategory = 'recoleccion' | 'defensa' | 'sabotaje';

export type ObjectCardType =
  // Objetos de Recolección (6)
  | 'azucar'
  | 'leche'
  | 'abono'
  | 'fertilizante'
  | 'hormonas_vegetales'
  | 'raiz_abundancia'
  // Objetos de Defensa (4)
  | 'bateria'
  | 'pesticida'
  | 'ajo'
  | 'ecolocalizacion'
  // Objetos de Sabotaje / Clima / Intercambio (10)
  | 'rata_ciega'
  | 'tormenta_electrica'
  | 'desconexion'
  | 'golpe_calor'
  | 'plaga'
  | 'mosca_fruta'
  | 'moho'
  | 'vampiro'
  | 'cambio'
  | 'trueque';

export type ExtraUiAssetId = 'licuadora' | 'dorso_fruta' | 'dorso_objeto' | 'portada';

export type CardAssetId =
  | FruitCardType
  | DrinkType
  | ObjectCardType
  | ExtraUiAssetId;

export interface TableFruitCard {
  instanceId: string;
  type: FruitCardType;
  baseFruit: NormalFruitType;
  isMega: boolean;
}

export interface HandObjectCard {
  instanceId: string;
  type: ObjectCardType;
  hiddenForOwner: boolean;
  knownToPlayerIds: string[];
}

export interface CompletedDrinkCard {
  instanceId: string;
  type: DrinkType;
  points: number;
}

export interface BlenderJob {
  drink: DrinkType;
  turnsRemaining: number;
  totalTurns: number;
  fruits: TableFruitCard[];
  ingredientObject: HandObjectCard | null;
}

export interface PlayerBlenderState {
  inProgress: BlenderJob | null;
  isPaused: boolean;
  isBlockedFromStarting: boolean;
}

export type BotProfile = 'tactical' | 'aggressive';

export interface PlayerState {
  id: string;
  name: string;
  isBot: boolean;
  botProfile?: BotProfile;
  hasPermanentBlender: boolean;
  tableFruits: TableFruitCard[];
  blender: PlayerBlenderState;
  completedDrinks: CompletedDrinkCard[];
  hand: HandObjectCard[];
  hasPesticide: boolean;
  hasThirst: boolean;
  skipNextTurn: boolean;
  pendingBonusFruits: number;
}

export type TurnPhase =
  | 'BLIND_REVEAL'
  | 'MAIN_ACTION'
  | 'AWAITING_PROMPT'
  | 'GAME_OVER';

export type PendingPrompt =
  | {
      kind: 'BLIND_FREE_REVEAL';
      responderId: string;
    }
  | {
      kind: 'REACTION_BATTERY';
      responderId: string;
      remainingResponderIds: string[];
      affectedPlayerIds: string[];
      blockedByBatteryIds: string[];
      sourceCard: 'tormenta_electrica' | 'desconexion';
      actorId: string;
    }
  | {
      kind: 'REACTION_GARLIC';
      responderId: string;
      actorId: string;
    }
  | {
      kind: 'HEATWAVE_DECISION';
      responderId: string;
      remainingPlayerIds: string[];
      actorId: string;
    }
  | {
      kind: 'MOLD_DISCARD_SELECTION';
      responderId: string;
      count: number;
      actorId: string;
    }
  | {
      kind: 'MOLD_OVERFLOW_TARGET';
      responderId: string;
      overflowCount: number;
      eligibleTargetIds: string[];
      actorId: string;
    }
  | {
      kind: 'TRADE_RESPONSE';
      responderId: string;
      proposerId: string;
      cardInstanceId: string;
      proposerFruitId: string;
      responderFruitId: string;
    }
  | {
      kind: 'REACTION_JUICE_SHIELD';
      responderId: string;
      remainingPlayerIds: string[];
      actorId: string;
    };

export type GameLogCategory =
  | 'system'
  | 'turn'
  | 'draw'
  | 'blender'
  | 'object'
  | 'reaction'
  | 'sabotage'
  | 'dice'
  | 'victory';

export interface GameLogEntry {
  id: string;
  turn: number;
  round: number;
  category: GameLogCategory;
  message: string;
  actorId?: string;
  diceRoll?: number;
}

export type JuiceDrawReward = 'TWO_FRUITS' | 'TWO_OBJECTS' | 'ONE_EACH';

export type WeatherState = 'sunny' | 'storm' | 'heatwave';

export interface GameState {
  players: PlayerState[];
  currentPlayerIndex: number;
  turnNumber: number;
  roundNumber: number;
  phase: TurnPhase;
  pendingPrompt: PendingPrompt | null;
  weather: WeatherState;
  weatherTurnsRemaining: number;
  fruitDeck: TableFruitCard[];
  fruitDiscard: TableFruitCard[];
  objectDeck: HandObjectCard[];
  objectDiscard: HandObjectCard[];
  megaFruitReserve: TableFruitCard[];
  winnerId: string | null;
  lastDiceRoll: { playerId: string; value: number; reason: string } | null;
  turnRejectedTrades: string[];
  log: GameLogEntry[];
  nextIdCounter: number;
}

export type PlayObjectPayload =
  | {
      objectType: 'abono';
      discardFruitId: string;
    }
  | {
      objectType: 'fertilizante';
    }
  | {
      objectType: 'hormonas_vegetales';
      megaFruitType: MegaFruitType;
    }
  | {
      objectType: 'raiz_abundancia';
      mode: 'PICK_ONE';
      chosenFruitType: NormalFruitType;
    }
  | {
      objectType: 'raiz_abundancia';
      mode: 'DRAW_TWO';
    }
  | {
      objectType: 'pesticida';
    }
  | {
      objectType: 'ajo';
      targetPlayerId: string;
    }
  | {
      objectType: 'ecolocalizacion';
      targetPlayerId: string; // Puede ser el propio jugador (si está ciego) o un rival
    }
  | {
      objectType: 'rata_ciega';
      targetPlayerId: string;
    }
  | {
      objectType: 'tormenta_electrica';
    }
  | {
      objectType: 'desconexion';
      targetPlayerId: string;
    }
  | {
      objectType: 'golpe_calor';
    }
  | {
      objectType: 'plaga';
      targetPlayerId: string;
      targetFruitId: string;
    }
  | {
      objectType: 'mosca_fruta';
      targetPlayerId: string;
      targetFruitId: string;
    }
  | {
      objectType: 'moho';
      targetPlayerId: string;
    }
  | {
      objectType: 'vampiro';
      targetPlayerId: string;
    }
  | {
      objectType: 'cambio';
      ownFruitId: string;
      targetPlayerId: string;
      targetFruitId: string;
    }
  | {
      objectType: 'trueque';
      ownFruitId: string;
      targetPlayerId: string;
      targetFruitId: string;
    };

export type GameCommand =
  | {
      type: 'REVEAL_BLIND_CARD';
      playerId: string;
      cardInstanceId: string;
    }
  | {
      type: 'SKIP_BLIND_REVEAL';
      playerId: string;
    }
  | {
      type: 'START_BLENDER';
      playerId: string;
      drink: DrinkType;
      fruitInstanceIds: string[];
      ingredientCardId?: string;
    }
  | {
      type: 'PLAY_OBJECT';
      playerId: string;
      cardInstanceId: string;
      payload: PlayObjectPayload;
    }
  | {
      type: 'DRINK_JUICE_ACTION';
      playerId: string;
      drinkInstanceId: string;
      reward: JuiceDrawReward;
    }
  | {
      type: 'PASS_TURN';
      playerId: string;
    }
  | {
      type: 'RESPOND_BATTERY_REACTION';
      playerId: string;
      useBattery: boolean;
    }
  | {
      type: 'RESPOND_GARLIC_REACTION';
      playerId: string;
      useGarlic: boolean;
    }
  | {
      type: 'RESPOND_HEATWAVE_DRINK';
      playerId: string;
      drinkInstanceId: string;
    }
  | {
      type: 'RESPOND_MOLD_DISCARD';
      playerId: string;
      fruitInstanceIds: string[];
    }
  | {
      type: 'RESPOND_MOLD_OVERFLOW_TARGET';
      playerId: string;
      targetPlayerId: string;
    }
  | {
      type: 'RESPOND_TRADE';
      playerId: string;
      accept: boolean;
    }
  | {
      type: 'RESPOND_JUICE_REACTION';
      playerId: string;
      useJuice: boolean;
    };

export interface EngineResult {
  state: GameState;
  error?: string;
}
