import { createContext, useContext } from "react";

// avisar(texto): mensaje breve abajo que se va solo (algo salió bien). fallo(titulo, texto): ventana que hay que cerrar.
export const AvisosContext = createContext({ avisar: () => {}, fallo: () => {} });
export const useAvisos = () => useContext(AvisosContext);
