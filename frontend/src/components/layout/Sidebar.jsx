import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTenant } from '../../context/TenantContext';

// ---------------------------------------------------------------------------
//  Navigation Super Admin (plateforme)
// ---------------------------------------------------------------------------
const NAV_SUPER_ADMIN = [
  {
    section: 'Pilotage',
    items: [
      { to: '/super-admin-dashboard', label: 'Vue d’ensemble', icon: '◫' },
      { to: '/analytics', label: 'Statistiques globales', icon: '⌁' },
    ],
  },
  {
    section: 'Entreprises',
    items: [
      { to: '/tenants', label: 'Entreprises', icon: '▦' },
      { to: '/branches', label: 'Succursales', icon: '⌂' },
      { to: '/owners', label: 'Propriétaires', icon: '♙' },
      { to: '/users', label: 'Utilisateurs', icon: '♧' },
    ],
  },
  {
    section: 'Revenus SaaS',
    items: [
      { to: '/plans', label: 'Plans tarifaires', icon: '◇' },
      { to: '/subscriptions', label: 'Abonnements', icon: '⟳' },
      { to: '/payments', label: 'Paiements', icon: '↗' },
      { to: '/saas-invoices', label: 'Facturation', icon: '▤' },
      { to: '/modules', label: 'Modules SaaS', icon: '◈' },
    ],
  },
  {
    section: 'Relation clients',
    items: [
      { to: '/support', label: 'Support', icon: '◌' },
      { to: '/announcements', label: 'Annonces', icon: '◉' },
    ],
  },
  {
    section: 'Sécurité',
    items: [
      { to: '/roles', label: 'Rôles', icon: '♧' },
      { to: '/permissions', label: 'Permissions', icon: '⚿' },
      { to: '/role-assignments', label: 'Affectations', icon: '⛓' },
      { to: '/user-overrides', label: 'Accès personnalisés', icon: '⚙' },
      { to: '/audit', label: 'Journal d’audit', icon: '≡' },
    ],
  },
  {
    section: 'Configuration',
    items: [
      { to: '/platform-settings', label: 'Paramètres plateforme', icon: '⚙' },
      { to: '/profile', label: 'Profil Super Admin', icon: '♙' },
    ],
  },
];

// ---------------------------------------------------------------------------
//  Navigation Tenant (entreprise)
// ---------------------------------------------------------------------------
const NAV_TENANT = [
  {
    section: 'Principal',
    items: [
      { to: '/dashboard', label: 'Tableau de bord', icon: '📊' },
      { to: '/orders', label: 'Commandes', icon: '🧾' },
      { to: '/pos', label: 'Caisse POS', icon: '💰' },
    ],
  },
  {
    section: 'Catalogue',
    items: [
      { to: '/products', label: 'Produits', icon: '🧁' },
      { to: '/categories', label: 'Catégories', icon: '📂' },
      { to: '/ingredients', label: 'Ingrédients', icon: '🥛' },
    ],
  },
  {
    section: 'Opérations',
    items: [
      { to: '/branches', label: 'Succursales', icon: '🏬' },
      { to: '/delivery-zones', label: 'Zones de livraison', icon: '🚚' },
      { to: '/store', label: 'Boutique', icon: '🛍️' },
      { to: '/inventory', label: 'Stock', icon: '📦' },
    ],
  },
  {
    section: 'CRM',
    items: [
      { to: '/customers', label: 'Clients', icon: '🛍️' },
      { to: '/employees', label: 'Employés', icon: '👨‍🍳' },
      { to: '/users', label: 'Utilisateurs', icon: '👥' },
    ],
  },
  {
    section: 'Administration',
    items: [
      { to: '/roles', label: 'Rôles', icon: '📋' },
      { to: '/permissions', label: 'Permissions', icon: '🔑' },
      { to: '/role-assignments', label: 'Affectations', icon: '🔗' },
      { to: '/user-overrides', label: 'Accès personnalisés', icon: '⚙️' },
    ],
  },
  {
    section: 'Compte',
    items: [{ to: '/profile', label: 'Profil et paramètres', icon: '👤' }],
  },
];

