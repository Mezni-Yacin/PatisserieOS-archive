import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { TenantProvider, useTenant } from './context/TenantContext';
import AppLayout from './components/layout/AppLayout';
import AuthLayout from './components/AuthLayout';
import Dashboard from './pages/Dashboard';
import SuperAdminDashboard from './pages/SuperAdminDashboard';
import TenantsManagement from './pages/TenantsManagement';
import StoreManagement from './pages/StoreManagement';
import BranchesManagement from './pages/BranchesManagement';
import DeliveryZonesManagement from './pages/DeliveryZonesManagement';
import UsersManagement from './pages/UsersManagement';
import EmployeesManagement from './pages/EmployeesManagement';
import RolesManagement from './pages/RolesManagement';
import PermissionsManagement from './pages/PermissionsManagement';
import RoleAssignmentsManagement from './pages/RoleAssignmentsManagement';
import UserOverridesManagement from './pages/UserOverridesManagement';
import PlansManagement from './pages/PlansManagement';
import SubscriptionsManagement from './pages/SubscriptionsManagement';
import AccountSettings from './pages/AccountSettings';

const loadAdminPage = (name) =>
  import('./pages/SuperAdminPages').then((pages) => ({ default: pages[name] }));
const BusinessOwnerModulePage = lazy(() =>
  import('./pages/BusinessOwnerPages').then((pages) => ({
    default: pages.BusinessOwnerModulePage,
  }))
);
const CashierModulePage = lazy(() =>
  import('./pages/CashierPages').then((pages) => ({
    default: pages.CashierModulePage,
  }))
);
const CustomerModulePage = lazy(() =>
  import('./pages/CustomerPages').then((pages) => ({
    default: pages.CustomerModulePage,
  }))
);
const DeliveryPersonnelModulePage = lazy(() =>
  import('./pages/DeliveryPersonnelPages').then((pages) => ({
    default: pages.DeliveryPersonnelModulePage,
  }))
);
const InventoryManagerModulePage = lazy(() =>
  import('./pages/BusinessOwnerPages').then((pages) => ({
    default: pages.InventoryManagerModulePage,
  }))
);
const PastryChefModulePage = lazy(() =>
  import('./pages/PastryChefPages').then((pages) => ({
    default: pages.PastryChefModulePage,
  }))
);
const StoreManagerModulePage = lazy(() =>
  import('./pages/StoreManagerPages').then((pages) => ({
    default: pages.StoreManagerModulePage,
  }))
);
const HomePage = lazy(() => import('./pages/HomePage'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const VerifyEmail = lazy(() => import('./pages/VerifyEmail'));
const SelectTenant = lazy(() => import('./pages/SelectTenant'));
const AdminModulePage = lazy(() =>
  import('./pages/AdminPages').then((pages) => ({
    default: pages.AdminModulePage,
  }))
);
const AuditLogsManagement = lazy(() => loadAdminPage('AuditLogsManagement'));
const BusinessOwnersManagement = lazy(() => loadAdminPage('BusinessOwnersManagement'));
const GlobalAnalyticsManagement = lazy(() => loadAdminPage('GlobalAnalyticsManagement'));
const PlatformAnnouncementsManagement = lazy(() => loadAdminPage('PlatformAnnouncementsManagement'));
const PlatformInvoicesManagement = lazy(() => loadAdminPage('PlatformInvoicesManagement'));
const PlatformModulesManagement = lazy(() => loadAdminPage('PlatformModulesManagement'));
const PlatformPaymentsManagement = lazy(() => loadAdminPage('PlatformPaymentsManagement'));
const PlatformSettingsManagement = lazy(() => loadAdminPage('PlatformSettingsManagement'));
const PlatformSupportManagement = lazy(() => loadAdminPage('PlatformSupportManagement'));
const TenantDetailsManagement = lazy(() => loadAdminPage('TenantDetailsManagement'));

// ---------------------------------------------------------------------------
//  Guards
// ---------------------------------------------------------------------------
function PlatformAdminRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <p style={{ padding: 40 }}>Chargement...</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (!user.is_platform_admin) return <Navigate to="/dashboard" replace />;
  return children;
}

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <p style={{ padding: 40 }}>Chargement...</p>;
  return user ? children : <Navigate to="/login" replace />;
}

function TenantRoute({ children }) {
  const { currentTenant, loading } = useTenant();
  const { user, loading: authLoading } = useAuth();
  if (authLoading || loading) return <p style={{ padding: 40 }}>Chargement...</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (!currentTenant) return <Navigate to="/select-tenant" replace />;
  return children;
}

