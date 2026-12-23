import { AppWindow, BrainCircuit, BrickWallShield, Cctv, Network, RadioTower, Siren } from "lucide-react";

const Puerta = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" {...p}>
    <rect x="3" y="2" width="11" height="20" rx="1.5" /><path d="M10.5 12h.01" /><rect x="17.5" y="8" width="4" height="8" rx="1" /><path d="M19.5 11h.01" />
  </svg>
);
const ICONOS = { video: Cctv, alarmas: Siren, acceso: Puerta, redes: Network, enlaces: RadioTower, firewall: BrickWallShield, sistemas: AppWindow, ia: BrainCircuit };

export default function Icono({ de }) {
  const Dibujo = ICONOS[de];
  return <Dibujo strokeWidth={1.9} aria-hidden="true" />;
}
