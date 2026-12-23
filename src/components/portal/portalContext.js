import { createContext, useContext } from "react";

// Datos del portal del cliente compartidos por sus pantallas (los carga PortalLayout una vez por visita).
// { loading, error, data: armarPortal(...), reload(), avisar(texto), empresa, logo, salir() }
export const PortalContext = createContext({ loading: true, error: null, data: null, reload: () => {}, avisar: () => {}, empresa: "", logo: "", salir: () => {} });
export const usePortal = () => useContext(PortalContext);
