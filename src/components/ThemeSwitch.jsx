import { useEffect } from "react";
import { CloudSun, Moon } from "lucide-react";
import { THEMES, useTheme } from "../context/theme";

const ICONS = { cielo: CloudSun, noche: Moon };
// Plataforma del equipo (admin y colaboradores): solo Cielo y Noche (dueño, 2026-12-08).
// "Claro" sigue existiendo para el portal del cliente (PortalLayout), pero aquí no se ofrece.
const OPCIONES = THEMES.filter((t) => t.id !== "claro");

// Selector de ambiente con indicador deslizante (resorte). La elección se recuerda en este navegador.
export default function ThemeSwitch({ className = "" }) {
  const { theme, setTheme } = useTheme();
  // Quien traía "Claro" guardado en este navegador pasa a Cielo.
  useEffect(() => { if (theme === "claro") setTheme("cielo"); }, [theme, setTheme]);
  const idx = Math.max(0, OPCIONES.findIndex((t) => t.id === theme));
  return (
    <div className={`theme-switch ${className}`} role="group" aria-label="Ambiente visual">
      <span className="theme-switch-thumb" aria-hidden="true" style={{ transform: `translateX(${idx * 100}%)` }} />
      {OPCIONES.map((t) => {
        const Icon = ICONS[t.id];
        return (
          <button key={t.id} type="button" aria-pressed={theme === t.id} onClick={() => setTheme(t.id)} title={`Ambiente ${t.label}`}>
            <Icon size={13} aria-hidden="true" />
            {t.label}
          </button>
        );
      })}
    </div>
  );
}
