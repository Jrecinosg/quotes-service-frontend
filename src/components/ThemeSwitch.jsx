import { useEffect } from "react";
import { Sun, Moon } from "lucide-react";
import { useTheme } from "../context/theme";

// Plataforma del equipo: solo Cielo y Noche (decisión del dueño, 2026-12-08). "Claro" existe únicamente para el portal del
// cliente (PortalLayout). La elección se recuerda en este navegador.
const OPCIONES = [
  { id: "cielo", label: "Cielo", icon: Sun },
  { id: "noche", label: "Noche", icon: Moon },
];

export default function ThemeSwitch() {
  const { theme, setTheme } = useTheme();
  // Quien traía "Claro" guardado en este navegador pasa a Cielo.
  useEffect(() => { if (theme === "claro") setTheme("cielo"); }, [theme, setTheme]);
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