/**
 * Route partagée entre super admin et tenant :
 *  - Super admin → accès direct
 *  - Tenant → nécessite un tenant sélectionné
 */
function SharedRoute({ children }) {
  const { user, loading: authLoading } = useAuth();
  const { currentTenant, loading: tenantLoading } = useTenant();

  if (authLoading || tenantLoading) return <p style={{ padding: 40 }}>Chargement...</p>;
  if (!user) return <Navigate to="/login" replace />;

  // Super admin : pas besoin de tenant
  if (user.is_platform_admin) return children;

  // Tenant : besoin d'un tenant
  if (!currentTenant) return <Navigate to="/select-tenant" replace />;
  return children;
}

function BusinessOwnerRoute({ children }) {
  const { user } = useAuth();
  const { currentTenant } = useTenant();
  const isBusinessOwner = user?.roles?.some(
    (role) =>
      role.code === 'BUSINESS_OWNER' &&
      (!role.tenant_slug || role.tenant_slug === currentTenant?.slug)
  );
  return isBusinessOwner ? children : <Navigate to="/dashboard" replace />;
}

function AdminRoute({ children }) {
  const { user } = useAuth();
  const { currentTenant } = useTenant();
  const isAdmin = user?.roles?.some(
    (role) =>
      role.code === 'ADMIN' &&
      (!role.tenant_slug || role.tenant_slug === currentTenant?.slug)
  );
  return isAdmin ? children : <Navigate to="/dashboard" replace />;
}

function CashierRoute({ children }) {
  const { user } = useAuth();
  const { currentTenant } = useTenant();
  const isCashier = user?.roles?.some(
    (role) =>
      role.code === 'CASHIER' &&
      role.branch_id &&
      (!role.tenant_slug || role.tenant_slug === currentTenant?.slug)
  );
  return isCashier ? children : <Navigate to="/dashboard" replace />;
}

function CustomerRoute({ children }) {
  const { user } = useAuth();
  const { currentTenant } = useTenant();
  const isCustomer = user?.roles?.some(
    (role) =>
      role.code === 'CUSTOMER' &&
      (!role.tenant_slug || role.tenant_slug === currentTenant?.slug)
  );
  return isCustomer ? children : <Navigate to="/dashboard" replace />;
}

function DeliveryPersonnelRoute({ children }) {
  const { user } = useAuth();
  const { currentTenant } = useTenant();
  const isDeliveryPersonnel = user?.roles?.some(
    (role) =>
      role.code === 'DELIVERY_PERSONNEL' &&
      role.branch_id &&
      (!role.tenant_slug || role.tenant_slug === currentTenant?.slug)
  );
  return isDeliveryPersonnel ? children : <Navigate to="/dashboard" replace />;
}

function InventoryManagerRoute({ children }) {
  const { user } = useAuth();
  const { currentTenant } = useTenant();
  const isInventoryManager = user?.roles?.some(
    (role) =>
      role.code === 'INVENTORY_MANAGER' &&
      (!role.tenant_slug || role.tenant_slug === currentTenant?.slug)
  );
  return isInventoryManager ? children : <Navigate to="/dashboard" replace />;
}

function PastryChefRoute({ children }) {
  const { user } = useAuth();
  const { currentTenant } = useTenant();
  const isPastryChef = user?.roles?.some(
    (role) =>
      role.code === 'PASTRY_CHEF' &&
      role.branch_id &&
      (!role.tenant_slug || role.tenant_slug === currentTenant?.slug)
  );
  return isPastryChef ? children : <Navigate to="/dashboard" replace />;
}

function StoreManagerRoute({ children }) {
  const { user } = useAuth();
  const { currentTenant } = useTenant();
  const isStoreManager = user?.roles?.some(
    (role) =>
      role.code === 'STORE_MANAGER' &&
      role.branch_id &&
      (!role.tenant_slug || role.tenant_slug === currentTenant?.slug)
  );
  return isStoreManager ? children : <Navigate to="/dashboard" replace />;
}

/**
 * Route racine : redirige intelligemment selon l'état de connexion.
 */
function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <p style={{ padding: 40 }}>Chargement...</p>;
  if (!user) return <HomePage />;
  if (user.is_platform_admin) {
    return <Navigate to="/super-admin-dashboard" replace />;
  }
  return <Navigate to="/dashboard" replace />;
}

