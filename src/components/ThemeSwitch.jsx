import { Sun, Moon } from "lucide-react";
import { useTheme } from "../context/theme";

// Solo Cielo y Noche (decisión del dueño, 2026-12-08). La elección se recuerda en este navegador; quien traía "Claro" guardado
// ve Cielo (context/theme.js).
const OPCIONES = [
  { id: "cielo", label: "Cielo", icon: Sun },
  { id: "noche", label: "Noche", icon: Moon },
];

export default function ThemeSwitch() {
  const { theme, setTheme } = useTheme();
  return (
    <div className="plat-tema" role="group" aria-label="Ambiente visual">
      {OPCIONES.map((t) => {
        const Icono = t.icon;
        return (
          <button key={t.id} type="button" aria-pressed={theme === t.id} onClick={() => setTheme(t.id)}>
            <Icono aria-hidden="true" />{t.label}
          </button>
        );
      })}
    </div>
  );
}
