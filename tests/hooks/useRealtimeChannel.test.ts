import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useRealtimeChannel } from "@/hooks/useRealtimeChannel";
import { createClient } from "@/lib/supabase/client";

vi.mock("@/lib/supabase/client", () => ({ createClient: vi.fn() }));

type StatusCallback = (status: string) => void;
type Broadcast = { event: string; payload: unknown };

function setup(session: { access_token: string } | null = { access_token: "fixture" }) {
  const instances: ReturnType<typeof makeChannel>[] = [];
  function makeChannel() {
    let status: StatusCallback = () => undefined;
    let broadcast: (value: Broadcast) => void = () => undefined;
    return {
      on: vi.fn((_type, _event, callback: typeof broadcast) => {
        broadcast = callback;
      }),
      subscribe: vi.fn((callback: StatusCallback) => {
        status = callback;
      }),
      status: (value: string) => status(value),
      emit: (event: string, payload: unknown) => broadcast({ event, payload }),
    };
  }
  const channel = vi.fn(() => {
    const instance = makeChannel();
    instances.push(instance);
    return instance;
  });
  const getSession = vi.fn().mockResolvedValue({ data: { session }, error: null });
  const setAuth = vi.fn().mockResolvedValue(undefined);
  const removeChannel = vi.fn(async (instance: ReturnType<typeof makeChannel>) => {
    instance.status("CLOSED");
    return "ok";
  });
  vi.mocked(createClient).mockReturnValue({
    channel,
    removeChannel,
    auth: { getSession },
    realtime: { setAuth },
  } as unknown as ReturnType<typeof createClient>);
  return { channel, instances, getSession, setAuth, removeChannel };
}