const NAV_BUSINESS_OWNER = [
  {
    section: 'Pilotage',
    items: [
      { to: '/dashboard', label: 'Vue d’ensemble', icon: '◫' },
      { to: '/owner/analytics', label: 'Analyses', icon: '⌁' },
      { to: '/owner/reports', label: 'Rapports', icon: '▤' },
    ],
  },
  {
    section: 'Ventes',
    items: [
      { to: '/owner/orders', label: 'Commandes', icon: '▣' },
      { to: '/owner/carts', label: 'Paniers clients', icon: '▱' },
      { to: '/owner/pos', label: 'Ventes POS', icon: '↗' },
      { to: '/owner/cash', label: 'Caisses', icon: '▤' },
      { to: '/owner/cash-registers', label: 'Configuration des caisses', icon: '⚙' },
    ],
  },
  {
    section: 'Catalogue',
    items: [
      { to: '/owner/products', label: 'Produits', icon: '✦' },
      { to: '/owner/categories', label: 'Catégories', icon: '▦' },
      { to: '/owner/variants', label: 'Variantes', icon: '◇' },
      { to: '/owner/ingredients', label: 'Ingrédients', icon: '◌' },
      { to: '/owner/customizations', label: 'Personnalisation', icon: '⚙' },
    ],
  },
  {
    section: 'Opérations',
    items: [
      { to: '/branches', label: 'Succursales', icon: '⌂' },
      { to: '/delivery-zones', label: 'Zones de livraison', icon: '⌖' },
      { to: '/owner/deliveries', label: 'Livraisons', icon: '➜' },
      { to: '/owner/inventory', label: 'Stock', icon: '▤' },
      { to: '/owner/movements', label: 'Mouvements de stock', icon: '⟳' },
      { to: '/owner/recipes', label: 'Recettes', icon: '♨' },
      { to: '/owner/production', label: 'Production', icon: '⚒' },
      { to: '/owner/suppliers', label: 'Fournisseurs', icon: '♧' },
      { to: '/owner/purchases', label: 'Achats', icon: '▧' },
      { to: '/owner/purchase-items', label: 'Lignes d’achat', icon: '＋' },
      { to: '/store', label: 'Boutique en ligne', icon: '◉' },
    ],
  },
  {
    section: 'Clients et équipe',
    items: [
      { to: '/owner/customers', label: 'Clients', icon: '♙' },
      { to: '/employees', label: 'Employés', icon: '♟' },
      { to: '/users', label: 'Comptes utilisateurs', icon: '♧' },
    ],
  },
  {
    section: 'Développement',
    items: [
      { to: '/owner/promotions', label: 'Promotions', icon: '✧' },
      { to: '/owner/coupons', label: 'Codes promotionnels', icon: '⌑' },
      { to: '/owner/loyalty', label: 'Fidélité', icon: '♡' },
      { to: '/owner/loyalty-programs', label: 'Programme fidélité', icon: '✧' },
      { to: '/owner/loyalty-transactions', label: 'Historique fidélité', icon: '⟳' },
      { to: '/owner/qr', label: 'Codes QR', icon: '▦' },
      { to: '/owner/reviews', label: 'Avis clients', icon: '☆' },
      { to: '/owner/notifications', label: 'Notifications', icon: '◉' },
    ],
  },
  {
    section: 'Finances et assistance',
    items: [
      { to: '/owner/payments', label: 'Paiements', icon: '↗' },
      { to: '/owner/refunds', label: 'Remboursements', icon: '↩' },
      { to: '/owner/invoices', label: 'Factures', icon: '▤' },
      { to: '/owner/subscription', label: 'Abonnement', icon: '◇' },
      { to: '/owner/support', label: 'Support', icon: '◌' },
    ],
  },
  {
    section: 'Administration',
    items: [
      { to: '/roles', label: 'Rôles', icon: '♧' },
      { to: '/permissions', label: 'Permissions', icon: '⚿' },
      { to: '/role-assignments', label: 'Affectations', icon: '⛓' },
      { to: '/user-overrides', label: 'Accès personnalisés', icon: '⚙' },
      { to: '/owner/audit', label: 'Journal d’activité', icon: '≡' },
      { to: '/profile', label: 'Profil et sécurité', icon: '♙' },
    ],
  },
];

const NAV_ADMIN = NAV_BUSINESS_OWNER.map((group) => ({
  ...group,
  section: group.section === 'Clients et équipe' ? 'Clients et administration' : group.section,
  items: group.items.map((item) => ({
    ...item,
    to: item.to.startsWith('/owner/')
      ? item.to.replace('/owner/', '/admin/')
      : item.to,
  })),
}));

