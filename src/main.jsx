import React from 'react'
import ReactDOM from 'react-dom/client'
import './index.css'
import './styles/plataforma.css'
import './styles/piezas.css'
import App from './App.jsx'
import { HashRouter } from 'react-router-dom'
import { ThemeProvider } from './context/ThemeContext.jsx'
import InteractionFx from './components/InteractionFx.jsx'

// Enlaces directos a secciones de la portada (p. ej. https://grupo-ac.com.gt/#nosotros):
// con HashRouter el router los tomaría como la ruta "/nosotros" y terminaría en el login.
// Los convertimos a la portada ("#/") y guardamos la sección para que Landing haga el scroll.
const SECCIONES_PORTADA = ["inicio", "soluciones", "ia", "nosotros", "trabajo", "proceso", "contacto"];
const hashInicial = window.location.hash.replace(/^#/, "");
if (SECCIONES_PORTADA.includes(hashInicial)) {
  try { sessionStorage.setItem("gac-ancla", hashInicial); } catch { /* sin almacenamiento: abre en el inicio */ }
  window.history.replaceState(null, "", window.location.pathname + window.location.search + "#/");
}

// Si se publicó una versión nueva mientras la página estaba abierta, el paquete anterior ya no existe en el servidor:
// se recarga una sola vez para tomar el nuevo, en vez de dejar la pantalla en blanco.
window.addEventListener("vite:preloadError", (e) => {
  if (window.location.hash.replace(/^#\/?/, "") === "") return; // adelanto en la portada: no interrumpir la lectura
  try {
    if (Date.now() - Number(sessionStorage.getItem("gac-recarga") || 0) < 30000) return;
    sessionStorage.setItem("gac-recarga", String(Date.now()));
  } catch { return; }
  e.preventDefault();
  window.location.reload();
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ThemeProvider>
      <InteractionFx />
      <HashRouter>
        <App />
      </HashRouter>
    </ThemeProvider>
  </React.StrictMode>,
)
