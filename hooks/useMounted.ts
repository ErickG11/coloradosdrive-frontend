import { useCallback, useEffect, useRef } from "react";

/** Indica si el componente sigue montado, para descartar respuestas que llegan tarde. */
export function useMounted(): () => boolean {
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  return useCallback(() => mounted.current, []);
}
