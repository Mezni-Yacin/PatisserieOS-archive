import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useTenant } from '../context/TenantContext';
import './StoreManagerPages.css';

const MODULES = {
  branches: {
    title: 'Ma succursale',
    description: 'Consultez les informations de votre succursale.',
    endpoint: '/ops/branches/',
    columns: [
      ['code', 'Code'],
      ['name', 'Nom'],
      ['city', 'Ville'],
      ['phone', 'Téléphone'],
      ['is_active', 'Active'],
    ],
  },
  orders: {
    title: 'Commandes',
    description: 'Suivez les commandes de votre succursale et confirmez leur prise en charge.',
    endpoint: '/sales/orders/',
    branchScoped: true,
    columns: [
      ['order_number', 'Commande'],
      ['customer_email', 'Client'],
      ['order_type', 'Type'],
      ['status', 'Statut'],
      ['payment_status', 'Paiement'],
      ['grand_total', 'Total', 'money'],
      ['created_at', 'Reçue le', 'date'],
    ],
  },
  carts: {
    title: 'Paniers clients',
    description: 'Consultez les paniers en cours dans votre succursale.',
    endpoint: '/sales/carts/',
    branchScoped: true,
    columns: [
      ['customer_email', 'Client'],
      ['items_count', 'Articles'],
      ['expires_at', 'Expire le', 'date'],
      ['created_at', 'Créé le', 'date'],
    ],
  },
  pos: {
    title: 'Ventes POS',
    description: 'Consultez les tickets de caisse de votre succursale.',
    endpoint: '/sales/pos-sales/',
    branchScoped: true,
    columns: [
      ['sale_number', 'Ticket'],
      ['session_code', 'Caisse'],
      ['payment_method', 'Paiement'],
      ['status', 'Statut'],
      ['grand_total', 'Total', 'money'],
      ['created_at', 'Date', 'date'],
    ],
  },
  cash: {
    title: 'Sessions de caisse',
    description: 'Suivez les ouvertures, clôtures et écarts de caisse.',
    endpoint: '/sales/cash-sessions/',
    branchScoped: true,
    columns: [
      ['cash_register_code', 'Caisse'],
      ['opened_by_email', 'Ouverte par'],
      ['status', 'Statut'],
      ['opening_balance', 'Fond initial', 'money'],
      ['actual_closing_balance', 'Solde clôture', 'money'],
      ['difference_amount', 'Écart', 'money'],
      ['opened_at', 'Ouverte le', 'date'],
    ],
  },
  registers: {
    title: 'Caisses',
    description: 'Consultez les caisses actives et ouvrez une session.',
    endpoint: '/sales/cash-registers/',
    branchScoped: true,
    columns: [
      ['code', 'Code'],
      ['name', 'Nom'],
      ['sessions_count', 'Sessions'],
      ['is_active', 'Active'],
    ],
  },
  inventory: {
    title: 'Stock',
    description: 'Contrôlez les niveaux de stock, lots et dates de péremption.',
    endpoint: '/ops/inventory-items/',
    branchScoped: true,
    columns: [
      ['ingredient_sku', 'Référence'],
      ['ingredient_name', 'Ingrédient'],
      ['quantity_on_hand', 'En stock'],
      ['reserved_quantity', 'Réservée'],
      ['reorder_level', 'Seuil d’alerte'],
      ['expiry_date', 'Expiration', 'date'],
    ],
  },
  deliveries: {
    title: 'Livraisons',
    description: 'Suivez les livraisons liées à votre succursale.',
    endpoint: '/ops/deliveries/',
    branchScoped: true,
    columns: [
      ['order_number', 'Commande'],
      ['driver_email', 'Livreur'],
      ['status', 'Statut'],
      ['cod_amount_expected', 'Montant attendu', 'money'],
      ['assigned_at', 'Assignée le', 'date'],
      ['delivered_at', 'Livrée le', 'date'],
    ],
  },
  production: {
    title: 'Production',
    description: 'Suivez les tâches de production et leurs échéances.',
    endpoint: '/ops/production-tasks/',
    branchScoped: true,
    columns: [
      ['order_number', 'Commande'],
      ['product_name', 'Produit'],
      ['quantity', 'Quantité'],
      ['status_code', 'Statut'],
      ['assigned_chef_email', 'Chef'],
      ['priority', 'Priorité'],
      ['due_at', 'Échéance', 'date'],
    ],
  },
  employees: {
    title: 'Équipe',
    description: 'Consultez les employés rattachés à votre succursale.',
    endpoint: '/crm/employees/',
    branchScoped: true,
    columns: [
      ['employee_code', 'Matricule'],
      ['user_email', 'Email'],
      ['job_title', 'Poste'],
      ['status', 'Statut'],
      ['hire_date', 'Embauché(e) le', 'date'],
    ],
  },
  customers: {
    title: 'Clients',
    description: 'Retrouvez les coordonnées et l’activité de vos clients.',
    endpoint: '/crm/customers/',
    columns: [
      ['first_name', 'Prénom'],
      ['last_name', 'Nom'],
      ['email', 'Email'],
      ['phone', 'Téléphone'],
      ['orders_count', 'Commandes'],
      ['total_spent', 'Dépenses', 'money'],
    ],
  },
  products: {
    title: 'Catalogue produits',
    description: 'Consultez les produits disponibles dans votre entreprise.',
    endpoint: '/catalog/products/',
    columns: [
      ['name', 'Produit'],
      ['sku', 'Référence'],
      ['category_name', 'Catégorie'],
      ['base_price', 'Prix', 'money'],
      ['is_available_pos', 'Disponible en caisse'],
      ['is_active', 'Actif'],
    ],
  },
  variants: {
    title: 'Variantes',
    description: 'Consultez les formats et déclinaisons du catalogue.',
    endpoint: '/catalog/variants/',
    columns: [
      ['name', 'Variante'],
      ['sku', 'Référence'],
      ['product_slug', 'Produit'],
      ['price', 'Prix', 'money'],
      ['is_active', 'Active'],
    ],
  },
  payments: {
    title: 'Paiements',
    description: 'Consultez les paiements enregistrés pour votre activité.',
    endpoint: '/finance/payments/',
    branchScoped: true,
    columns: [
      ['reference', 'Référence'],
      ['order_number', 'Commande'],
      ['amount', 'Montant', 'money'],
      ['method', 'Mode'],
      ['status', 'Statut'],
      ['created_at', 'Date', 'date'],
    ],
  },
  refunds: {
    title: 'Remboursements',
    description: 'Suivez les demandes de remboursement.',
    endpoint: '/finance/refunds/',
    branchScoped: true,
    columns: [
      ['payment_reference', 'Paiement'],
      ['amount', 'Montant', 'money'],
      ['reason', 'Motif'],
      ['status', 'Statut'],
      ['created_at', 'Demandé le', 'date'],
    ],
  },
  reviews: {
    title: 'Avis clients',
    description: 'Consultez les retours et évaluations de vos clients.',
    endpoint: '/support/reviews/',
    columns: [
      ['customer_name', 'Client'],
      ['product_name', 'Produit'],
      ['rating', 'Note'],
      ['title', 'Titre'],
      ['is_approved', 'Approuvé'],
      ['created_at', 'Publié le', 'date'],
    ],
  },
  notifications: {
    title: 'Notifications',
    description: 'Consultez les notifications adressées à votre compte.',
    endpoint: '/support/notifications/',
    columns: [
      ['title', 'Notification'],
      ['channel', 'Canal'],
      ['event_type', 'Événement'],
      ['is_read', 'Lue'],
      ['created_at', 'Reçue le', 'date'],
    ],
  },
  analytics: {
    title: 'Activité et analyses',
    description: 'Consultez les indicateurs de votre succursale.',
    endpoint: '/analytics/daily-branch-metrics/',
    branchScoped: true,
    columns: [
      ['date', 'Date', 'date'],
      ['orders_count', 'Commandes'],
      ['pos_sales_count', 'Ventes POS'],
      ['gross_revenue', 'Chiffre d’affaires', 'money'],
      ['average_basket', 'Panier moyen', 'money'],
    ],
  },
  reports: {
    title: 'Rapports',
    description: 'Consultez les rapports disponibles.',
    endpoint: '/reports/report-exports/',
    columns: [
      ['report_type', 'Rapport'],
      ['status', 'Statut'],
      ['export_format', 'Format'],
      ['period_start', 'Du', 'date'],
      ['period_end', 'Au', 'date'],
      ['created_at', 'Demandé le', 'date'],
    ],
  },
  invoices: {
    title: 'Factures',
    description: 'Consultez les factures émises et leur statut.',
    endpoint: '/finance/invoices/',
    branchScoped: true,
    columns: [
      ['invoice_number', 'Facture'],
      ['customer_name', 'Client'],
      ['status', 'Statut'],
      ['total_ttc', 'Total TTC', 'money'],
      ['issued_at', 'Émise le', 'date'],
    ],
  },
  qr: {
    title: 'Codes QR',
    description: 'Consultez les QR codes et leur activité.',
    endpoint: '/marketing/qr-codes/',
    branchScoped: true,
    columns: [
      ['label', 'Libellé'],
      ['qr_type', 'Type'],
      ['branch_code', 'Succursale'],
      ['scan_count', 'Scans'],
      ['is_active', 'Actif'],
    ],
  },
};

