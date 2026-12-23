import { createContext, useContext } from "react";

// Ambientes visuales del portal. La elección se recuerda en este navegador (localStorage)
// y se aplica en <html data-theme="..."> antes del primer pintado (script en index.html).
export const THEME_KEY = "gac-tema";
export const THEMES = [
  { id: "cielo", label: "Cielo" },
  { id: "claro", label: "Claro" },
  { id: "noche", label: "Noche" },
];
export const DEFAULT_THEME = "cielo";

export function readStoredTheme() {
  try {
    const t = localStorage.getItem(THEME_KEY);
    if (THEMES.some((x) => x.id === t)) return t;
  } catch {
    /* sin almacenamiento disponible: ambiente por defecto */
  }
  return DEFAULT_THEME;
}

export const ThemeContext = createContext({ theme: DEFAULT_THEME, setTheme: () => {} });
export const useTheme = () => useContext(ThemeContext);
