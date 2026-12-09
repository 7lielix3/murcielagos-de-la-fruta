import React, { useState } from 'react';
import { FRUIT_NAMES } from '../../engine/constants.ts';
import type { GameCommand, GameState, PlayObjectPayload, PlayerState } from '../../engine/types.ts';
import { CardArtwork } from '../CardArtwork.tsx';

interface TradeModalProps {
  state: GameState;
  human: PlayerState;
  cardInstanceId: string;
  onClose: () => void;
  onDispatch: (command: GameCommand) => boolean;
  onPlayObject: (cardInstanceId: string, payload: PlayObjectPayload) => void;
}

export const TradeModal: React.FC<TradeModalProps> = ({
  state,
  human,
  cardInstanceId,
  onClose,
  onPlayObject,
}) => {
  const rivals = state.players.filter((p) => p.id !== human.id);
  const vulnerableRivals = rivals.filter((r) => !r.hasPesticide && r.tableFruits.length > 0);

  const [selectedOwnFruitId, setSelectedOwnFruitId] = useState<string>(
    human.tableFruits[0]?.instanceId ?? '',
  );
  const [selectedRivalId, setSelectedRivalId] = useState<string>(
    vulnerableRivals[0]?.id ?? rivals[0]?.id ?? '',
  );
  const activeRival =
    rivals.find((r) => r.id === selectedRivalId) ?? vulnerableRivals[0];
  const [selectedRivalFruitId, setSelectedRivalFruitId] = useState<string>(
    activeRival?.tableFruits[0]?.instanceId ?? '',
  );

  if (human.tableFruits.length === 0 || vulnerableRivals.length === 0) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
        <div className="w-full max-w-sm rounded-2xl border border-amber-400/60 bg-[#1b120b] p-5 shadow-2xl text-center">
          <h3 className="font-display text-lg font-bold text-amber-300">
            🤝 Trueque no disponible
          </h3>
          <p className="mt-2 text-xs text-stone-300">
            Se requiere al menos 1 fruta en tu mesa y 1 fruta en la mesa de un rival sin Pesticida para proponer un Trueque.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] mt-4 w-full rounded-xl bg-amber-500 py-3 text-xs font-bold text-stone-950 hover:bg-amber-400"
          >
            Entendido
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-amber-400/60 bg-[#1b120b] p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-stone-800 pb-3">
          <h3 className="font-display text-lg font-bold text-amber-300">
            🤝 Proponer Trueque de Fruta
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[#2b1d12] px-3 py-1.5 text-xs font-semibold text-stone-300 hover:bg-[#3d2818]"
          >
            Cancelar
          </button>
        </div>

        <p className="mt-3 text-xs text-stone-300">
          Si el rival rechaza el trueque, <strong>conservas</strong> tu carta de Trueque y tu acción del turno.
        </p>

        <div className="mt-4 space-y-4">
          <div>
            <p className="mb-2 text-xs font-bold text-emerald-300 uppercase tracking-wide">
              1. Elige tu fruta ofrecida:
            </p>
            <div className="flex flex-wrap gap-2.5">
              {human.tableFruits.map((f) => (
                <button
                  key={f.instanceId}
                  type="button"
                  onClick={() => setSelectedOwnFruitId(f.instanceId)}
                  className={`min-h-[48px] flex w-18 flex-col items-center justify-center rounded-xl border p-1.5 transition ${
                    selectedOwnFruitId === f.instanceId
                      ? 'border-amber-400 bg-amber-500/20 ring-2 ring-amber-400/50'
                      : 'border-stone-700 bg-[#2b1d12]'
                  }`}
                >
                  <CardArtwork assetId={f.type} className="h-14 w-10" compact />
                  <span className="mt-1 truncate text-[10px] text-stone-200">
                    {FRUIT_NAMES[f.type]}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-bold text-amber-300 uppercase tracking-wide">
              2. Elige rival y fruta deseada:
            </p>
            <div className="mb-2.5 flex flex-wrap gap-2">
              {vulnerableRivals.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    setSelectedRivalId(r.id);
                    setSelectedRivalFruitId(r.tableFruits[0]?.instanceId ?? '');
                  }}
                  className={`min-h-[44px] rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                    selectedRivalId === r.id
                      ? 'bg-amber-500 text-stone-950'
                      : 'border border-stone-700 bg-[#2b1d12] text-stone-300 hover:bg-[#3d2818]'
                  }`}
                >
                  {r.name}
                </button>
              ))}
            </div>
            {activeRival && (
              <div className="flex flex-wrap gap-2.5">
                {activeRival.tableFruits.map((rf) => (
                  <button
                    key={rf.instanceId}
                    type="button"
                    onClick={() => setSelectedRivalFruitId(rf.instanceId)}
                    className={`min-h-[48px] flex w-18 flex-col items-center justify-center rounded-xl border p-1.5 transition ${
                      selectedRivalFruitId === rf.instanceId
                        ? 'border-amber-400 bg-amber-500/20 ring-2 ring-amber-400/50'
                        : 'border-stone-700 bg-[#2b1d12]'
                    }`}
                  >
                    <CardArtwork assetId={rf.type} className="h-14 w-10" compact />
                    <span className="mt-1 truncate text-[10px] text-stone-200">
                      {FRUIT_NAMES[rf.type]}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          disabled={!selectedOwnFruitId || !selectedRivalId || !selectedRivalFruitId}
          onClick={() => {
            onPlayObject(cardInstanceId, {
              objectType: 'trueque',
              ownFruitId: selectedOwnFruitId,
              targetPlayerId: selectedRivalId,
              targetFruitId: selectedRivalFruitId,
            });
            onClose();
          }}
          className="min-h-[48px] mt-6 w-full rounded-xl bg-amber-500 py-3.5 text-xs font-bold text-stone-950 hover:bg-amber-400 disabled:opacity-40"
        >
          Enviar Propuesta de Trueque
        </button>
      </div>
    </div>
  );
};