const topic = "user-fixture-notifications";
const empty = () => ({ "notifications-updated": vi.fn() });
async function advance(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

describe("useRealtimeChannel", () => {
  beforeEach(() => vi.resetAllMocks());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("no inicia una conexión sin topic", () => {
    renderHook(() => useRealtimeChannel(null, empty()));
    expect(createClient).not.toHaveBeenCalled();
  });

  it("espera aplicar el JWT vigente antes de suscribir el canal privado", async () => {
    const h = setup();
    let applied!: () => void;
    h.setAuth.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          applied = resolve;
        }),
    );
    renderHook(() => useRealtimeChannel(topic, empty()));
    await waitFor(() => expect(h.setAuth).toHaveBeenCalledWith());
    expect(h.channel).not.toHaveBeenCalled();
    applied();
    await waitFor(() => expect(h.instances[0].subscribe).toHaveBeenCalledOnce());
    expect(h.channel).toHaveBeenCalledWith(topic, { config: { private: true } });
  });

  it("comparte topic, usa los handlers más recientes y solo cierra al salir el último consumidor", async () => {
    const h = setup();
    const first = vi.fn();
    const next = vi.fn();
    const other = vi.fn();
    const a = renderHook(({ handler }) => useRealtimeChannel(topic, { updated: handler }), {
      initialProps: { handler: first },
    });
    const b = renderHook(() => useRealtimeChannel(topic, { updated: other }));
    await waitFor(() => expect(h.channel).toHaveBeenCalledOnce());
    a.rerender({ handler: next });
    h.instances[0].emit("unexpected", "IGNORADO");
    h.instances[0].emit("updated", "uno");
    expect(first).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledExactlyOnceWith("uno");
    expect(other).toHaveBeenCalledExactlyOnceWith("uno");
    a.unmount();
    expect(h.removeChannel).not.toHaveBeenCalled();
    h.instances[0].emit("updated", "dos");
    expect(next).toHaveBeenCalledOnce();
    expect(other).toHaveBeenLastCalledWith("dos");
    b.unmount();
    expect(h.removeChannel).toHaveBeenCalledExactlyOnceWith(h.instances[0]);
  });

  it("cierra el canal anterior al cambiar de topic", async () => {
    const h = setup();
    const hook = renderHook(({ name }) => useRealtimeChannel(name, empty()), {
      initialProps: { name: topic },
    });
    await waitFor(() => expect(h.channel).toHaveBeenCalledOnce());
    hook.rerender({ name: "user-other-notifications" });
    await waitFor(() => expect(h.channel).toHaveBeenCalledTimes(2));
    expect(h.removeChannel).toHaveBeenCalledExactlyOnceWith(h.instances[0]);
  });

  it("distingue errores, timeout y cierre con 4 reintentos sin bucle y sin console.error", async () => {
    vi.useFakeTimers();
    vi.stubEnv("NODE_ENV", "development");
    const warning = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const h = setup();
    renderHook(() => useRealtimeChannel(topic, empty()));
    await advance(0);
    const statuses = ["CHANNEL_ERROR", "TIMED_OUT", "CLOSED", "CHANNEL_ERROR"];
    for (const [i, delay] of [1000, 2000, 4000, 8000].entries()) {
      h.instances[i].status(statuses[i]);
      h.instances[i].status("CHANNEL_ERROR");
      await advance(delay - 1);
      expect(h.channel).toHaveBeenCalledTimes(i + 1);
      await advance(1);
      expect(h.channel).toHaveBeenCalledTimes(i + 2);
    }
    h.instances[4].status("TIMED_OUT");
    await advance(120_000);
    expect(h.channel).toHaveBeenCalledTimes(5);
    expect(h.removeChannel).toHaveBeenCalledTimes(5);
    expect(warning.mock.calls.flat().join(" ")).toContain("CHANNEL_ERROR");
    expect(warning.mock.calls.flat().join(" ")).not.toContain(topic);
    expect(error).not.toHaveBeenCalled();
  });

  it("reinicia el backoff al recuperar el canal y cancela el siguiente intento al desmontar", async () => {
    vi.useFakeTimers();
    const h = setup();
    const hook = renderHook(() => useRealtimeChannel(topic, empty()));
    await advance(0);
    h.instances[0].status("CHANNEL_ERROR");
    await advance(1000);
    h.instances[1].status("SUBSCRIBED");
    h.instances[1].status("TIMED_OUT");
    await advance(1000);
    expect(h.channel).toHaveBeenCalledTimes(3);
    h.instances[2].status("CHANNEL_ERROR");
    hook.unmount();
    await advance(120_000);
    expect(h.channel).toHaveBeenCalledTimes(3);
  });

  it("espera retirar el canal anterior antes de reutilizar el mismo topic", async () => {
    vi.useFakeTimers();
    const h = setup();
    let removed!: (value: string) => void;
    h.removeChannel.mockImplementationOnce(
      () =>
        new Promise<string>((resolve) => {
          removed = resolve;
        }),
    );
    renderHook(() => useRealtimeChannel(topic, empty()));
    await advance(0);
    h.instances[0].status("CHANNEL_ERROR");
    await advance(1000);
    expect(h.channel).toHaveBeenCalledOnce();
    removed("ok");
    await advance(0);
    expect(h.channel).toHaveBeenCalledTimes(2);
  });

  it("sin sesión no intenta unir el canal ni genera errores en producción", async () => {
    vi.useFakeTimers();
    vi.stubEnv("NODE_ENV", "production");
    const warning = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const h = setup(null);
    renderHook(() => useRealtimeChannel(topic, empty()));
    await advance(120_000);
    expect(h.getSession).toHaveBeenCalledOnce();
    expect(h.channel).not.toHaveBeenCalled();
    expect(warning).not.toHaveBeenCalled();
  });

  it("si la sesión llega después del desmontaje no crea el canal", async () => {
    const h = setup();
    let finish!: (value: unknown) => void;
    h.getSession.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const hook = renderHook(() => useRealtimeChannel(topic, empty()));
    hook.unmount();
    finish({ data: { session: { access_token: "fixture" } } });
    await act(async () => {});
    expect(h.channel).not.toHaveBeenCalled();
  });
});
