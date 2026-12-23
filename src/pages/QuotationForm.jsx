import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ChevronLeft, Plus, Trash2 } from "lucide-react";
import { quotationService } from "../services/quotation.service";
import { useAuth } from "../context/AuthContext";
import { useAvisos } from "../components/plataforma/avisos";
import AreaCrece from "../components/plataforma/AreaCrece";
import CampoCliente from "../components/plataforma/CampoCliente";
import CampoNumero from "../components/plataforma/CampoNumero";
import { formatCurrency, formatQuotationId } from "../utils/formatters";
import { REGLAS, camposMalos, claseMonto, conImporte, conMiles, numero, precioOferta, renglonDe, renglonNuevo, renglonParaGuardar, totalesDe } from "../utils/cotizacion";
import { fechaCorta } from "../utils/vigencia";
import "./cotizacion.css";

const MAX_DESCRIPCION = 5000;

// Condiciones, en el orden en que se leen. Los valores por defecto son los de siempre.
const CONDICIONES = [
    ["deliveryTime", "Entrega"], ["paymentMethod", "Forma de pago"], ["validity", "Validez"],
    ["elaboratedBy", "Elaborado por"], ["warranty", "Garantía"], ["observations", "Observaciones"],
];
const condicionesNuevas = (user) => ({
    warranty: "ÚNICAMENTE EN EQUIPOS, 12 MESES SOBRE DESPERFECTOS DE FÁBRICA EN DISPOSITIVOS.",
    deliveryTime: "1-2 DÍAS HÁBILES",
    paymentMethod: "50% Anticipo - 50% Contra entrega",
    validity: "15 días hábiles o hasta agotar existencias.",
    elaboratedBy: user?.name || "Nombre del Vendedor",
    observations: "No se cubre garantía por daños provocados por energía eléctrica si no cuenta con la protección adecuada, vandalismo, mal manejo de los equipos, o intervención de personal ajeno a Grupo AC. INCLUYE INSTALACIÓN DE EQUIPOS."
});

function Renglon({ it, n, unico, malos, nuevo, onCambiar, onQuitar }) {
    const idError = `error-${it.clave}`;
    const numerico = (campo) => ({
        value: it[campo], onChange: (v) => onCambiar(it.clave, campo, v), "data-campo": `${campo}-${it.clave}`,
        "aria-invalid": malos.includes(campo) ? "true" : undefined, "aria-describedby": idError,
    });
    return (
        <li className={`uc-ren ${nuevo ? "es-nuevo" : ""}`}>
            <div className="uc-caja">
                <label className="uc-celda uc-cant"><span>Cant.</span><CampoNumero {...numerico("quantity")} aria-label={`Cantidad, renglón ${n}`} /></label>
                <label className="uc-celda uc-que"><span>Descripción</span>
                    <AreaCrece rows={1} sinSaltos value={it.description} onChange={(v) => onCambiar(it.clave, "description", v)} data-campo={`description-${it.clave}`} placeholder="Equipo o trabajo" aria-label={`Descripción, renglón ${n}`} />
                </label>
                <label className="uc-celda uc-precio"><span>Precio unitario</span><CampoNumero dinero {...numerico("listPrice")} placeholder="0.00" aria-label={`Precio unitario en quetzales, renglón ${n}`} /></label>
                <label className="uc-celda uc-dcto"><span>% desc.</span><CampoNumero {...numerico("discount")} placeholder="0" aria-label={`Porcentaje de descuento, renglón ${n}`} /></label>
            </div>
            <div className="uc-importe">
                <b className={`tit junto${claseMonto(it.subtotalItem)}`}>{formatCurrency(it.subtotalItem)}</b>
                {numero(it.discount) > 0 && !camposMalos(it).length && <small className="junto">Oferta {formatCurrency(precioOferta(it))}</small>}
            </div>
            <button type="button" className="bot-ic es-rojo" disabled={unico} onClick={() => onQuitar(it.clave)} aria-label={`Quitar renglón ${n}`} title="Quitar renglón"><Trash2 aria-hidden="true" /></button>
            <div className="campo-error" id={idError} role="alert">{malos.map((k) => REGLAS[k].texto).join(" ")}</div>
        </li>
    );
}

