import { useSyncExternalStore } from "react";

// true mientras se cumpla la consulta de medios, p. ej. useMedia("(max-width: 480px)")
export const useMedia = (consulta) => useSyncExternalStore(
  (avisar) => {
    const m = window.matchMedia(consulta);
    m.addEventListener("change", avisar);
    return () => m.removeEventListener("change", avisar);
  },
  () => window.matchMedia(consulta).matches,
);
