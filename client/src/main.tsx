import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import './index.css';
import { AuthProvider, useAuth } from './lib/auth';
import { SchoolProvider } from './lib/school';
import { AdminLayout, ParentLayout, PublicLayout } from './components/Layouts';
import { Spinner, Alert } from './components/ui';
import Home from './pages/Home';
import { Forgot, Login, Privacy, Register, Reset } from './pages/Auth';
import { ApplicationDetail, Applications, Children, NewApplication, ParentHome } from './pages/parent/Parent';
import { AdminApplications, Audit, Classes, Dashboard, News, Notifications, Schools, Students, UsersPage, Years } from './pages/admin/Admin';
import { t } from './i18n';

function Guard({ staff, children }: { staff: boolean; children: React.ReactNode }) {
  const { me, loading, isStaff, can } = useAuth(); const loc = useLocation();
  if (loading) return <Spinner />;
  if (!me) return <Navigate to="/connexion" state={{ from: loc.pathname }} replace />;
  if (staff !== isStaff) return <Navigate to={isStaff ? '/admin' : '/parent'} replace />;
  return <>{children}</>;
}
/** Redirige vers la première page autorisée de l'administration (ex. un comptable n'a pas « Inscriptions »). */
function Perm({ perm, children }: { perm: string; children: React.ReactNode }) {
  const { can } = useAuth();
  return can(perm) ? <>{children}</> : <div className="p-4"><Alert>{t('err.forbidden')}</Alert></div>;
}
const P = (perm: string, el: React.ReactNode) => <Perm perm={perm}>{el}</Perm>;

function AdminIndex() {
  const { can } = useAuth();
  return can('students.read') ? <Dashboard /> : <Navigate to="/admin/notifications" replace />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route index element={<Home />} />
            <Route path="connexion" element={<Login />} />
            <Route path="inscription" element={<Register />} />
            <Route path="mot-de-passe-oublie" element={<Forgot />} />
            <Route path="reinitialiser" element={<Reset />} />
            <Route path="confidentialite" element={<Privacy />} />
          </Route>
          <Route path="parent" element={<Guard staff={false}><ParentLayout /></Guard>}>
            <Route index element={<ParentHome />} />
            <Route path="enfants" element={<Children />} />
            <Route path="inscriptions" element={<Applications />} />
            <Route path="inscriptions/nouvelle" element={<NewApplication />} />
            <Route path="inscriptions/:id" element={<ApplicationDetail />} />
            <Route path="notifications" element={<Notifications />} />
          </Route>
          <Route path="admin" element={<Guard staff><SchoolProvider><AdminLayout /></SchoolProvider></Guard>}>
            <Route index element={<AdminIndex />} />
            <Route path="inscriptions" element={P('applications.review', <AdminApplications />)} />
            <Route path="eleves" element={P('students.read', <Students />)} />
            <Route path="classes" element={P('structure.manage', <Classes />)} />
            <Route path="annees" element={P('structure.manage', <Years />)} />
            <Route path="etablissements" element={<Schools />} />
            <Route path="utilisateurs" element={P('users.manage', <UsersPage />)} />
            <Route path="actualites" element={P('content.manage', <News />)} />
            <Route path="notifications" element={<Notifications />} />
            <Route path="audit" element={P('audit.read', <Audit />)} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
