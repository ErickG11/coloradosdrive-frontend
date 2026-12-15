"use client";

import { useEffect, useRef } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";

import { createClient } from "@/lib/supabase/client";

type RealtimeEventHandlers = Record<string, (payload: unknown) => void>;
type Listener = (event: string, payload: unknown) => void;
type BrowserClient = ReturnType<typeof createClient>;
type Topic = { add(listener: Listener): () => void };

const RETRY_DELAYS = [1_000, 2_000, 4_000, 8_000];
const clients = new WeakMap<BrowserClient, Map<string, Topic>>();

function warn(status: string) {
  if (process.env.NODE_ENV === "development") {
    console.warn(`[Realtime] Canal privado no disponible (${status}).`);
  }
}

function createTopic(client: BrowserClient, name: string, onIdle: () => void): Topic {
  const listeners = new Set<Listener>();
  let channel: RealtimeChannel | null = null;
  let opening = false;
  let closing = false;
  let stopped = false;
  let attempts = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function settle() {
    if (opening || closing || channel || timer !== undefined) return;
    if (!listeners.size) onIdle();
    else if (!stopped) void open();
  }

  function close() {
    const previous = channel;
    if (!previous) return;
    // Ignorar callbacks tardíos del canal anterior, incluido CLOSED al retirarlo.
    channel = null;
    closing = true;
    void (async () => {
      try {
        const result = await client.removeChannel(previous);
        if (result === "error") {
          stopped = true;
          warn("REMOVE_ERROR");
        }
      } catch {
        stopped = true;
        warn("REMOVE_ERROR");
      } finally {
        closing = false;
        settle();
      }
    })();
  }

  function retry(status: string) {
    warn(status);
    const delay = RETRY_DELAYS[attempts];
    if (delay === undefined) {
      stopped = true;
    } else if (listeners.size && timer === undefined) {
      attempts += 1;
      timer = setTimeout(() => {
        timer = undefined;
        settle();
      }, delay);
    }
    // Supabase también intenta reingresar al fallar. Retirar el canal cancela
    // ese temporizador y deja un solo backoff acotado por topic.
    close();
  }

  async function open() {
    opening = true;
    try {
      const {
        data: { session },
        error,
      } = await client.auth.getSession();
      if (!listeners.size) return;
      if (error) {
        retry("SESSION_ERROR");
        return;
      }
      if (!session) {
        stopped = true;
        warn("NO_SESSION");
        return;
      }
      // El cliente integrado obtiene el JWT vigente con setAuth() y su propio
      // listener de Auth llama a setAuth(token) en TOKEN_REFRESHED.
      await client.realtime.setAuth();
      if (!listeners.size) return;

      const current = client.channel(name, { config: { private: true } });
      channel = current;
      current.on(
        "broadcast",
        { event: "*" },
        ({ event, payload }: { event: string; payload: unknown }) => {
          if (channel !== current) return;
          for (const listener of listeners) listener(event, payload);
        },
      );
      current.subscribe((status) => {
        if (channel !== current) return;
        if (status === "SUBSCRIBED") attempts = 0;
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED")
          retry(status);
      });
    } catch {
      if (listeners.size) retry("CONNECTION_ERROR");
    } finally {
      opening = false;
      settle();
    }
  }

  return {
    add(listener) {
      listeners.add(listener);
      settle();
      return () => {
        listeners.delete(listener);
        if (listeners.size) return;
        if (timer !== undefined) clearTimeout(timer);
        timer = undefined;
        close();
        settle();
      };
    },
  };
}

// El cliente del navegador reutiliza canales con el mismo nombre. Compartir la
// suscripción permite que cada pantalla se desmonte sin desconectar a las demás.
export function useRealtimeChannel(channelName: string | null, handlers: RealtimeEventHandlers) {
  const handlersRef = useRef(handlers);
  useEffect(() => {
    handlersRef.current = handlers;
  });

  useEffect(() => {
    if (!channelName) return;
    const client = createClient();
    let topics = clients.get(client);
    if (!topics) {
      topics = new Map();
      clients.set(client, topics);
    }
    const channels = topics;
    let topic = channels.get(channelName);
    if (!topic) {
      topic = createTopic(client, channelName, () => channels.delete(channelName));
      channels.set(channelName, topic);
    }
    return topic.add((event, payload) => {
      const current = handlersRef.current;
      if (Object.hasOwn(current, event)) current[event](payload);
    });
  }, [channelName]);
}
