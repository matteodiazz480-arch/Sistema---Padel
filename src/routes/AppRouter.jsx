import { Routes, Route, Navigate } from 'react-router-dom';
import ClientLayout from '../layouts/ClientLayout';
import AdminLayout from '../layouts/AdminLayout';
import HomePage from '../pages/client/HomePage';
import DashboardPage from '../pages/admin/DashboardPage';
import BookingsPage from '../pages/admin/BookingsPage';
import SchedulePage from '../pages/admin/SchedulePage';
import IngresosPage from '../pages/admin/IngresosPage';
import GastosPage from '../pages/admin/GastosPage';
import ConfigPage from '../pages/admin/ConfigPage';

export default function AppRouter() {
  return (
    <Routes>
      {/* Client */}
      <Route element={<ClientLayout />}>
        <Route path="/" element={<HomePage />} />
      </Route>

      {/* Admin */}
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<DashboardPage />} />
        <Route path="reservas" element={<BookingsPage />} />
        <Route path="horarios" element={<SchedulePage />} />
        <Route path="ingresos" element={<IngresosPage />} />
        <Route path="gastos" element={<GastosPage />} />
        <Route path="configuracion" element={<ConfigPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