const NAV_CASHIER = [
  {
    section: 'Espace caisse',
    items: [
      { to: '/dashboard', label: 'Tableau de bord', icon: '◫' },
      { to: '/cashier/sales', label: 'Ventes POS', icon: '↗' },
      { to: '/cashier/orders', label: 'Commandes', icon: '▣' },
      { to: '/cashier/cash', label: 'Sessions de caisse', icon: '◷' },
      { to: '/cashier/registers', label: 'Caisses disponibles', icon: '▤' },
    ],
  },
  {
    section: 'Service client',
    items: [
      { to: '/cashier/customers', label: 'Clients', icon: '♙' },
      { to: '/cashier/products', label: 'Catalogue POS', icon: '✦' },
      { to: '/cashier/coupons', label: 'Codes promotionnels', icon: '⌑' },
      { to: '/cashier/loyalty', label: 'Fidélité clients', icon: '♡' },
    ],
  },
  {
    section: 'Compte',
    items: [{ to: '/profile', label: 'Profil et sécurité', icon: '♙' }],
  },
];

const NAV_CUSTOMER = [
  {
    section: 'Boutique',
    items: [
      { to: '/dashboard', label: 'Mon espace', icon: '◫' },
      { to: '/customer/catalog', label: 'Catalogue', icon: '✦' },
      { to: '/customer/cart', label: 'Mon panier', icon: '▱' },
      { to: '/customer/orders', label: 'Mes commandes', icon: '▣' },
    ],
  },
  {
    section: 'Mes avantages',
    items: [
      { to: '/customer/loyalty', label: 'Fidélité', icon: '♡' },
      { to: '/customer/reviews', label: 'Mes avis', icon: '☆' },
      { to: '/customer/support', label: 'Aide et support', icon: '◌' },
    ],
  },
  {
    section: 'Compte',
    items: [{ to: '/profile', label: 'Profil et sécurité', icon: '♙' }],
  },
];

const NAV_DELIVERY_PERSONNEL = [
  {
    section: 'Tournée',
    items: [
      { to: '/dashboard', label: 'Tableau de bord', icon: '◫' },
      { to: '/delivery/missions', label: 'Mes missions', icon: '➜' },
    ],
  },
  {
    section: 'Compte',
    items: [{ to: '/profile', label: 'Profil et sécurité', icon: '♙' }],
  },
];

const NAV_INVENTORY_MANAGER = [
  {
    section: 'Pilotage du stock',
    items: [
      { to: '/dashboard', label: 'Vue d’ensemble', icon: '◫' },
      { to: '/inventory/items', label: 'Stock par succursale', icon: '▤' },
      { to: '/inventory/movements', label: 'Mouvements', icon: '⟳' },
    ],
  },
  {
    section: 'Référentiels',
    items: [
      { to: '/inventory/ingredients', label: 'Ingrédients', icon: '✦' },
      { to: '/inventory/recipes', label: 'Recettes', icon: '♨' },
      { to: '/inventory/recipe-items', label: 'Composition des recettes', icon: '≡' },
      { to: '/inventory/production', label: 'Production', icon: '⚒' },
    ],
  },
  {
    section: 'Approvisionnement',
    items: [
      { to: '/inventory/suppliers', label: 'Fournisseurs', icon: '♧' },
      { to: '/inventory/purchases', label: 'Bons d’achat', icon: '▧' },
      { to: '/inventory/purchase-items', label: 'Lignes d’achat', icon: '＋' },
    ],
  },
  {
    section: 'Analyse',
    items: [
      { to: '/inventory/analytics', label: 'Analyses', icon: '⌁' },
      { to: '/inventory/reports', label: 'Rapports', icon: '▥' },
    ],
  },
  {
    section: 'Compte',
    items: [{ to: '/profile', label: 'Profil et sécurité', icon: '♙' }],
  },
];

const NAV_PASTRY_CHEF = [
  {
    section: 'Atelier',
    items: [
      { to: '/dashboard', label: 'Tableau de bord', icon: '◫' },
      { to: '/chef/production', label: 'Ordres de production', icon: '⚒' },
    ],
  },
  {
    section: 'Référentiels',
    items: [
      { to: '/chef/products', label: 'Produits', icon: '✦' },
      { to: '/chef/variants', label: 'Variantes', icon: '◇' },
      { to: '/chef/ingredients', label: 'Ingrédients', icon: '◌' },
      { to: '/chef/recipes', label: 'Recettes', icon: '♨' },
      { to: '/chef/stock', label: 'Stock', icon: '▤' },
    ],
  },
  {
    section: 'Compte',
    items: [{ to: '/profile', label: 'Profil et sécurité', icon: '♙' }],
  },
];