function unwrap(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

function errorText(error) {
  const data = error?.response?.data;
  if (typeof data === 'string') return data;
  if (data?.detail) return data.detail;
  if (data?.error) return data.error;
  if (data && typeof data === 'object') {
    return Object.entries(data)
      .map(([field, value]) => `${field} : ${Array.isArray(value) ? value.join(', ') : value}`)
      .join(' · ');
  }
  return error?.message || 'Une erreur est survenue.';
}

function localized(value) {
  if (value && typeof value === 'object') {
    return value.fr || value.en || value.ar || value.code || '—';
  }
  return value ?? '—';
}

function getManagerBranches(user, tenantSlug) {
  return [...new Map(
    (user?.roles || [])
      .filter(
        (role) =>
          role.code === 'STORE_MANAGER' &&
          role.branch_id &&
          (!role.tenant_slug || role.tenant_slug === tenantSlug)
      )
      .map((role) => [
        role.branch_id,
        {
          id: role.branch_id,
          label: [
            role.branch_code,
            role.branch_name?.fr || role.branch_name?.en,
          ].filter(Boolean).join(' · ') || `Succursale ${role.branch_id.slice(0, 8)}`,
        },
      ])
  ).values()];
}

function useManagerBranch() {
  const { user } = useAuth();
  const { currentTenant } = useTenant();
  const branches = getManagerBranches(user, currentTenant?.slug);
  const storageKey = `store_manager_branch_${currentTenant?.slug || 'default'}`;
  const [storedBranchId, setStoredBranchId] = useState(
    () => localStorage.getItem(storageKey) || ''
  );
  const branchId = branches.some((branch) => branch.id === storedBranchId)
    ? storedBranchId
    : branches[0]?.id || '';
  const selectBranch = (value) => {
    localStorage.setItem(storageKey, value);
    setStoredBranchId(value);
  };
  return { branches, branchId, selectBranch, currentTenant };
}

function formatValue(value, format, currency = 'TND') {
  if (value === null || value === undefined || value === '') return '—';
  if (format === 'money') {
    return new Intl.NumberFormat('fr-TN', {
      style: 'currency',
      currency,
      maximumFractionDigits: 3,
    }).format(Number(value));
  }
  if (format === 'date') {
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? String(value)
      : new Intl.DateTimeFormat('fr-FR', {
          dateStyle: 'medium',
          ...(String(value).includes('T') ? { timeStyle: 'short' } : {}),
        }).format(date);
  }
  if (typeof value === 'boolean') return value ? 'Oui' : 'Non';
  if (typeof value === 'object') return localized(value);
  return String(value).replaceAll('_', ' ');
}

const TODAY = new Date().toISOString().slice(0, 10);
const DASHBOARD_DATA_KEYS = [
  'orders',
  'sales',
  'sessions',
  'inventory',
  'deliveries',
  'production',
];

export function StoreManagerDashboard() {
  const { user } = useAuth();
  const { branches, branchId, selectBranch, currentTenant } = useManagerBranch();
  const [data, setData] = useState({
    orders: [],
    sales: [],
    sessions: [],
    inventory: [],
    deliveries: [],
    production: [],
  });
  const [loadedKey, setLoadedKey] = useState('');
  const [errors, setErrors] = useState([]);
  const [refreshKey, setRefreshKey] = useState(0);
  const currentKey = `${branchId}:${refreshKey}`;

  useEffect(() => {
    if (!branchId) return undefined;
    let active = true;
    const params = { branch: branchId, page_size: 100 };
    const requests = [
      api.get('/sales/orders/', { params }),
      api.get('/sales/pos-sales/', { params }),
      api.get('/sales/cash-sessions/', { params }),
      api.get('/ops/inventory-items/', { params }),
      api.get('/ops/deliveries/', { params }),
      api.get('/ops/production-tasks/', { params }),
    ];
    Promise.allSettled(requests).then((results) => {
      if (!active) return;
      const nextData = {};
      const nextErrors = [];
      results.forEach((result, index) => {
        if (result.status === 'fulfilled') {
          nextData[DASHBOARD_DATA_KEYS[index]] = unwrap(result.value.data);
        } else {
          nextData[DASHBOARD_DATA_KEYS[index]] = [];
          nextErrors.push(DASHBOARD_DATA_KEYS[index]);
        }
      });
      setData(nextData);
      setErrors(nextErrors);
      setLoadedKey(currentKey);
    });
    return () => {
      active = false;
    };
  }, [branchId, currentTenant?.slug, refreshKey, currentKey]);

  const loading = Boolean(branchId) && loadedKey !== currentKey;
  const branchLabel = branches.find((branch) => branch.id === branchId)?.label;
  const todaySales = data.sales.filter((sale) => sale.created_at?.slice(0, 10) === TODAY);
  const todayRevenue = todaySales.reduce(
    (total, sale) => total + Number(sale.grand_total || 0),
    0
  );
  const pendingOrders = data.orders.filter((order) => order.status === 'pending');
  const activeDeliveries = data.deliveries.filter(
    (delivery) => !['delivered', 'failed', 'cancelled'].includes(delivery.status)
  );
  const lowStock = data.inventory.filter(
    (item) => Number(item.quantity_on_hand) - Number(item.reserved_quantity) <= Number(item.reorder_level)
  );
  const openProduction = data.production.filter((task) => !task.completed_at);

  return (
    <main className="manager-page">
      <section className="manager-hero">
        <div>
          <span className="manager-eyebrow">ESPACE GÉRANT DE SUCCURSALE</span>
          <h1>Bonjour{user?.first_name ? `, ${user.first_name}` : ''}</h1>
          <p>{currentTenant?.name || 'Votre entreprise'} · {branchLabel || 'Aucune succursale affectée'}</p>
        </div>
        <div className="manager-hero-mark" aria-hidden="true">M</div>
      </section>

      <div className="manager-toolbar">
        <BranchPicker branches={branches} branchId={branchId} onChange={selectBranch} />
        <button
          className="manager-button manager-button-light"
          type="button"
          disabled={loading || !branchId}
          onClick={() => setRefreshKey((value) => value + 1)}
        >
          {loading ? 'Actualisation…' : 'Actualiser'}
        </button>
      </div>

      {!branchId ? (
        <div className="manager-alert" role="alert">
          Aucune succursale n’est associée à votre rôle. Demandez à un administrateur de vérifier votre affectation.
        </div>
      ) : (
        <>
          {loadedKey === currentKey && errors.length > 0 && (
            <div className="manager-alert" role="alert">
              Certaines données sont indisponibles : {errors.join(', ')}. Vérifiez vos permissions ou réessayez.
            </div>
          )}
          <div className="manager-kpis">
            <ManagerKpi label="Commandes à traiter" value={loading ? '…' : pendingOrders.length} icon="▣" />
            <ManagerKpi label="Ventes aujourd’hui" value={loading ? '…' : formatValue(todayRevenue, 'money', currentTenant?.default_currency)} icon="↗" tone="green" />
            <ManagerKpi label="Livraisons en cours" value={loading ? '…' : activeDeliveries.length} icon="➜" tone="blue" />
            <ManagerKpi label="Alertes de stock" value={loading ? '…' : lowStock.length} icon="!" tone="gold" />
          </div>

          <div className="manager-dashboard-grid">
            <section className="card manager-panel">
              <div className="manager-panel-heading">
                <div><span className="manager-eyebrow">À TRAITER</span><h2>Commandes récentes</h2></div>
                <Link to="/store-manager/orders">Toutes les commandes →</Link>
              </div>
              {loading ? (
                <div className="manager-empty">Chargement des commandes…</div>
              ) : pendingOrders.length === 0 ? (
                <div className="manager-empty">Aucune commande en attente.</div>
              ) : (
                <div className="manager-order-list">
                  {pendingOrders.slice(0, 5).map((order) => (
                    <div className="manager-order-row" key={order.id}>
                      <span className="manager-order-icon">#{String(order.order_number || '').slice(-3)}</span>
                      <span className="manager-order-main">
                        <strong>{order.order_number}</strong>
                        <small>{order.customer_email || 'Client'} · {formatValue(order.created_at, 'date')}</small>
                      </span>
                      <span className="manager-state">{String(order.status || '').replaceAll('_', ' ')}</span>
                      <strong>{formatValue(order.grand_total, 'money', currentTenant?.default_currency)}</strong>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="card manager-panel manager-operations">
              <div className="manager-panel-heading">
                <div><span className="manager-eyebrow">VUE ATELIER</span><h2>Opérations du jour</h2></div>
              </div>
              <ManagerOperation label="Production à suivre" value={loading ? '…' : openProduction.length} to="/store-manager/production" icon="⚒" />
              <ManagerOperation label="Sessions ouvertes" value={loading ? '…' : data.sessions.filter((session) => session.status === 'open').length} to="/store-manager/cash" icon="◷" />
              <ManagerOperation label="Stock sous le seuil" value={loading ? '…' : lowStock.length} to="/store-manager/inventory" icon="▤" />
              <ManagerOperation label="Transactions POS aujourd’hui" value={loading ? '…' : todaySales.length} to="/store-manager/pos" icon="↗" />
            </section>
          </div>

          <nav className="manager-shortcuts" aria-label="Accès rapide">
            {[
              ['Commandes', '/store-manager/orders', '▣'],
              ['Stock', '/store-manager/inventory', '▤'],
              ['Sessions de caisse', '/store-manager/cash', '◷'],
              ['Équipe', '/store-manager/employees', '♟'],
              ['Livraisons', '/store-manager/deliveries', '➜'],
            ].map(([label, to, icon]) => (
              <Link className="card manager-shortcut" to={to} key={to}>
                <span>{icon}</span><strong>{label}</strong><span aria-hidden="true">→</span>
              </Link>
            ))}
          </nav>
        </>
      )}
    </main>
  );
}

export function StoreManagerModulePage() {
  const { module } = useParams();
  const config = MODULES[module];
  const { branches, branchId, selectBranch, currentTenant } = useManagerBranch();
  const [records, setRecords] = useState([]);
  const [loadedKey, setLoadedKey] = useState('');
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [busyId, setBusyId] = useState('');
  const [feedback, setFeedback] = useState('');
  const [actionTarget, setActionTarget] = useState(null);
  const [actionValues, setActionValues] = useState({});
  const [statuses, setStatuses] = useState([]);
  const [eligiblePeople, setEligiblePeople] = useState([]);
  const requestKey = `${module}:${branchId}:${refreshKey}`;

  useEffect(() => {
    if (!config) return undefined;
    let active = true;
    const params = {
      page_size: 100,
      ...(config.branchScoped && branchId ? { branch: branchId } : {}),
    };
    const requests = [api.get(config.endpoint, { params })];
    if (module === 'production') {
      requests.push(api.get('/ops/production-statuses/', { params: { page_size: 100 } }));
      if (branchId) {
        requests.push(api.get('/ops/production-tasks/eligible-chefs/', {
          params: { branch: branchId },
        }));
      }
    } else if (module === 'deliveries' && branchId) {
      requests.push(api.get('/ops/deliveries/eligible-drivers/', {
        params: { branch: branchId },
      }));
    }
    Promise.allSettled(requests).then((results) => {
      if (!active) return;
      const [listResult, statusResult] = results;
      const nextErrors = [];
      if (listResult.status === 'fulfilled') {
        setRecords(unwrap(listResult.value.data));
      } else {
        setRecords([]);
        nextErrors.push(errorText(listResult.reason));
      }
      if (module === 'production' && statusResult?.status === 'fulfilled') {
        setStatuses(unwrap(statusResult.value.data));
      }
      if (module === 'production' && statusResult?.status === 'rejected') {
        setStatuses([]);
        nextErrors.push(`Statuts de production : ${errorText(statusResult.reason)}`);
      }
      const eligibleResult = module === 'production'
        ? results[2]
        : module === 'deliveries' ? results[1] : null;
      if (eligibleResult?.status === 'fulfilled') {
        setEligiblePeople(unwrap(eligibleResult.value.data));
      } else if (eligibleResult?.status === 'rejected') {
        setEligiblePeople([]);
        nextErrors.push(`Affectations : ${errorText(eligibleResult.reason)}`);
      } else {
        setEligiblePeople([]);
      }
      setError(nextErrors.join(' · '));
      setLoadedKey(requestKey);
    });
    return () => {
      active = false;
    };
  }, [branchId, config, module, refreshKey, requestKey]);

  const filteredRecords = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('fr');
    if (!term) return records;
    return records.filter((record) =>
      JSON.stringify(record).toLocaleLowerCase('fr').includes(term)
    );
  }, [records, search]);

  const loading = loadedKey !== requestKey;
  const currency = currentTenant?.default_currency || 'TND';

  const actionFor = (record) => {
    if (loading) return [];
    if (module === 'orders') {
      return [
        ...(record.status === 'pending' ? [{ label: 'Confirmer', endpoint: 'confirm' }] : []),
        ...(!['delivered', 'cancelled'].includes(record.status)
          ? [{ label: 'Annuler', endpoint: 'cancel', fields: [{ name: 'reason', label: 'Motif', type: 'textarea', required: true }] }]
          : []),
      ];
    }
    if (module === 'cash' && record.status === 'open') {
      return [{
        label: 'Clôturer',
        endpoint: 'close',
        fields: [
          { name: 'actual_closing_balance', label: 'Solde réel compté', type: 'number', required: true, min: '0', step: '0.001' },
          { name: 'notes', label: 'Notes de clôture', type: 'textarea' },
        ],
      }];
    }
    if (module === 'registers' && record.is_active) {
      return [{
        label: 'Ouvrir une session',
        endpoint: 'open-session',
        fields: [{ name: 'opening_balance', label: 'Fond de caisse initial', type: 'number', required: true, min: '0', step: '0.001' }],
      }];
    }
    if (module === 'inventory') {
      return [
        {
          label: 'Ajuster',
          endpoint: 'adjust',
          fields: [
            { name: 'new_quantity', label: 'Nouvelle quantité', type: 'number', required: true, min: '0', step: '0.001' },
            { name: 'reason', label: 'Motif', type: 'textarea', required: true },
          ],
        },
        {
          label: 'Déclarer une perte',
          endpoint: 'waste',
          fields: [
            { name: 'quantity', label: 'Quantité perdue', type: 'number', required: true, min: '0.001', step: '0.001' },
            { name: 'reason', label: 'Motif', type: 'textarea', required: true },
          ],
        },
      ];
    }
    if (module === 'production' && !record.completed_at) {
      return [
        ...(!record.assigned_chef && eligiblePeople.length > 0
          ? [{
              label: 'Assigner un chef',
              endpoint: 'assign',
              fields: [{
                name: 'chef',
                label: 'Chef pâtissier',
                type: 'select',
                required: true,
                options: eligiblePeople.map((person) => ({
                  value: person.id,
                  label: person.name || person.email,
                })),
              }],
            }]
          : []),
        ...(statuses.length > 0
          ? [{
              label: 'Changer le statut',
              endpoint: 'update-status',
              fields: [{
                name: 'status',
                label: 'Nouveau statut',
                type: 'select',
                required: true,
                options: statuses.map((status) => ({
                  value: status.id,
                  label: localized(status.name) || status.code,
                })),
              }],
            }]
          : []),
      ];
    }
    if (module === 'deliveries' && record.status === 'pending' && eligiblePeople.length > 0) {
      return [{
        label: 'Assigner un livreur',
        endpoint: 'assign',
        fields: [{
          name: 'driver',
          label: 'Livreur',
          type: 'select',
          required: true,
          options: eligiblePeople.map((person) => ({
            value: person.id,
            label: person.name || person.email,
          })),
        }],
      }];
    }
    return [];
  };

  const runAction = async (record, action) => {
    setFeedback('');
    if (action.fields) {
      setActionTarget({ record, action });
      setActionValues(Object.fromEntries(
        action.fields.map((field) => [field.name, field.defaultValue || ''])
      ));
      return;
    }
    setBusyId(record.id);
    try {
      await api.post(`${config.endpoint}${record.id}/${action.endpoint}/`);
      setFeedback(`${action.label} effectué avec succès.`);
      setRefreshKey((value) => value + 1);
    } catch (requestError) {
      setFeedback(errorText(requestError));
    } finally {
      setBusyId('');
    }
  };

  const submitAction = async (event) => {
    event.preventDefault();
    if (!actionTarget) return;
    const { record, action } = actionTarget;
    setBusyId(record.id);
    setFeedback('');
    const payload = Object.fromEntries(
      Object.entries(actionValues).map(([key, value]) => [
        key,
        action.fields.find((field) => field.name === key)?.type === 'number'
          ? Number(value)
          : value,
      ])
    );
    try {
      await api.post(
        `${config.endpoint}${record.id}/${action.endpoint}/`,
        payload
      );
      setActionTarget(null);
      setFeedback(`${action.label} effectué avec succès.`);
      setRefreshKey((value) => value + 1);
    } catch (requestError) {
      setFeedback(errorText(requestError));
    } finally {
      setBusyId('');
    }
  };

  if (!config) {
    return <main className="manager-page"><div className="manager-alert" role="alert">Cette interface n’existe pas.</div></main>;
  }

  return (
    <main className="manager-page manager-module-page">
      <section className="manager-hero manager-hero-compact">
        <div>
          <span className="manager-eyebrow">ESPACE GÉRANT · {branches.find((branch) => branch.id === branchId)?.label || 'SUCCURSALE'}</span>
          <h1>{config.title}</h1>
          <p>{currentTenant?.name || 'Votre entreprise'} · {config.description}</p>
        </div>
        <div className="manager-hero-mark" aria-hidden="true">M</div>
      </section>

      <div className="manager-toolbar">
        <BranchPicker branches={branches} branchId={branchId} onChange={selectBranch} />
        <div className="manager-toolbar-actions">
          <label className="manager-search">
            <span className="manager-sr-only">Rechercher</span>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={`Rechercher dans ${config.title.toLocaleLowerCase('fr')}`}
            />
          </label>
          <button
            className="manager-button manager-button-light"
            type="button"
            disabled={loading}
            onClick={() => setRefreshKey((value) => value + 1)}
          >
            {loading ? 'Chargement…' : 'Actualiser'}
          </button>
        </div>
      </div>

      {loadedKey === requestKey && error && <div className="manager-alert" role="alert">{error}</div>}
      {feedback && <div className="manager-feedback" role="status">{feedback}</div>}
      <div className="manager-record-count">{filteredRecords.length} résultat(s)</div>
      <section className="card manager-table-panel">
        {loading ? (
          <div className="manager-empty">Chargement des données…</div>
        ) : filteredRecords.length === 0 ? (
          <div className="manager-empty">{error ? 'Les données ne sont pas disponibles.' : 'Aucune donnée disponible pour le moment.'}</div>
        ) : (
          <div className="manager-table-wrap">
            <table className="manager-table">
              <thead>
                <tr>
                  {config.columns.map(([, label]) => <th key={label}>{label}</th>)}
                  {filteredRecords.some((record) => actionFor(record).length > 0) && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {filteredRecords.map((record) => {
                  const actions = actionFor(record);
                  return (
                    <tr key={record.id}>
                      {config.columns.map(([field, , format]) => (
                        <td key={field}>{formatValue(record[field], format, currency)}</td>
                      ))}
                      {filteredRecords.some((item) => actionFor(item).length > 0) && (
                        <td>
                          <div className="manager-row-actions">
                            {actions.map((action) => (
                              <button
                                key={action.endpoint}
                                className="manager-text-button"
                                type="button"
                                disabled={busyId === record.id}
                                onClick={() => runAction(record, action)}
                              >
                                {busyId === record.id ? 'En cours…' : action.label}
                              </button>
                            ))}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {actionTarget && (
        <div className="manager-modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !busyId) setActionTarget(null);
        }}>
          <section className="card manager-modal" role="dialog" aria-modal="true" aria-labelledby="manager-action-title">
            <div className="manager-panel-heading">
              <div><span className="manager-eyebrow">ACTION OPÉRATIONNELLE</span><h2 id="manager-action-title">{actionTarget.action.label}</h2></div>
              <button className="manager-close" type="button" onClick={() => setActionTarget(null)} aria-label="Fermer">×</button>
            </div>
            <form onSubmit={submitAction}>
              {actionTarget.action.fields.map((field) => (
                <label className="manager-form-field" key={field.name}>
                  {field.label}
                  {field.type === 'textarea' ? (
                    <textarea
                      rows="3"
                      required={field.required}
                      value={actionValues[field.name] || ''}
                      onChange={(event) => setActionValues((current) => ({ ...current, [field.name]: event.target.value }))}
                    />
                  ) : field.type === 'select' ? (
                    <select
                      required={field.required}
                      value={actionValues[field.name] || ''}
                      onChange={(event) => setActionValues((current) => ({ ...current, [field.name]: event.target.value }))}
                    >
                      <option value="">Choisir…</option>
                      {field.options.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
                    </select>
                  ) : (
                    <input
                      type={field.type || 'text'}
                      required={field.required}
                      min={field.min}
                      step={field.step}
                      value={actionValues[field.name] || ''}
                      onChange={(event) => setActionValues((current) => ({ ...current, [field.name]: event.target.value }))}
                    />
                  )}
                </label>
              ))}
              <div className="manager-form-actions">
                <button className="manager-button manager-button-light" type="button" onClick={() => setActionTarget(null)} disabled={Boolean(busyId)}>Annuler</button>
                <button className="manager-button manager-button-primary" type="submit" disabled={Boolean(busyId)}>{busyId ? 'Enregistrement…' : 'Confirmer'}</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}

function BranchPicker({ branches, branchId, onChange }) {
  if (branches.length === 0) return null;
  if (branches.length === 1) {
    return (
      <div className="manager-branch-label">
        <span>Succursale active</span>
        <strong>{branches[0].label}</strong>
      </div>
    );
  }
  return (
    <label className="manager-branch-picker">
      <span>Succursale active</span>
      <select value={branchId} onChange={(event) => onChange(event.target.value)}>
        {branches.map((branch) => <option value={branch.id} key={branch.id}>{branch.label}</option>)}
      </select>
    </label>
  );
}

function ManagerKpi({ label, value, icon, tone = '' }) {
  return (
    <article className={`card manager-kpi ${tone ? `manager-kpi-${tone}` : ''}`}>
      <span className="manager-kpi-icon" aria-hidden="true">{icon}</span>
      <span>{label}</span>
      <strong>{value}</strong>
    </article>
  );
}

function ManagerOperation({ label, value, to, icon }) {
  return (
    <Link to={to} className="manager-operation">
      <span className="manager-operation-icon" aria-hidden="true">{icon}</span>
      <span>{label}</span>
      <strong>{value}</strong>
      <span aria-hidden="true">→</span>
    </Link>
  );
}
