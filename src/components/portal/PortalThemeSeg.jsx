import { Moon, Sun } from "lucide-react";
import SlideSeg from "./SlideSeg";
import { useTheme } from "../../context/theme";

const TEMAS = [
  { id: "cielo", label: <><Sun aria-hidden="true" />Cielo</> },
  { id: "noche", label: <><Moon aria-hidden="true" />Noche</> },
];

export default function PortalThemeSeg() {
  const { theme, setTheme } = useTheme();
  return <SlideSeg className="es-tema" options={TEMAS} value={theme} onChange={setTheme} label="Ambiente visual" />;
}