export default function QuotationForm() {
    const navigate = useNavigate();
    const { id } = useParams();
    const { user } = useAuth();
    const { avisar, fallo } = useAvisos();

    // Al editar no se muestra el formulario hasta tener la cotización: así nunca se ve (ni se guarda) uno a medio cargar
    const [estado, setEstado] = useState(id ? "cargando" : "listo"); // cargando | listo | error
    const [guardando, setGuardando] = useState(false);
    const [correlativo, setCorrelativo] = useState(null);
    const [client, setClient] = useState(null);
    // Solo para ubicar la cotizacion mas rapido dentro del modulo -nunca se
    // manda al PDF.
    const [projectReference, setProjectReference] = useState("");
    // Descripción general del proyecto: SÍ sale en el PDF (solo si se llena).
    const [projectDescription, setProjectDescription] = useState("");
    const [items, setItems] = useState(() => [renglonNuevo()]);
    const [terms, setTerms] = useState(() => condicionesNuevas(user));
    // errores: { client, items, malos: { claveDeRenglon: [campos] } }. Aparecen al intentar guardar.
    const [errores, setErrores] = useState({ malos: {} });
    const [nuevo, setNuevo] = useState(null);
    const forma = useRef(null);
    const enfocar = useRef(null); // data-campo que recibe el foco tras el próximo pintado

    const totals = totalesDe(items);
    const folio = correlativo ? formatQuotationId(correlativo) : "";

    const cargar = useCallback(() => quotationService.getById(id)
        .then((data) => {
            setCorrelativo(data.correlativo);
            setClient(data.client);
            setProjectReference(data.projectReference || "");
            setProjectDescription(data.projectDescription || "");
            const guardados = data.items.length ? data.items.map(renglonDe) : [renglonNuevo()];
            setItems(guardados);
            // un renglón antiguo que no cumple las reglas (p. ej. descuento con decimales) no suma: se señala desde el inicio
            setErrores({ malos: Object.fromEntries(guardados.map((it) => [it.clave, camposMalos(it)]).filter(([, l]) => l.length)) });
            setTerms(Object.fromEntries(CONDICIONES.map(([k]) => [k, data[k] || ""])));
            setEstado("listo");
        })
        .catch((error) => {
            console.error(error);
            setEstado("error");
        }), [id]);

    useEffect(() => { if (id) cargar(); }, [id, cargar]);

    useEffect(() => {
        if (!enfocar.current) return;
        const el = forma.current?.querySelector(`[data-campo="${enfocar.current}"]`);
        enfocar.current = null;
        el?.focus();
    });

    // --- RENGLONES ---
    const cambiarRenglon = (clave, campo, valor) => {
        const cambiado = (it) => (campo === "description" ? { ...it, description: valor } : conImporte({ ...it, [campo]: valor }));
        setItems((prev) => prev.map((it) => (it.clave === clave ? cambiado(it) : it)));
        // lo ya señalado se quita en cuanto queda bien
        if (REGLAS[campo] && (errores.items || (errores.malos[clave]?.includes(campo) && REGLAS[campo].vale(valor)))) {
            setErrores((prev) => ({ ...prev, items: "", malos: { ...prev.malos, [clave]: (prev.malos[clave] || []).filter((k) => k !== campo || !REGLAS[campo].vale(valor)) } }));
        }
    };

    const agregar = () => {
        const it = renglonNuevo();
        setItems((prev) => [...prev, it]);
        setErrores((prev) => ({ ...prev, items: "" }));
        setNuevo(it.clave);
        enfocar.current = `description-${it.clave}`;
    };

    const quitar = (clave) => {
        if (items.length === 1) return;
        const i = items.findIndex((it) => it.clave === clave);
        const quedan = items.filter((it) => it.clave !== clave);
        setItems(quedan);
        enfocar.current = `description-${quedan[Math.max(0, i - 1)].clave}`;
    };

    // --- GUARDAR ---
    // Al editar, lo principal es "Actualizar esta": conserva el número. "Guardar como nueva" crea otra con otro correlativo
    // y deja intacta la original (decisión del dueño, 2026-12-22).
    const guardar = async (misma) => {
        if (guardando) return;
        const malos = Object.fromEntries(items.map((it) => [it.clave, camposMalos(it)]).filter(([, l]) => l.length));
        const hayMalos = Object.keys(malos).length > 0;
        const e = {
            client: client ? "" : "Elija el cliente.",
            items: !hayMalos && totals.total === 0 ? "Falta el precio de al menos un renglón." : "",
            malos,
        };
        setErrores(e);
        if (e.client || e.items || hayMalos) {
            const [primero] = Object.keys(malos);
            enfocar.current = e.client ? "cliente" : hayMalos ? `${malos[primero][0]}-${primero}` : `listPrice-${items[0].clave}`;
            return;
        }

        setGuardando(true);
        const payload = {
            clientId: client.id,
            projectReference: projectReference.trim(),
            projectDescription: projectDescription.trim(),
            items: items.map(renglonParaGuardar),
            subtotal: totals.subtotal,
            tax: totals.tax,
            total: totals.total,
            ...terms
        };
        try {
            if (id && misma) {
                await quotationService.update(id, payload);
                avisar(`${folio} actualizada, con el mismo número`);
            } else {
                const creada = await quotationService.create(payload);
                const numeroNuevo = creada?.correlativo ? formatQuotationId(creada.correlativo) : "";
                avisar(id
                    ? (numeroNuevo ? `Guardada como ${numeroNuevo}. ${folio} no cambió` : `Guardada con otro número. ${folio} no cambió`)
                    : (numeroNuevo ? `${numeroNuevo} guardada` : "Cotización guardada"));
            }
            navigate("/app/quotations");
        } catch (error) {
            console.error(error);
            fallo("No se pudo guardar", "Lo que escribió sigue aquí. Revise su conexión e intente de nuevo.");
            setGuardando(false);
        }
    };

    const alEnviar = (e) => {
        e.preventDefault();
        // la ventana "Nuevo cliente" vive dentro de este formulario en React: su envío no debe guardar la cotización
        if (e.target === e.currentTarget) guardar(Boolean(id));
    };

    // Igual que siempre: Enter dentro de un campo no envía la cotización a medias
    const alTeclear = (e) => {
        if (e.key === "Enter" && e.currentTarget.contains(e.target) && /^(INPUT|TEXTAREA)$/.test(e.target.tagName) && !("multilinea" in e.target.dataset)) e.preventDefault();
    };

    const titulo = id ? `Editar ${folio || "cotización"}` : "Nueva cotización";
    const cabecera = (
        <header className="uc-cab entra">
            <button type="button" className="bot-ic uc-atras" onClick={() => navigate(-1)} aria-label="Volver" title="Volver"><ChevronLeft aria-hidden="true" /></button>
            <h1 className="tit">{titulo}</h1>
            <p>Fecha <b className="junto">{fechaCorta(new Date())}</b></p>
        </header>
    );

    if (estado !== "listo") {
        return (
            <div className="pantalla uc">
                {cabecera}
                {estado === "error" ? (
                    <div className="vacio" role="alert">
                        <b className="tit">No se pudo cargar la cotización</b>Revise su conexión e intente de nuevo.<br />
                        <button type="button" className="bot bot-azul" onClick={() => { setEstado("cargando"); cargar(); }}>Reintentar</button>
                    </div>
                ) : (
                    <div className="papel" role="status" aria-label="Cargando la cotización">
                        <div className="papel-hoja" style={{ display: "grid", gap: 26, padding: "40px 32px" }}>{[52, 84, 70, 92, 61, 78, 88].map((w) => <i key={w} className="hueso" style={{ width: `${w}%`, height: 20 }} />)}</div>
                    </div>
                )}
            </div>
        );
    }

    return (
        <div className="pantalla uc">
            {cabecera}
            <form ref={forma} className="uc-forma" onSubmit={alEnviar} onKeyDown={alTeclear} noValidate>
                <div className="papel entra" style={{ "--i": 1 }}>
                    <div className="papel-hoja">
                        <i className="papel-franja" aria-hidden="true" />

                        <section className="uc-datos" aria-label="Cliente y proyecto">
                            <CampoCliente cliente={client} error={errores.client} onElegir={(c) => { setClient(c); if (c) { setErrores((prev) => ({ ...prev, client: "" })); enfocar.current = "referencia"; } }} />
                            <label className="uc-campo">Referencia <i>(solo se ve aquí)</i>
                                <AreaCrece rows={1} sinSaltos data-campo="referencia" placeholder="Ej. Bodega zona 4" value={projectReference} onChange={setProjectReference} />
                            </label>
                            <label className="uc-campo uc-desc">
                                <span className="uc-contador">Descripción del proyecto <i className="junto">{projectDescription.length} de {MAX_DESCRIPCION}</i></span>
                                <AreaCrece rows={3} llena data-multilinea maxLength={MAX_DESCRIPCION} placeholder="Opcional. Se imprime en el PDF antes de los equipos." value={projectDescription} onChange={setProjectDescription} />
                            </label>
                        </section>

                        <section aria-label="Equipos y trabajos">
                            <div className="uc-ren uc-tira" aria-hidden="true"><div className="uc-caja"><span>Cant.</span><span>Descripción</span><span>P. unitario</span><span>% desc.</span></div><span>Total</span></div>
                            <ol className="uc-renglones">
                                {items.map((it, i) => (
                                    <Renglon key={it.clave} it={it} n={i + 1} unico={items.length === 1} malos={errores.malos[it.clave] || []} nuevo={it.clave === nuevo} onCambiar={cambiarRenglon} onQuitar={quitar} />
                                ))}
                            </ol>
                            <div className="uc-agrega">
                                <button type="button" onClick={agregar}><Plus aria-hidden="true" />Agregar renglón</button>
                                <div className="campo-error" role="alert">{errores.items}</div>
                            </div>
                        </section>

                        <section className="uc-cond" aria-labelledby="uc-condiciones">
                            <h2 className="tit" id="uc-condiciones">Condiciones</h2>
                            <div className="uc-cond-campos">
                                {CONDICIONES.map(([k, texto]) => {
                                    const larga = k === "observations";
                                    return (
                                        <label key={k} className="uc-campo">{texto}
                                            <AreaCrece rows={1} sinSaltos={!larga} className={larga ? "uc-largo" : undefined} {...(larga ? { "data-multilinea": "" } : {})} value={terms[k]} onChange={(v) => setTerms((prev) => ({ ...prev, [k]: v }))} />
                                        </label>
                                    );
                                })}
                            </div>
                        </section>
                    </div>
                    <i className="papel-doblez" aria-hidden="true" />
                </div>

                <div className="carpeta uc-barra sobre-marino entra" style={{ "--i": 2 }}>
                    <i className="carpeta-n" /><i className="carpeta-a" /><i className="carpeta-fondo" />
                    <div className="uc-botones">
                        {guardando ? <button type="button" className="bot bot-naranja" disabled>Guardando...</button>
                            : id ? (
                                <>
                                    <button type="submit" className="bot bot-naranja es-doble"><span>Actualizar esta<small>sigue siendo {folio}</small></span></button>
                                    <button type="button" className="bot bot-marino es-doble" onClick={() => guardar(false)}><span>Guardar como nueva<small>con otro número</small></span></button>
                                </>
                            ) : <button type="submit" className="bot bot-naranja">Guardar cotización</button>}
                    </div>
                    <div className="carpeta-total" aria-live="polite">
                        <b className={`tit junto${claseMonto(totals.total)}`}>{formatCurrency(totals.total)}</b>
                        <span><i className="junto">Subtotal {conMiles(totals.subtotal)}</i> <i className="junto">IVA {conMiles(totals.tax)}</i></span>
                    </div>
                </div>
            </form>
        </div>
    );
}
