import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { ChevronLeft, Pencil, Download, Plus, Trash2 } from "lucide-react";
import { quotationService } from "../services/quotation.service";
import { pdf } from '@react-pdf/renderer';
import { QuotationDocument } from "../components/QuotationPDF";
import PaymentModal from "../components/PaymentModal";
import ConfirmarBorrado from "../components/plataforma/ConfirmarBorrado";
import { useAvisos } from "../components/plataforma/avisos";
import { formatQuotationId, formatCurrency, roundCurrency } from "../utils/formatters";
import { claseMonto, precioOferta } from "../utils/cotizacion";
import { fechaCorta, vigenciaDe } from "../utils/vigencia";
import "./cotizacion.css";

const PAYMENT_TYPE_LABEL = { ANTICIPO: "Anticipo", FINAL: "Pago final" };
const Pliegue = () => <><i className="carpeta-n" /><i className="carpeta-a" /><i className="carpeta-fondo" /></>;
const Volver = () => <Link to="/app/quotations" className="volver"><ChevronLeft aria-hidden="true" />Volver al listado</Link>;

function Cargando() {
    const hueso = (ancho, alto) => <i key={ancho} className="hueso" style={{ width: ancho, height: alto }} />;
    return (
        <div className="pantalla uc" role="status" aria-label="Cargando la cotización">
            <div className="uc-acciones"><Volver /></div>
            <header className="carpeta uc-lomo sobre-marino"><Pliegue /><div className="uc-titulo">{hueso("180px", 14)}{hueso("min(320px, 80%)", 30)}{hueso("220px", 14)}</div><div className="carpeta-total" /></header>
            <div className="uc-hojas">
                <div className="papel"><div className="papel-hoja" style={{ padding: "48px 28px 30px", display: "grid", gap: 26 }}>{[70, 92, 58, 80, 66, 88].map((w) => hueso(`${w}%`, 18))}</div></div>
                <div className="uc-lado"><div className="papel"><div className="papel-hoja uc-pagos" style={{ display: "grid", gap: 20 }}>{[40, 85, 100, 70].map((w) => hueso(`${w}%`, 18))}</div></div></div>
            </div>
        </div>
    );
}

function Renglon({ item }) {
    const discount = Number(item.discountPercent) || 0;
    return (
        <li>
            <b className="tit uc-cuantos">{item.quantity}</b>
            <div>
                <p>{item.description}</p>
                <small>
                    <span className="junto">{formatCurrency(precioOferta({ listPrice: item.listPrice, discount }))} c/u</span>
                    {discount > 0 && <span className="junto"><s>{formatCurrency(item.listPrice)}</s> <em>-{discount}%</em></span>}
                </small>
            </div>
            <b className="tit junto uc-suma">{formatCurrency(item.subtotalItem)}</b>
        </li>
    );
}

function Pago({ p, onEliminar }) {
    const withheld = Number(p.taxWithholdingAmount || 0);
    const tipo = PAYMENT_TYPE_LABEL[p.type] || p.type;
    return (
        <li>
            <div><b>{tipo}</b><b className="tit junto">{formatCurrency(p.amount)}</b></div>
            <p>{fechaCorta(p.receivedDate)}</p>
            {withheld > 0 && (
                <>
                    <p>Retención {formatCurrency(withheld)}{p.taxWithholdingPercent ? ` (${Number(p.taxWithholdingPercent)}%)` : ""}</p>
                    <p>Neto {formatCurrency(Number(p.amount) - withheld)}</p>
                </>
            )}
            {p.notes && <p>{p.notes}</p>}
            <p className="uc-registro">
                <span>Registró {p.createdBy?.name || p.createdBy?.email || "—"}</span>
                <button type="button" className="bot-ic es-rojo" aria-label={`Eliminar ${tipo.toLowerCase()} de ${formatCurrency(p.amount)}`} title="Eliminar pago" onClick={() => onEliminar(p)}><Trash2 aria-hidden="true" /></button>
            </p>
        </li>
    );
}

const Condicion = ({ titulo, texto, todo }) => (texto ? <div className={todo ? "es-todo" : ""}><dt>{titulo}</dt><dd>{texto}</dd></div> : null);

