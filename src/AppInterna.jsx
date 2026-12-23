import { Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Login from "./pages/Login";
import ResetPassword from "./pages/ResetPassword";
import VerifyEmail from "./pages/VerifyEmail";
import Layout from "./components/Layout";
import Dashboard from "./pages/Dashboard";
import Clients from "./pages/Clients";
import Quotations from "./pages/Quotations";
import QuotationForm from "./pages/QuotationForm";
import QuotationDetails from "./pages/QuotationDetails";
import Requests from "./pages/Requests";
import RequestDetails from "./pages/RequestDetails";
import RequestStaffDetails from "./pages/RequestStaffDetails";
import Warranties from "./pages/Warranties";
import WarrantyProjectForm from "./pages/WarrantyProjectForm";
import WarrantyProjectDetails from "./pages/WarrantyProjectDetails";
import AdminPage from "./pages/AdminPage";
import ForbiddenPage from "./pages/ForbiddenPage";
import ProfilePage from "./pages/ProfilePage";
import Bitacora from "./pages/Bitacora";
import BitacoraDetail from "./pages/BitacoraDetail";
import BitacoraPendientes from "./pages/BitacoraPendientes";
import PortalLayout from "./components/portal/PortalLayout";
import PortalHome from "./pages/portal/PortalHome";
import PortalBitacora from "./pages/portal/PortalBitacora";
import PortalSolicitudes from "./pages/portal/PortalSolicitudes";
import PortalPerfil from "./pages/portal/PortalPerfil";
import AdminActividad from "./pages/AdminActividad";

// (Guard): Si no hay usuario, manda Login
function PrivateRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="h-screen flex items-center justify-center">Cargando...</div>;
  return user ? children : <Navigate to="/login" />;
}

// 2. Guard de Admin: Si no es ADMIN, manda al 403
function AdminRoute({ children }) {
  const { user } = useAuth(); // Asumiendo que useAuth ya trae el .role desde el syncUser

  if (user?.role !== 'ADMIN') {
    return <Navigate to="/403" replace />;
  }
  return children;
}

// Guard de equipo interno: cotizaciones/clientes/dashboard son solo para
// colaboradores (ADMIN/USER). Una cuenta CLIENT que intente entrar se manda
// a la bienvenida de su portal, no al 403 (no es un error, es que no le aplica).
function StaffRoute({ children }) {
  const { user } = useAuth();
  if (user?.role === 'CLIENT') {
    return <Navigate to="/app" replace />;
  }
  return children;
}

// Estructura de "/app": el equipo usa la de siempre (barra lateral + encabezado); una cuenta CLIENT usa
// el portal del cliente (bienvenida sin barra lateral; Bitácora y Solicitudes con barra simple).
function AppShell() {
  const { user } = useAuth();
  return user?.role === 'CLIENT' ? <PortalLayout /> : <Layout />;
}

// El índice de "/app" depende del tipo de cuenta: colaboradores ven el
// Dashboard; clientes, la bienvenida de su portal.
function HomeRoute() {
  const { user } = useAuth();
  if (user?.role === 'CLIENT') {
    return <PortalHome />;
  }
  return <Dashboard />;
}

// Bitácora: el equipo ve el módulo interno; un CLIENT ve SOLO la de su empresa, para ver y descargar
// (el servidor decide la empresa con la sesión: /api/portal/bitacora).
function BitacoraRoute() {
  const { user } = useAuth();
  return user?.role === 'CLIENT' ? <PortalBitacora /> : <Bitacora />;
}

// Solicitudes: el equipo conserva su pantalla; un CLIENT ve la de su portal.
function RequestsRoute() {
  const { user } = useAuth();
  return user?.role === 'CLIENT' ? <PortalSolicitudes /> : <Requests />;
}

// Una solicitud: el CLIENT conserva su vista del portal; el equipo ve la rediseñada.
function RequestRoute() {
  const { user } = useAuth();
  return user?.role === 'CLIENT' ? <RequestDetails /> : <RequestStaffDetails />;
}

// Mi perfil: el CLIENT conserva su vista; el equipo ve la rediseñada.
function ProfileRoute() {
  const { user } = useAuth();
  return user?.role === 'CLIENT' ? <PortalPerfil /> : <ProfilePage />;
}

// Todo lo que no es la portada: acceso, portal y plataforma. App.jsx lo carga aparte.
export default function AppInterna() {
  return (
    <AuthProvider>
      <Routes>
        {/* Rutas Públicas */}
        <Route path="/login" element={<Login />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="/403" element={<ForbiddenPage />} />

        {/* Rutas Protegidas por Login */}
        <Route path="/app" element={
          <PrivateRoute>
            <AppShell />
          </PrivateRoute>
        }>
          {/* Páginas internas */}
          <Route index element={<HomeRoute />} />
          <Route path="clients" element={<StaffRoute><Clients /></StaffRoute>} />
          <Route path="quotations" element={<StaffRoute><Quotations /></StaffRoute>} />
          <Route path="quotations/new" element={<StaffRoute><QuotationForm /></StaffRoute>} />
          <Route path="quotations/edit/:id" element={<StaffRoute><QuotationForm /></StaffRoute>} />
          <Route path="quotations/:id" element={<StaffRoute><QuotationDetails /></StaffRoute>} />
          {/* Garantías: módulo interno, un CLIENT que entre por URL directa
              se va a sus solicitudes (mismo StaffRoute que clientes/cotizaciones) */}
          <Route path="warranties" element={<StaffRoute><Warranties /></StaffRoute>} />
          <Route path="warranties/new" element={<StaffRoute><WarrantyProjectForm /></StaffRoute>} />
          <Route path="warranties/edit/:id" element={<StaffRoute><WarrantyProjectForm /></StaffRoute>} />
          <Route path="warranties/:id" element={<StaffRoute><WarrantyProjectDetails /></StaffRoute>} />
          {/* Bitácora: interna para el equipo; para un CLIENT, la vista de solo lectura de su empresa.
              Pendientes y detalle interno siguen cerrados al CLIENT (y el servidor les responde 403). */}
          <Route path="bitacora" element={<BitacoraRoute />} />
          <Route path="bitacora/pendientes" element={<StaffRoute><BitacoraPendientes /></StaffRoute>} />
          <Route path="bitacora/:id" element={<StaffRoute><BitacoraDetail /></StaffRoute>} />
          <Route path="requests" element={<RequestsRoute />} />
          <Route path="requests/:id" element={<RequestRoute />} />
          <Route path="profile" element={<ProfileRoute />} />

          {/* RUTA PROTEGIDA POR ROL ADMIN */}
          <Route path="admin" element={
            <AdminRoute>
              <AdminPage />
            </AdminRoute>
          } />
          {/* Registro interno de actividad del portal del cliente: solo ADMIN, solo lectura */}
          <Route path="admin/actividad" element={
            <AdminRoute>
              <AdminActividad />
            </AdminRoute>
          } />

        </Route>
        {/* Catch-all: si escribe cualquier cosa dentro de la app, al dashboard/portal */}
        <Route path="*" element={<Navigate to="/app" />} />
      </Routes>
    </AuthProvider>
  );
}