const NAV_STORE_MANAGER = [
  {
    section: 'Pilotage de la succursale',
    items: [
      { to: '/dashboard', label: 'Vue d’ensemble', icon: '◫' },
      { to: '/store-manager/branches', label: 'Ma succursale', icon: '⌂' },
      { to: '/store-manager/analytics', label: 'Activité & rapports', icon: '⌁' },
    ],
  },
  {
    section: 'Ventes et caisse',
    items: [
      { to: '/store-manager/orders', label: 'Commandes', icon: '▣' },
      { to: '/store-manager/carts', label: 'Paniers clients', icon: '▱' },
      { to: '/store-manager/pos', label: 'Ventes POS', icon: '↗' },
      { to: '/store-manager/cash', label: 'Sessions de caisse', icon: '◷' },
      { to: '/store-manager/registers', label: 'Caisses', icon: '▤' },
      { to: '/store-manager/payments', label: 'Paiements', icon: '€' },
      { to: '/store-manager/refunds', label: 'Remboursements', icon: '↩' },
    ],
  },
  {
    section: 'Opérations',
    items: [
      { to: '/store-manager/inventory', label: 'Stock', icon: '▤' },
      { to: '/store-manager/deliveries', label: 'Livraisons', icon: '➜' },
      { to: '/store-manager/production', label: 'Production', icon: '⚒' },
      { to: '/store-manager/products', label: 'Catalogue', icon: '✦' },
      { to: '/store-manager/variants', label: 'Variantes', icon: '◇' },
    ],
  },
  {
    section: 'Clients et équipe',
    items: [
      { to: '/store-manager/customers', label: 'Clients', icon: '♙' },
      { to: '/store-manager/employees', label: 'Équipe', icon: '♟' },
      { to: '/store-manager/reviews', label: 'Avis clients', icon: '☆' },
      { to: '/store-manager/notifications', label: 'Notifications', icon: '◉' },
    ],
  },
  {
    section: 'Services',
    items: [
      { to: '/store-manager/invoices', label: 'Factures', icon: '▤' },
      { to: '/store-manager/reports', label: 'Rapports', icon: '▥' },
      { to: '/store-manager/qr', label: 'Codes QR', icon: '▦' },
      { to: '/profile', label: 'Profil et sécurité', icon: '♙' },
    ],
  },
];

// ---------------------------------------------------------------------------
//  Composant Sidebar
// ---------------------------------------------------------------------------
export default function Sidebar({ open }) {
  const { user } = useAuth();
  const { currentTenant } = useTenant();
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
  const nav = user?.is_platform_admin
    ? NAV_SUPER_ADMIN
    : isAdmin
      ? NAV_ADMIN
      : isBusinessOwner
        ? NAV_BUSINESS_OWNER
        : isStoreManager
          ? NAV_STORE_MANAGER
          : isInventoryManager
            ? NAV_INVENTORY_MANAGER
            : isPastryChef
              ? NAV_PASTRY_CHEF
              : isCashier
                ? NAV_CASHIER
                : isCustomer
                  ? NAV_CUSTOMER
                  : isDeliveryPersonnel
                    ? NAV_DELIVERY_PERSONNEL
                    : NAV_TENANT;

  return (
    <aside className={`sidebar ${open ? 'open' : 'closed'}`}>
      <div className="sidebar-header">
        <div className="sidebar-logo">
          <span>🧁</span>
          {open && <span>PatisserieOS</span>}
        </div>
      </div>

      <nav className="sidebar-nav">
        {nav.map((group) => (
          <div key={group.section} className="sidebar-group">
            {open && <div className="sidebar-section">{group.section}</div>}
            {group.items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `sidebar-link ${isActive ? 'active' : ''}`
                }
                title={item.label}
              >
                <span className="sidebar-icon">{item.icon}</span>
                {open && <span className="sidebar-label">{item.label}</span>}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      <div className="sidebar-footer">
        {open && (
          <div className="sidebar-version">
            <div style={{ fontWeight: 600 }}>v1.0.0</div>
            <div style={{ opacity: 0.6, fontSize: '0.7rem' }}>
              © PatisserieOS 2026
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}