export default function QuotationDetails() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { avisar, fallo } = useAvisos();
    const [quotation, setQuotation] = useState(null);
    const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
    const [porEliminar, setPorEliminar] = useState(null);
    const [descargando, setDescargando] = useState(false);

    const fetchQuotation = useCallback(() => quotationService.getById(id).then(setQuotation), [id]);

    useEffect(() => {
        fetchQuotation().catch((e) => {
            console.error(e);
            fallo("No se pudo abrir la cotización", "Puede que ya no exista o que se haya cortado la conexión.");
            navigate("/app/quotations");
        });
    }, [fetchQuotation, navigate, fallo]);

    // Después de guardar o borrar un pago: si falla la recarga, el cambio sí quedó hecho y hay que decirlo.
    const recargar = () => fetchQuotation().catch((e) => {
        console.error(e);
        fallo("El cambio se guardó, pero no se pudo actualizar la pantalla", "Recargue la página para ver los pagos al día.");
    });

    // Se cuadra con montos brutos (lo pactado) y netos (lo que de verdad
    // entró al banco despues de la retencion) por separado -para eso es
    // justo este resumen.
    const cuadre = useMemo(() => {
        const payments = quotation?.payments || [];
        const gross = roundCurrency(payments.reduce((acc, p) => acc + Number(p.amount), 0));
        const withheld = roundCurrency(payments.reduce((acc, p) => acc + Number(p.taxWithholdingAmount || 0), 0));
        const total = Number(quotation?.total || 0);
        return { payments, gross, withheld, net: roundCurrency(gross - withheld), pending: roundCurrency(total - gross), avance: total > 0 ? Math.min(100, (gross / total) * 100) : 0 };
    }, [quotation]);

    const handleDeletePayment = async () => {
        try {
            await quotationService.deletePayment(id, porEliminar.id);
            setPorEliminar(null);
            avisar("Pago eliminado");
            recargar();
        } catch (error) {
            setPorEliminar(null);
            fallo("No se pudo eliminar el pago", error.response?.data?.error || "El pago sigue registrado. Intente de nuevo.");
        }
    };

    const handleOpenPdf = async () => {
        setDescargando(true);
        try {
            const blob = await pdf(<QuotationDocument quotation={quotation} />).toBlob();
            const url = URL.createObjectURL(blob);
            // Se fuerza la descarga (no solo abrir en pestaña) para que el archivo
            // quede guardado con el número real de la cotización, no un nombre
            // genérico tipo "blob".
            const link = document.createElement('a');
            link.href = url;
            link.download = `${formatQuotationId(quotation.correlativo)}.pdf`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
        } catch (error) {
            console.error(error);
            fallo("No se pudo generar el PDF", "Intente de nuevo. Si continúa, avise al administrador.");
        } finally {
            setDescargando(false);
        }
    };

    if (!quotation) return <Cargando />;

    const { client } = quotation;
    const folio = formatQuotationId(quotation.correlativo);
    // la columna de cantidad crece con la cifra más larga, igual en todos los renglones, para que los textos queden alineados
    const cifras = Math.max(...quotation.items.map((i) => String(i.quantity).length), 1);
    const anchoCant = cifras > 2 ? `${cifras * 13 + 2}px` : "0px";
    const { payments, gross, withheld, net, pending, avance } = cuadre;

    return (
        <div className="pantalla uc">
            <div className="uc-acciones entra">
                <Volver />
                <Link to={`/app/quotations/edit/${id}`} className="bot bot-linea"><Pencil aria-hidden="true" />Editar</Link>
                <button type="button" className="bot bot-naranja" onClick={handleOpenPdf} disabled={descargando}><Download aria-hidden="true" />{descargando ? "Preparando..." : "Descargar PDF"}</button>
            </div>

            <article>
                <header className="carpeta uc-lomo sobre-marino entra" style={{ "--i": 1 }}>
                    <Pliegue />
                    <div className="uc-titulo">
                        <p>{client.name}</p>
                        <h1 className="tit">{quotation.projectReference || folio}</h1>
                        <p><b>{folio}</b> registrada el {fechaCorta(quotation.createdAt)}</p>
                    </div>
                    <div className="carpeta-total"><b className={`tit junto${claseMonto(quotation.total)}`}>{formatCurrency(quotation.total)}</b><span>{vigenciaDe(quotation).texto}</span></div>
                </header>

                <div className="uc-hojas">
                    <div className="papel entra" style={{ "--i": 2 }}>
                        <div className="papel-hoja">
                            <section className="uc-datos uc-quien" aria-label="Cliente y vendedor">
                                <p>{client.address && <>{client.address}<br /></>}NIT {client.taxId || "C/F"}</p>
                                <p>Elaborado por <br /><b>{quotation.elaboratedBy || "No especificado"}</b></p>
                            </section>
                            {quotation.projectDescription && <p className="uc-proyecto">{quotation.projectDescription}</p>}
                            <ol className="uc-equipos" style={{ "--cant": anchoCant }} aria-label="Equipos y trabajos">{quotation.items.map((item, i) => <Renglon key={item.id ?? i} item={item} />)}</ol>
                            <dl className="uc-totales">
                                <div><dt>Subtotal</dt><dd>{formatCurrency(quotation.subtotal)}</dd></div>
                                <div><dt>IVA (12%)</dt><dd>{formatCurrency(quotation.tax)}</dd></div>
                                <div className="es-gran tit"><dt>Total</dt><dd className={claseMonto(quotation.total).trim()}>{formatCurrency(quotation.total)}</dd></div>
                            </dl>
                            <section className="uc-cond2" aria-labelledby="uc-cond">
                                <h2 className="tit" id="uc-cond">Condiciones</h2>
                                <dl>
                                    <Condicion titulo="Entrega" texto={quotation.deliveryTime} />
                                    <Condicion titulo="Forma de pago" texto={quotation.paymentMethod} />
                                    <Condicion titulo="Validez" texto={quotation.validity || "No especificada"} />
                                    <Condicion titulo="Garantía" texto={quotation.warranty} />
                                    <Condicion titulo="Observaciones" texto={quotation.observations} todo />
                                </dl>
                            </section>
                        </div>
                    </div>

                    {/* Pagos: solo dentro del sistema, no salen en el PDF */}
                    <div className="uc-lado">
                        <section className="papel entra" style={{ "--i": 3 }} aria-labelledby="uc-pagos">
                            <div className="papel-hoja uc-pagos">
                                <h2 className="tit" id="uc-pagos">Pagos</h2>
                                <p className="uc-nota">Solo se ve aquí, no sale en el PDF.</p>
                                <p className={`uc-saldo ${pending > 0 ? "" : "es-pagada"}`}>
                                    <span>{pending > 0 ? "Saldo pendiente" : pending < 0 ? "Pagada, con saldo a favor" : "Pagada completa"}</span>
                                    <b className={`tit junto${claseMonto(pending)}`}>{formatCurrency(Math.abs(pending))}</b>
                                </p>
                                <div className="uc-avance" role="img" aria-label={`Recibido ${formatCurrency(gross)} de ${formatCurrency(quotation.total)}`}><i style={{ width: `${avance}%` }} /></div>
                                <dl className="uc-resumen">
                                    <div><dt>Recibido</dt><dd>{formatCurrency(gross)}</dd></div>
                                    {withheld > 0 && <><div><dt>Retenido</dt><dd>{formatCurrency(withheld)}</dd></div><div><dt>Neto recibido</dt><dd>{formatCurrency(net)}</dd></div></>}
                                </dl>
                                {payments.length
                                    ? <ul className="uc-lista">{payments.map((p) => <Pago key={p.id} p={p} onEliminar={setPorEliminar} />)}</ul>
                                    : <p className="uc-sinpagos">Todavía no hay pagos de esta cotización.</p>}
                                <button type="button" className="bot bot-suave" onClick={() => setIsPaymentModalOpen(true)}><Plus aria-hidden="true" />Registrar pago</button>
                            </div>
                        </section>
                    </div>
                </div>
            </article>

            {isPaymentModalOpen && <PaymentModal quotationId={id} pendiente={pending} onClose={() => setIsPaymentModalOpen(false)} onSuccess={recargar} />}
            {porEliminar && (
                <ConfirmarBorrado titulo="¿Eliminar este pago?" texto={`Se borra el registro de ${formatCurrency(porEliminar.amount)} del ${fechaCorta(porEliminar.receivedDate)}.`}
                    onConfirmar={handleDeletePayment} onCerrar={() => setPorEliminar(null)} />
            )}
        </div>
    );
}
