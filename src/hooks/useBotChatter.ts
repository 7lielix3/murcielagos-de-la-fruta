import { useCallback, useEffect, useRef, useState } from 'react';
import { isPlayerDangerClose } from '../components/GameImpactOverlay.tsx';
import type { GameState } from '../engine/types.ts';
import {
  PLAYER_REACTIONS,
  type PlayerReactionId,
  pickBotEmojiReply,
  pickBotLine,
} from '../utils/botChatter.ts';
import { playCardSlide } from '../utils/soundFX.ts';

export interface BotSpeechBubbleData {
  id: number;
  text: string;
}

export interface HumanReactionBubbleData {
  id: number;
  emoji: string;
  label: string;
}

const BUBBLE_DURATION_MS = 2500;

export function useBotChatter(state: GameState | null) {
  const [botBubbles, setBotBubbles] = useState<Record<string, BotSpeechBubbleData>>({});
  const [humanReaction, setHumanReaction] = useState<HumanReactionBubbleData | null>(null);

  const idCounterRef = useRef(1);
  const timersRef = useRef<Map<string, number>>(new Map());
  const lastLogIdRef = useRef<string | null>(null);
  const prevDangerIdsRef = useRef<Set<string>>(new Set());

  const showBotBubble = useCallback((botId: string, text: string) => {
    const id = idCounterRef.current++;
    setBotBubbles((prev) => ({ ...prev, [botId]: { id, text } }));

    const prevTimer = timersRef.current.get(botId);
    if (prevTimer) window.clearTimeout(prevTimer);

    const timer = window.setTimeout(() => {
      setBotBubbles((prev) => {
        if (prev[botId]?.id !== id) return prev;
        const next = { ...prev };
        delete next[botId];
        return next;
      });
      timersRef.current.delete(botId);
    }, BUBBLE_DURATION_MS);

    timersRef.current.set(botId, timer);
  }, []);

  // Limpiar todo si se sale al menú
  useEffect(() => {
    if (!state) {
      setBotBubbles({});
      setHumanReaction(null);
      lastLogIdRef.current = null;
      prevDangerIdsRef.current = new Set();
    }
  }, [state]);

  // 1. Detectar alerta "¡A 1 turno de ganar!" -> un bot que no sea el líder reacciona
  useEffect(() => {
    if (!state || state.winnerId) return;
    const currentDanger = new Set<string>();
    let newlyDangerousId: string | null = null;

    for (const p of state.players) {
      if (isPlayerDangerClose(p)) {
        currentDanger.add(p.id);
        if (!prevDangerIdsRef.current.has(p.id)) {
          newlyDangerousId = p.id;
        }
      }
    }
    prevDangerIdsRef.current = currentDanger;

    if (newlyDangerousId) {
      const otherBots = state.players.filter((p) => p.isBot && p.id !== newlyDangerousId);
      const speaker = otherBots[Math.floor(Math.random() * otherBots.length)];
      if (speaker) {
        showBotBubble(speaker.id, pickBotLine(speaker.id, 'danger_alert'));
      }
    }
  }, [state, showBotBubble]);

  // 2. Detectar eventos clave en el log para globos de diálogo de los bots
  useEffect(() => {
    if (!state || state.log.length === 0) return;

    const lastId = lastLogIdRef.current;
    const lastIdx = lastId ? state.log.findIndex((e) => e.id === lastId) : state.log.length - 1;
    const newEntries = lastIdx >= 0 ? state.log.slice(lastIdx + 1) : [];
    lastLogIdRef.current = state.log[state.log.length - 1].id;

    if (newEntries.length === 0) return;

    const bots = state.players.filter((p) => p.isBot);

    for (const entry of newEntries) {
      const msg = entry.message.toLowerCase();
      const actorBot = bots.find((b) => b.id === entry.actorId);
      const targetBot = bots.find(
        (b) => b.id !== entry.actorId && entry.message.includes(b.name),
      );

      // Al desconectarles la licuadora o echarles Ajo
      if (
        (msg.includes('desconexión') ||
          msg.includes('desconexion') ||
          (msg.includes('ajo') && !msg.includes('vampiro'))) &&
        targetBot
      ) {
        showBotBubble(targetBot.id, pickBotLine(targetBot.id, 'sabotaged_blender'));
        continue;
      }

      if (msg.includes('tormenta eléctrica') || msg.includes('tormenta electrica')) {
        const affectedBot = bots.find((b) => b.id !== entry.actorId && !b.hasPesticide);
        if (affectedBot) {
          showBotBubble(affectedBot.id, pickBotLine(affectedBot.id, 'sabotaged_blender'));
        }
        continue;
      }

      // Al lanzar Rata Ciega, Vampiro o Moho
      if (actorBot && msg.includes('rata ciega')) {
        showBotBubble(actorBot.id, pickBotLine(actorBot.id, 'cast_blind'));
        continue;
      }
      if (actorBot && msg.includes('vampiro')) {
        showBotBubble(actorBot.id, pickBotLine(actorBot.id, 'cast_vampire'));
        continue;
      }
      if (actorBot && msg.includes('moho')) {
        showBotBubble(actorBot.id, pickBotLine(actorBot.id, 'cast_mold'));
        continue;
      }

      // Al aceptar o rechazar un Trueque
      if (msg.includes('trueque') || msg.includes('intercambio')) {
        if (msg.includes('acepta') && actorBot) {
          showBotBubble(actorBot.id, pickBotLine(actorBot.id, 'trade_accept'));
        } else if (msg.includes('rechaza') && actorBot) {
          showBotBubble(actorBot.id, pickBotLine(actorBot.id, 'trade_reject'));
        }
      }
    }
  }, [state, showBotBubble]);

  // 3. Reacción rápida del jugador + respuesta ocasional de un bot
  const triggerPlayerReaction = useCallback(
    (reactionId: PlayerReactionId) => {
      const meta = PLAYER_REACTIONS.find((r) => r.id === reactionId);
      if (!meta) return;

      playCardSlide();
      const id = idCounterRef.current++;
      setHumanReaction({ id, emoji: meta.emoji, label: meta.label });

      const prevHumanTimer = timersRef.current.get('human_reaction');
      if (prevHumanTimer) window.clearTimeout(prevHumanTimer);
      timersRef.current.set(
        'human_reaction',
        window.setTimeout(() => {
          setHumanReaction((curr) => (curr?.id === id ? null : curr));
        }, 2200),
      );

      // Ocasionalmente (~70%) un bot responde con un comentario corto o emoji
      if (state && Math.random() < 0.72) {
        const bots = state.players.filter((p) => p.isBot);
        const responder = bots[Math.floor(Math.random() * bots.length)];
        if (responder) {
          window.setTimeout(() => {
            showBotBubble(responder.id, pickBotEmojiReply(responder.id, reactionId));
          }, 650);
        }
      }
    },
    [state, showBotBubble],
  );

  return {
    botBubbles,
    humanReaction,
    triggerPlayerReaction,
  };
}
