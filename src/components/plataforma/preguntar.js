import { createElement } from "react";
import { createRoot } from "react-dom/client";
import Pregunta from "./Pregunta";

// await preguntar({ titulo, contenido, si, no, rojo }) -> true si eligió `si`; Escape o tocar fuera = false.
export const preguntar = (opciones) => new Promise((resolver) => {
  const raiz = createRoot(document.createElement("div")); // la ventana se dibuja en <body> por su portal
  const onResponder = (r) => { raiz.unmount(); resolver(r); };
  raiz.render(createElement(Pregunta, { ...opciones, onResponder }));
});