// ---------------------------------------------------------------------------
//  Application
// ---------------------------------------------------------------------------
export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <TenantProvider>
          <Suspense fallback={<p style={{ padding: 40 }}>Chargement de l’interface…</p>}>
          <Routes>
            {/* Route racine */}
            <Route path="/" element={<RootRedirect />} />

            {/* Routes publiques */}
            <Route
              path="/login"
              element={
                <AuthLayout>
                  <Login />
                </AuthLayout>
              }
            />
            <Route
              path="/register"
              element={
                <AuthLayout>
                  <Register />
                </AuthLayout>
              }
            />
            <Route
              path="/forgot-password"
              element={
                <AuthLayout>
                  <ForgotPassword />
                </AuthLayout>
              }
            />
            <Route
              path="/reset-password/:uid/:token/"
              element={
                <AuthLayout>
                  <ResetPassword />
                </AuthLayout>
              }
            />
            <Route
              path="/verify-email"
              element={
                <AuthLayout>
                  <VerifyEmail />
                </AuthLayout>
              }
            />
            <Route
              path="/verify-email/:token/"
              element={
                <AuthLayout>
                  <VerifyEmail />
                </AuthLayout>
              }
            />

            {/* Sélection de tenant */}
            <Route
              path="/select-tenant"
              element={
                <ProtectedRoute>
                  <AuthLayout>
                    <SelectTenant />
                  </AuthLayout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <AccountSettings />
                  </AppLayout>
                </ProtectedRoute>
              }
            />

            {/* Dashboard super admin */}
            <Route
              path="/super-admin-dashboard"
              element={
                <PlatformAdminRoute>
                  <AppLayout>
                    <SuperAdminDashboard />
                  </AppLayout>
                </PlatformAdminRoute>
              }
            />

            {/* Dashboard tenant */}
            <Route
              path="/dashboard"
              element={
                <TenantRoute>
                  <AppLayout>
                    <Dashboard />
                  </AppLayout>
                </TenantRoute>
              }
            />

            {/* SaaS — super admin uniquement */}
            <Route
              path="/tenants"
              element={
                <PlatformAdminRoute>
                  <AppLayout>
                    <TenantsManagement />
                  </AppLayout>
                </PlatformAdminRoute>
              }
            />
            <Route
              path="/tenants/:tenantId"
              element={
                <PlatformAdminRoute>
                  <AppLayout>
                    <TenantDetailsManagement />
                  </AppLayout>
                </PlatformAdminRoute>
              }
            />
            <Route
              path="/owners"
              element={
                <PlatformAdminRoute>
                  <AppLayout>
                    <BusinessOwnersManagement />
                  </AppLayout>
                </PlatformAdminRoute>
              }
            />
            <Route
              path="/plans"
              element={
                <PlatformAdminRoute>
                  <AppLayout>
                    <PlansManagement />
                  </AppLayout>
                </PlatformAdminRoute>
              }
            />
            <Route
              path="/payments"
              element={
                <PlatformAdminRoute>
                  <AppLayout>
                    <PlatformPaymentsManagement />
                  </AppLayout>
                </PlatformAdminRoute>
              }
            />
            <Route
              path="/saas-invoices"
              element={
                <PlatformAdminRoute>
                  <AppLayout>
                    <PlatformInvoicesManagement />
                  </AppLayout>
                </PlatformAdminRoute>
              }
            />
            <Route
              path="/modules"
              element={
                <PlatformAdminRoute>
                  <AppLayout>
                    <PlatformModulesManagement />
                  </AppLayout>
                </PlatformAdminRoute>
              }
            />
            <Route
              path="/support"
              element={
                <PlatformAdminRoute>
                  <AppLayout>
                    <PlatformSupportManagement />
                  </AppLayout>
                </PlatformAdminRoute>
              }
            />
            <Route
              path="/announcements"
              element={
                <PlatformAdminRoute>
                  <AppLayout>
                    <PlatformAnnouncementsManagement />
                  </AppLayout>
                </PlatformAdminRoute>
              }
            />
            <Route
              path="/platform-settings"
              element={
                <PlatformAdminRoute>
                  <AppLayout>
                    <PlatformSettingsManagement />
                  </AppLayout>
                </PlatformAdminRoute>
              }
            />
            <Route
              path="/analytics"
              element={
                <PlatformAdminRoute>
                  <AppLayout>
                    <GlobalAnalyticsManagement />
                  </AppLayout>
                </PlatformAdminRoute>
              }
            />
            <Route
              path="/audit"
              element={
                <PlatformAdminRoute>
                  <AppLayout>
                    <AuditLogsManagement />
                  </AppLayout>
                </PlatformAdminRoute>
              }
            />
            <Route
              path="/subscriptions"
              element={
                <PlatformAdminRoute>
                  <AppLayout>
                    <SubscriptionsManagement />
                  </AppLayout>
                </PlatformAdminRoute>
              }
            />
            <Route
              path="/owner/:module"
              element={
                <TenantRoute>
                  <BusinessOwnerRoute>
                    <AppLayout>
                      <BusinessOwnerModulePage />
                    </AppLayout>
                  </BusinessOwnerRoute>
                </TenantRoute>
              }
            />
            <Route
              path="/admin/:module"
              element={
                <TenantRoute>
                  <AdminRoute>
                    <AppLayout>
                      <AdminModulePage />
                    </AppLayout>
                  </AdminRoute>
                </TenantRoute>
              }
            />
            <Route
              path="/cashier/:module"
              element={
                <TenantRoute>
                  <CashierRoute>
                    <AppLayout>
                      <CashierModulePage />
                    </AppLayout>
                  </CashierRoute>
                </TenantRoute>
              }
            />
            <Route
              path="/customer/:module"
              element={
                <TenantRoute>
                  <CustomerRoute>
                    <AppLayout>
                      <CustomerModulePage />
                    </AppLayout>
                  </CustomerRoute>
                </TenantRoute>
              }
            />
            <Route
              path="/delivery/:module"
              element={
                <TenantRoute>
                  <DeliveryPersonnelRoute>
                    <AppLayout>
                      <DeliveryPersonnelModulePage />
                    </AppLayout>
                  </DeliveryPersonnelRoute>
                </TenantRoute>
              }
            />
            <Route
              path="/inventory/:module"
              element={
                <TenantRoute>
                  <InventoryManagerRoute>
                    <AppLayout>
                      <InventoryManagerModulePage />
                    </AppLayout>
                  </InventoryManagerRoute>
                </TenantRoute>
              }
            />
            <Route
              path="/chef/:module"
              element={
                <TenantRoute>
                  <PastryChefRoute>
                    <AppLayout>
                      <PastryChefModulePage />
                    </AppLayout>
                  </PastryChefRoute>
                </TenantRoute>
              }
            />
            <Route
              path="/store-manager/:module"
              element={
                <TenantRoute>
                  <StoreManagerRoute>
                    <AppLayout>
                      <StoreManagerModulePage />
                    </AppLayout>
                  </StoreManagerRoute>
                </TenantRoute>
              }
            />

            {/* Opérations — tenant */}
            <Route
              path="/branches"
              element={
                <SharedRoute>
                  <AppLayout>
                    <BranchesManagement />
                  </AppLayout>
                </SharedRoute>
              }
            />
            <Route
              path="/delivery-zones"
              element={
                <TenantRoute>
                  <AppLayout>
                    <DeliveryZonesManagement />
                  </AppLayout>
                </TenantRoute>
              }
            />
            <Route
              path="/store"
              element={
                <TenantRoute>
                  <AppLayout>
                    <StoreManagement />
                  </AppLayout>
                </TenantRoute>
              }
            />

            {/* CRM & Admin — partagé (super admin + tenant) */}
            <Route
              path="/users"
              element={
                <SharedRoute>
                  <AppLayout>
                    <UsersManagement />
                  </AppLayout>
                </SharedRoute>
              }
            />
            <Route
              path="/employees"
              element={
                <TenantRoute>
                  <AppLayout>
                    <EmployeesManagement />
                  </AppLayout>
                </TenantRoute>
              }
            />
            <Route
              path="/roles"
              element={
                <SharedRoute>
                  <AppLayout>
                    <RolesManagement />
                  </AppLayout>
                </SharedRoute>
              }
            />
            <Route
              path="/permissions"
              element={
                <SharedRoute>
                  <AppLayout>
                    <PermissionsManagement />
                  </AppLayout>
                </SharedRoute>
              }
            />
            <Route
              path="/role-assignments"
              element={
                <SharedRoute>
                  <AppLayout>
                    <RoleAssignmentsManagement />
                  </AppLayout>
                </SharedRoute>
              }
            />
            <Route
              path="/user-overrides"
              element={
                <SharedRoute>
                  <AppLayout>
                    <UserOverridesManagement />
                  </AppLayout>
                </SharedRoute>
              }
            />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </Suspense>
        </TenantProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}