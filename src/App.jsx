import { Suspense, lazy, useEffect } from "react";
import { Routes, Route } from "react-router-dom";
import Landing from "./pages/Landing";

// La portada es lo primero que ve un visitante: no debe esperar a la plataforma (PDF, gráficas, sesión).
// Lo interno va en un solo paquete aparte, que se adelanta en cuanto alguien se acerca al enlace del portal.
const cargarInterna = () => import("./AppInterna");
const AppInterna = lazy(cargarInterna);

export default function App() {
  useEffect(() => {
    const alAcercarse = (e) => {
      if (!e.target.closest?.('a[href="#/login"]')) return;
      quitar();
      cargarInterna().catch(() => { /* se reintenta al entrar al portal */ });
    };
    const eventos = ["pointerover", "touchstart", "focusin"];
    const quitar = () => eventos.forEach((n) => document.removeEventListener(n, alAcercarse));
    eventos.forEach((n) => document.addEventListener(n, alAcercarse, { passive: true }));
    return quitar;
  }, []);
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="*" element={<Suspense fallback={<div className="h-screen flex items-center justify-center">Cargando...</div>}><AppInterna /></Suspense>} />
    </Routes>
  );
}
