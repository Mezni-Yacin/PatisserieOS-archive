import { lazy } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTenant } from '../context/TenantContext';

const AdminDashboard = lazy(() =>
  import('./AdminPages').then((pages) => ({
    default: pages.AdminDashboard,
  }))
);
const BusinessOwnerDashboard = lazy(() =>
  import('./BusinessOwnerPages').then((pages) => ({
    default: pages.BusinessOwnerDashboard,
  }))
);
const CashierDashboard = lazy(() =>
  import('./CashierPages').then((pages) => ({
    default: pages.CashierDashboard,
  }))
);
const CustomerDashboard = lazy(() =>
  import('./CustomerPages').then((pages) => ({
    default: pages.CustomerDashboard,
  }))
);
const DeliveryPersonnelDashboard = lazy(() =>
  import('./DeliveryPersonnelPages').then((pages) => ({
    default: pages.DeliveryPersonnelDashboard,
  }))
);
const InventoryManagerDashboard = lazy(() =>
  import('./InventoryManagerPages').then((pages) => ({
    default: pages.InventoryManagerDashboard,
  }))
);
const PastryChefDashboard = lazy(() =>
  import('./PastryChefPages').then((pages) => ({
    default: pages.PastryChefDashboard,
  }))
);
const StoreManagerDashboard = lazy(() =>
  import('./StoreManagerPages').then((pages) => ({
    default: pages.StoreManagerDashboard,
  }))
);

export default function Dashboard() {
  const { user, signOut } = useAuth();
  const { currentTenant, clearTenant } = useTenant();
  const isBusinessOwner = user?.roles?.some(
    (role) =>
      role.code === 'BUSINESS_OWNER' &&
      (!role.tenant_slug || role.tenant_slug === currentTenant?.slug)
  );
  const isAdmin = user?.roles?.some(
    (role) =>
      role.code === 'ADMIN' &&
      (!role.tenant_slug || role.tenant_slug === currentTenant?.slug)
  );
  const isCashier = user?.roles?.some(
    (role) =>
      role.code === 'CASHIER' &&
      role.branch_id &&
      (!role.tenant_slug || role.tenant_slug === currentTenant?.slug)
  );
  const isCustomer = user?.roles?.some(
    (role) =>
      role.code === 'CUSTOMER' &&
      (!role.tenant_slug || role.tenant_slug === currentTenant?.slug)
  );
  const isDeliveryPersonnel = user?.roles?.some(
    (role) =>
      role.code === 'DELIVERY_PERSONNEL' &&
      role.branch_id &&
      (!role.tenant_slug || role.tenant_slug === currentTenant?.slug)
  );
  const isInventoryManager = user?.roles?.some(
    (role) =>
      role.code === 'INVENTORY_MANAGER' &&
      (!role.tenant_slug || role.tenant_slug === currentTenant?.slug)
  );
  const isPastryChef = user?.roles?.some(
    (role) =>
      role.code === 'PASTRY_CHEF' &&
      role.branch_id &&
      (!role.tenant_slug || role.tenant_slug === currentTenant?.slug)
  );
  const isStoreManager = user?.roles?.some(
    (role) =>
      role.code === 'STORE_MANAGER' &&
      role.branch_id &&
      (!role.tenant_slug || role.tenant_slug === currentTenant?.slug)
  );

  if (isAdmin) return <AdminDashboard />;
  if (isBusinessOwner) return <BusinessOwnerDashboard />;
  if (isStoreManager) return <StoreManagerDashboard />;
  if (isPastryChef) return <PastryChefDashboard />;
  if (isInventoryManager) return <InventoryManagerDashboard />;
  if (isCashier) return <CashierDashboard />;
  if (isDeliveryPersonnel) return <DeliveryPersonnelDashboard />;
  if (isCustomer) return <CustomerDashboard />;

  const handleLogout = () => {
    clearTenant();
    signOut();
  };

  return (
    <div className="auth-card" style={{ maxWidth: 600 }}>
      <div className="auth-logo">
        <span>🧁</span> PatisserieOS
      </div>
      <h1 className="auth-title">Tableau de bord</h1>
      <p className="auth-subtitle">
        {currentTenant?.name || 'Entreprise non sélectionnée'}
      </p>

      <div style={{ padding: 16, background: 'rgba(139,94,69,0.08)', borderRadius: 12, marginBottom: 20 }}>
        <div><strong>Utilisateur :</strong> {user?.full_name}</div>
        <div><strong>Email :</strong> {user?.email}</div>
        <div><strong>Tenant :</strong> {currentTenant?.name} ({currentTenant?.slug})</div>
      </div>

      <button className="auth-btn" onClick={handleLogout}>
        Se déconnecter
      </button>
    </div>
  );
}