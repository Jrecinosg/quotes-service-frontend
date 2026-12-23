import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ChevronLeft, Plus, Search } from "lucide-react";
import { userService } from "../services/user.service";
import { clientService } from "../services/client.service";
import { useAuth } from "../context/AuthContext";
import BarraLista from "../components/plataforma/BarraLista";
import ConfirmarBorrado from "../components/plataforma/ConfirmarBorrado";
import Marca from "../components/plataforma/Marca";
import Ventana from "../components/plataforma/Ventana";
import { useAvisos } from "../components/plataforma/avisos";
import { FichaInvitacion, FichaPersona } from "../components/usuarios/FichaAcceso";
import { ACCESOS, EQUIPO, SECCIONES, agrupar, coincide, esCliente, mismoCorreo } from "../utils/accesos";
import { useMedia } from "../utils/useMedia";
import { fechaCorta, plural, sinTildes } from "../utils/vigencia";
import "./solicitudes.css";
import "./garantias.css";
import "./usuarios.css";

const FILTROS = [["", "Todos", () => true], ["equipo", "Equipo", (u) => !esCliente(u)], ["clientes", "Clientes", esCliente]];
const deEmpresa = (id) => (id ? String(id) : "");

// Quién entra al sistema y con qué alcance. Las reglas (único administrador, no quitarse a uno mismo) las impone el servidor; aquí se avisan antes.
export default function AdminPage() {
  const { user } = useAuth();
  const { avisar, fallo } = useAvisos();
  const navigate = useNavigate();
  const { state } = useLocation();
  const una = useMedia("(max-width: 787px)");
  const [usuarios, setUsuarios] = useState(null); // null = primera carga
  const [error, setError] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [clientes, setClientes] = useState(null);
  const [clientesFallaron, setClientesFallaron] = useState(false);
  const [texto, setTexto] = useState("");
  const [filtro, setFiltro] = useState("");
  const [elegido, setElegido] = useState(""); // correo
  const [borrador, setBorrador] = useState(null); // { de: correo } al cambiar un acceso | { nuevo: true, email } al invitar; ambos con role y clientId
  const [errores, setErrores] = useState({});
  const [guardando, setGuardando] = useState(false);
  const [ventana, setVentana] = useState(null); // { tipo: quitar | dejar, u }
  const raiz = useRef(null);
  const zonas = useRef(null);
  const lista = useRef(null);
  const buscador = useRef(null);
  const enfocarElegido = useRef(false); // el renglón que queda abierto debe recibir el foco

  const cargar = useCallback(() => userService.getAuthorizedEmails()
    .then((l) => { setUsuarios(l); setError(false); }, (e) => { console.error("Error cargando usuarios", e); setError(true); })
    .finally(() => setCargando(false)), []);
  const cargarClientes = useCallback(() => clientService.getAll()
    .then((l) => { setClientes([...l].sort((a, b) => a.name.localeCompare(b.name, "es"))); setClientesFallaron(false); }, (e) => { console.error(e); setClientesFallaron(true); }), []);
  useEffect(() => { cargar(); cargarClientes(); }, [cargar, cargarClientes]);

  const busca = sinTildes(texto.trim());
  const hallados = useMemo(() => (usuarios || []).filter((u) => coincide(u, busca)), [usuarios, busca]);
  const grupos = useMemo(() => agrupar(hallados.filter(FILTROS.find(([k]) => k === filtro)[2])), [hallados, filtro]);
  const visibles = grupos.flatMap((g) => g.gente);

  const datosDe = (u) => (borrador?.de === u.email ? borrador : { role: u.role, clientId: deEmpresa(u.clientId) });
  const difiere = (u, d) => d.role !== u.role || (d.role === "CLIENT" && d.clientId !== deEmpresa(u.clientId));
  const persona = usuarios?.find((u) => u.email === elegido);
  const cambio = Boolean(persona && difiere(persona, datosDe(persona)));
  const invitando = Boolean(borrador?.nuevo);
  // En dos columnas siempre hay alguien abierto; lo que está a medio cambiar no se cierra por buscar otra cosa.
  const actual = invitando ? null : una || cambio || visibles.includes(persona) ? persona : visibles[0];
  const enPagina = una && Boolean(state?.pagina) && Boolean(invitando || actual);

  // En una columna la ficha es una página: Atrás vuelve al listado. El correo no se escribe en la dirección.
  const abrirPagina = () => { if (una && !state?.pagina) navigate(".", { state: { pagina: true } }); };
  const cerrarPagina = () => { if (state?.pagina) navigate(-1); };
  const subir = () => {
    if (una) window.scrollTo(0, 0);
    else if (zonas.current?.getBoundingClientRect().top < 0) zonas.current.scrollIntoView();
  };

  const abrir = (u) => { setBorrador(null); setErrores({}); setElegido(u.email); abrirPagina(); subir(); };
  const elegir = (u) => {
    if (guardando) return;
    if (cambio && u.email !== elegido) { setVentana({ tipo: "dejar", u }); return; }
    if (cambio) { abrirPagina(); return; }
    abrir(u);
  };
  const invitar = (clave) => {
    if (guardando) return;
    const clientId = clave && clave !== EQUIPO ? String(clave) : "";
    setErrores({});
    setBorrador((b) => ({ nuevo: true, email: b?.nuevo ? b.email : "", role: clientId ? "CLIENT" : "USER", clientId }));
    if (una) setElegido("");
    abrirPagina();
    subir();
  };
  const pedirInvitar = (clave) => { if (cambio) setVentana({ tipo: "dejar", clave }); else invitar(clave); };
  const cancelar = () => {
    if (invitando) cerrarPagina();
    setBorrador(null);
    setErrores({});
  };
  const cambiar = (campos) => {
    setBorrador((b) => ({ ...(b?.nuevo ? b : { ...datosDe(actual), de: actual.email }), ...campos }));
    if (!invitando) setElegido(actual.email);
    setErrores("email" in campos ? (e) => ({ ...e, correo: "" }) : {});
  };

  const enfocar = (campo) => raiz.current?.querySelector(`[data-campo="${campo}"]`)?.focus({ preventScroll: true });
  useEffect(() => { if (invitando) enfocar("correo"); }, [invitando, enPagina]);

  const repetido = invitando && borrador.email.trim() ? usuarios?.find((u) => mismoCorreo(u.email, borrador.email)) : null;

  const guardar = async () => {
    if (guardando || (!invitando && !cambio)) return;
    const { role, clientId } = borrador;
    const email = invitando ? borrador.email.trim().toLowerCase() : actual.email;
    const malos = {};
    if (invitando && !email) malos.correo = "Escriba el correo.";
    else if (invitando && !/^\S+@\S+\.\S+$/.test(email)) malos.correo = "Revise el correo: le falta algo.";
    if (role === "CLIENT" && !clientId) malos.empresa = "Elija su empresa.";
    setErrores(malos);
    if (malos.correo || malos.empresa) { enfocar(malos.correo ? "correo" : "empresa"); return; }

    // Invitar un correo que ya existe le cambia el acceso: se muestra el cambio antes de guardarlo.
    if (repetido) {
      setElegido(repetido.email);
      setBorrador({ de: repetido.email, role, clientId });
      avisar(difiere(repetido, { role, clientId }) ? "Ya tenía acceso. Revise el cambio y guárdelo." : "Ya tenía ese mismo acceso");
      return;
    }

    setGuardando(true);
    try {
      const { wasNew } = await userService.inviteUser(email, role, role === "CLIENT" ? clientId : undefined);
      if (!wasNew && mismoCorreo(email, user?.email) && role !== "ADMIN") {
        // Cambió su propio acceso: se entra de nuevo con el alcance que ya tiene en el servidor.
        window.location.replace("#/app");
        window.location.reload();
        return;
      }
      const client = role === "CLIENT" ? clientes?.find((c) => String(c.id) === clientId) || null : null;
      const nuevo = { role, clientId: client?.id ?? null, client };
      setUsuarios((l) => (l.some((u) => u.email === email) ? l.map((u) => (u.email === email ? { ...u, ...nuevo } : u))
        : [...l, { email, invitedAt: new Date().toISOString(), ...nuevo }].sort((a, b) => a.email.localeCompare(b.email))));
      if (invitando) { setTexto(""); setFiltro(""); }
      setElegido(email);
      setBorrador(null);
      avisar(wasNew ? "Invitación enviada" : "Acceso actualizado");
      subir();
      userService.getAuthorizedEmails().then(setUsuarios).catch((e) => console.error(e)); // lo guardado ya está a la vista
    } catch (e) {
      console.error(e);
      fallo(invitando ? "No se pudo enviar la invitación" : "No se pudo cambiar el acceso", e.response?.data?.error || "Revise su conexión e intente de nuevo; lo escrito sigue aquí.");
    } finally {
      setGuardando(false);
    }
  };

  const quitar = async () => {
    const { u } = ventana;
    try {
      await userService.removeInvitation(u.email);
      setUsuarios((l) => l.filter((x) => x.email !== u.email));
      enfocarElegido.current = true; // su botón ya no existe
      setElegido("");
      setBorrador(null);
      cerrarPagina();
      avisar("Acceso quitado");
    } catch (e) {
      console.error(e);
      // El servidor explica el motivo (p. ej. es el único administrador)
      fallo("No se pudo quitar el acceso", e.response?.data?.error || "Revise su conexión e intente de nuevo.");
    }
    setVentana(null);
  };

  // El renglón elegido queda entero a la vista; si no lo estaba, sube con el nombre de su empresa.
  useEffect(() => {
    const ul = lista.current;
    const li = !una && ul?.querySelector(".es-elegido")?.parentElement;
    if (!li) return;
    if (enfocarElegido.current) { li.firstElementChild.focus({ preventScroll: true }); enfocarElegido.current = false; }
    const fin = li.offsetTop + li.offsetHeight;
    if (li.offsetTop >= ul.scrollTop && fin + 48 <= ul.scrollTop + ul.clientHeight) return;
    let grupo = li;
    while (grupo.previousElementSibling && !grupo.classList.contains("usu-grupo")) grupo = grupo.previousElementSibling;
    ul.scrollTop = fin - grupo.offsetTop <= ul.clientHeight ? grupo.offsetTop : li.offsetTop;
  }, [actual?.email, una]);

  // Al volver de la página, su renglón queda a la vista y con el foco.
  const estaba = useRef(false);
  useEffect(() => {
    if (estaba.current && !enPagina && una) {
      const el = [...raiz.current.querySelectorAll("[data-abre]")].find((b) => b.dataset.abre === elegido);
      el?.focus({ preventScroll: true });
      el?.scrollIntoView({ block: "center" });
    } else if (enPagina && !estaba.current) window.scrollTo(0, 0);
    estaba.current = enPagina;
  }, [enPagina, una, elegido]);

  const alTeclear = (e) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const boton = e.target.closest(".soli-renglon");
    if (!boton && e.target !== buscador.current) return;
    e.preventDefault();
    const todos = [...(lista.current?.querySelectorAll("button.soli-renglon") || [])];
    const i = boton ? todos.indexOf(boton) + (e.key === "ArrowDown" ? 1 : -1) : 0;
    if (i < 0) buscador.current.focus();
    else todos[i]?.focus();
  };

  const primeraCarga = usuarios === null;
  const administradores = usuarios?.filter((u) => u.role === "ADMIN").length;
  const comunes = { guardando, error: errores, clientes, fallaron: clientesFallaron, pagina: enPagina, onCambiar: cambiar, onCancelar: cancelar, onGuardar: guardar, onReintentar: cargarClientes };
  const ficha = invitando ? <FichaInvitacion datos={borrador} repetido={repetido} onVer={abrir} {...comunes} />
    : actual && <FichaPersona key={actual.email} u={actual} datos={datosDe(actual)} cambio={difiere(actual, datosDe(actual))} esYo={mismoCorreo(actual.email, user?.email)}
      unico={actual.role === "ADMIN" && administradores === 1} onQuitar={() => setVentana({ tipo: "quitar", u: actual })} {...comunes} />;

  const elegirZona = (
    <section className="soli-elegir entra" style={{ "--i": 1 }} aria-label="Personas con acceso" onKeyDown={alTeclear}>
      <label className="busca">
        <Search aria-hidden="true" />
        <input ref={buscador} type="search" value={texto} autoComplete="off" placeholder="Correo o empresa" aria-label="Buscar por correo o empresa"
          onChange={(e) => { setTexto(e.target.value); if (lista.current) lista.current.scrollTop = 0; }} />
      </label>
      <div className="soli-filtro" role="group" aria-label="Filtrar">
        {FILTROS.map(([clave, nombre, pasa]) => (
          <button key={nombre} type="button" aria-pressed={filtro === clave} disabled={primeraCarga} onClick={() => setFiltro(clave)}>{nombre}{!primeraCarga && <span>{hallados.filter(pasa).length}</span>}</button>
        ))}
      </div>
      <div className="soli-marco">
        {primeraCarga ? (
          <ul className="soli-lista">
            <li className="usu-grupo"><i className="hueso" style={{ width: "42%", height: 17 }} /></li>
            {[66, 54, 72, 60, 48].map((w) => <li key={w}><div className="soli-renglon es-espera"><i className="hueso" style={{ width: `${w}%`, height: 15 }} /><div className="gar-linea"><i className="hueso" style={{ maxWidth: "30%", height: 12 }} /><i className="hueso" style={{ width: "22%", height: 12 }} /></div></div></li>)}
          </ul>
        ) : visibles.length ? (
          <>
            <ul className="soli-lista" ref={lista}>
              {grupos.flatMap((g) => [
                <li key={`grupo-${g.clave}`} className="usu-grupo">
                  <h2 className="tit"><Marca texto={g.nombre} busca={busca} /></h2>
                  <span>{plural(g.gente.length, "persona", "personas")}</span>
                  {g.clave && <button type="button" className="bot-ic" aria-label={`Invitar a otra persona: ${g.nombre}`} title="Invitar a otra persona" onClick={() => pedirInvitar(g.clave)}><Plus aria-hidden="true" /></button>}
                </li>,
                ...g.gente.map((u) => {
                  const on = !una && u === actual;
                  return (
                    <li key={u.email}>
                      <button type="button" className={`soli-renglon ${on ? "es-elegido" : ""}`} data-abre={u.email} aria-current={on ? "true" : undefined} onClick={() => elegir(u)}>
                        <b><Marca texto={u.email} busca={busca} /></b>
                        <div className="gar-linea"><span className={u.role === "ADMIN" ? "es-admin" : undefined}>{ACCESOS[u.role]}{mismoCorreo(u.email, user?.email) && ", su cuenta"}</span><span>{fechaCorta(u.invitedAt)}</span></div>
                      </button>
                    </li>
                  );
                }),
              ])}
              {!filtro && !busca && !usuarios.some(esCliente) && [
                <li key="sin" className="usu-grupo"><h2 className="tit">Clientes</h2></li>,
                <li key="nadie"><div className="soli-nada" style={{ paddingTop: 0 }}>Todavía no hay clientes con acceso al portal.</div></li>,
              ]}
            </ul>
            {!una && <BarraLista lista={lista} n={visibles.length} />}
          </>
        ) : (
          <div className="soli-nada">
            <b className="tit">{busca ? "Nadie coincide" : "Aún no hay clientes con acceso"}</b>
            {busca ? "Pruebe con parte del correo o de la empresa." : "Invite a uno: verá sus solicitudes y su bitácora."}
          </div>
        )}
      </div>
    </section>
  );

  return (
    <div ref={raiz} className={`pantalla soli gar usu ${una ? "es-una" : ""} ${enPagina ? "soli-pagina" : ""}`}>
      {enPagina ? (
        <>
          <button type="button" className="volver" disabled={guardando} onClick={cerrarPagina}><ChevronLeft aria-hidden="true" />Volver al listado</button>
          {ficha}
        </>
      ) : (
        <>
          <header className="soli-cab entra">
            <h1 className="tit">Gestión de usuarios</h1>
            {!error && <button type="button" className="bot bot-naranja" aria-label="Invitar persona" disabled={primeraCarga} onClick={() => pedirInvitar("")}><Plus aria-hidden="true" /><span>Invitar<span className="soli-largo"> persona</span></span></button>}
          </header>
          {error ? (
            <section className="soli-aviso" role="alert">
              <h2 className="tit">No se pudo cargar quién tiene acceso</h2>
              <p>Revise su conexión. Los accesos siguen como estaban.</p>
              <button type="button" className="bot bot-azul" disabled={cargando} onClick={() => { setCargando(true); cargar(); if (!clientes) cargarClientes(); }}>{cargando ? "Cargando..." : "Reintentar"}</button>
            </section>
          ) : (
            <div className="soli-zonas" ref={zonas} aria-busy={primeraCarga}>
              {elegirZona}
              {!una && (primeraCarga ? (
                <article className="soli-ficha entra" style={{ "--i": 2 }} aria-hidden="true">
                  <header><i className="hueso" style={{ width: "34%", height: 13 }} /><i className="hueso" style={{ width: "66%", height: 26 }} /></header>
                  <div className="usu-tipos"><label /><label /><label /></div>
                  <div className="usu-alcance"><i className="hueso" style={{ height: 70 }} /><div><i className="hueso" style={{ width: "60%", height: 20 }} /><br /><i className="hueso" style={{ width: "84%", height: 13 }} /></div></div>
                  <ul className="usu-secciones" style={{ paddingTop: 24 }}>{SECCIONES.map(([s]) => <li key={s}><i className="hueso" style={{ width: "70%", height: 14 }} /></li>)}</ul>
                </article>
              ) : ficha || <div className="soli-hueco">Aquí se abre el acceso de quien elija.</div>)}
            </div>
          )}
        </>
      )}

      {ventana?.tipo === "quitar" && (
        <ConfirmarBorrado titulo="¿Quitar el acceso?" accion="Quitar acceso" enCurso="Quitando..." onConfirmar={quitar} onCerrar={() => setVentana(null)}
          texto={<><b style={{ overflowWrap: "anywhere" }}>{ventana.u.email}</b> ya no podrá entrar y se borra su cuenta. Para que vuelva, tendrá que invitarle de nuevo.</>} />
      )}
      {ventana?.tipo === "dejar" && (
        <Ventana titulo="¿Dejar el cambio sin guardar?" alerta onCerrar={() => setVentana(null)}>
          <p>El acceso de {elegido} se queda como estaba.</p>
          <div className="ventana-pie">
            <button type="button" className="bot bot-linea" data-foco onClick={() => setVentana(null)}>Cancelar</button>
            <button type="button" className="bot bot-azul" onClick={() => { setVentana(null); if (ventana.u) abrir(ventana.u); else invitar(ventana.clave); }}>Dejar sin guardar</button>
          </div>
        </Ventana>
      )}
    </div>
  );
}
