import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useTenant } from '../context/TenantContext';
import './CashierPages.css';

const MODULES = {
  sales: {
    title: 'Ventes POS',
    description: 'Consultez les tickets enregistrés pour votre succursale.',
    endpoint: '/sales/pos-sales/',
    params: (branchId) => ({ branch: branchId }),
    columns: [
      ['sale_number', 'Ticket'],
      ['session_code', 'Caisse'],
      ['payment_method', 'Paiement'],
      ['status', 'Statut'],
      ['grand_total', 'Total', 'money'],
      ['created_at', 'Date', 'date'],
    ],
    notice: 'Le backend expose l’historique des ventes POS, mais ne fournit pas encore de point d’entrée pour enregistrer un nouveau ticket.',
  },
  orders: {
    title: 'Commandes',
    description: 'Consultez les commandes de votre succursale et confirmez celles en attente.',
    endpoint: '/sales/orders/',
    params: (branchId) => ({ branch: branchId }),
    columns: [
      ['order_number', 'Commande'],
      ['customer_phone', 'Téléphone client'],
      ['order_type', 'Type'],
      ['status', 'Statut'],
      ['payment_status', 'Paiement'],
      ['grand_total', 'Total', 'money'],
      ['created_at', 'Reçue le', 'date'],
    ],
    actions: [
      { label: 'Confirmer', endpoint: 'confirm', when: (row) => row.status === 'pending' },
    ],
  },
  cash: {
    title: 'Sessions de caisse',
    description: 'Suivez les ouvertures, les clôtures et les écarts de caisse.',
    endpoint: '/sales/cash-sessions/',
    params: (branchId) => ({ branch: branchId }),
    columns: [
      ['cash_register_code', 'Caisse'],
      ['opened_by_email', 'Ouverte par'],
      ['status', 'Statut'],
      ['opening_balance', 'Fond initial', 'money'],
      ['actual_closing_balance', 'Solde clôture', 'money'],
      ['difference_amount', 'Écart', 'money'],
      ['opened_at', 'Ouverte le', 'date'],
    ],
    actions: [
      {
        label: 'Clôturer la session',
        endpoint: 'close',
        when: (row) => row.status === 'open',
        fields: [
          { name: 'actual_closing_balance', label: 'Solde compté (TND)', type: 'number', required: true, min: '0', step: '0.001' },
          { name: 'notes', label: 'Notes de clôture', type: 'textarea' },
        ],
      },
    ],
  },
  registers: {
    title: 'Caisses disponibles',
    description: 'Ouvrez une session sur une caisse active de votre succursale.',
    endpoint: '/sales/cash-registers/',
    params: (branchId) => ({ branch: branchId, is_active: true }),
    columns: [
      ['code', 'Code'],
      ['name', 'Caisse'],
      ['branch_code', 'Succursale'],
      ['sessions_count', 'Sessions'],
      ['is_active', 'Active', 'boolean'],
    ],
  },
  customers: {
    title: 'Clients',
    description: 'Retrouvez et mettez à jour les coordonnées de vos clients.',
    endpoint: '/crm/customers/',
    columns: [
      ['first_name', 'Prénom'],
      ['last_name', 'Nom'],
      ['phone', 'Téléphone'],
      ['email', 'Email'],
      ['orders_count', 'Commandes'],
      ['total_spent', 'Dépenses', 'money'],
    ],
  },
  products: {
    title: 'Catalogue POS',
    description: 'Consultez les produits disponibles à la vente au comptoir.',
    endpoint: '/catalog/products/',
    params: () => ({ is_available_pos: true }),
    columns: [
      ['name', 'Produit'],
      ['sku', 'Référence'],
      ['product_type', 'Type'],
      ['base_price', 'Prix', 'money'],
      ['is_active', 'Actif', 'boolean'],
    ],
  },
  coupons: {
    title: 'Codes promotionnels',
    description: 'Vérifiez les codes promotionnels disponibles.',
    endpoint: '/marketing/coupons/',
    columns: [
      ['code', 'Code'],
      ['discount_type', 'Type de remise'],
      ['discount_value', 'Valeur'],
      ['used_count', 'Utilisations'],
      ['is_active', 'Actif', 'boolean'],
    ],
  },
  loyalty: {
    title: 'Fidélité clients',
    description: 'Consultez les niveaux et soldes de points de fidélité.',
    endpoint: '/marketing/loyalty-accounts/',
    columns: [
      ['customer_name', 'Client'],
      ['tier', 'Niveau'],
      ['points_balance', 'Points disponibles'],
      ['lifetime_points', 'Points cumulés'],
    ],
  },
};

function getCashierAssignments(user, tenantSlug) {
  return (user?.roles || []).filter(
    (role) =>
      role.code === 'CASHIER' &&
      role.branch_id &&
      (!role.tenant_slug || role.tenant_slug === tenantSlug)
  );
}

function useCashierBranch() {
  const { user } = useAuth();
  const { currentTenant } = useTenant();
  const assignments = getCashierAssignments(user, currentTenant?.slug);
  const branches = [...new Map(
    assignments.map((role) => [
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
  const storageKey = `cashier_branch_${currentTenant?.slug || 'default'}`;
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

function unwrap(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

function errorText(error, fallback) {
  const data = error?.response?.data;
  if (typeof data === 'string') return data;
  if (data?.detail) return data.detail;
  if (data?.error) return data.error;
  if (data && typeof data === 'object') {
    return Object.entries(data)
      .map(([key, value]) => `${key} : ${Array.isArray(value) ? value.join(', ') : value}`)
      .join(' · ');
  }
  return fallback;
}

function displayValue(value, format, currency) {
  if (value === null || value === undefined || value === '') return '—';
  if (format === 'money') {
    return new Intl.NumberFormat('fr-TN', {
      style: 'currency',
      currency,
      minimumFractionDigits: 3,
    }).format(Number(value));
  }
  if (format === 'date') {
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? String(value)
      : new Intl.DateTimeFormat('fr-FR', {
          dateStyle: 'medium',
          timeStyle: value.includes('T') ? 'short' : undefined,
        }).format(date);
  }
  if (typeof value === 'boolean') return value ? 'Oui' : 'Non';
  if (typeof value === 'object') return value.fr || value.en || JSON.stringify(value);
  return String(value).replaceAll('_', ' ');
}

function CashierBranchPicker({ branches, branchId, onChange }) {
  if (branches.length === 1) {
    return (
      <div className="cashier-branch-label">
        <span>Succursale active</span>
        <strong>{branches[0].label}</strong>
      </div>
    );
  }
  if (branches.length === 0) return null;
  return (
    <label className="cashier-branch-picker">
      <span>Succursale active</span>
      <select value={branchId} onChange={(event) => onChange(event.target.value)}>
        {branches.map((branch) => (
          <option value={branch.id} key={branch.id}>{branch.label}</option>
        ))}
      </select>
    </label>
  );
}

export function CashierDashboard() {
  const { user } = useAuth();
  const { branches, branchId, selectBranch, currentTenant } = useCashierBranch();
  const [dashboardData, setDashboardData] = useState({
    sessions: [],
    sales: [],
    orders: [],
    registers: [],
  });
  const [loading, setLoading] = useState(true);
  const [loadedBranchId, setLoadedBranchId] = useState('');
  const [errors, setErrors] = useState([]);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!branchId) return undefined;
    let active = true;
    const params = { branch: branchId, page_size: 100 };
    Promise.allSettled([
      api.get('/sales/cash-sessions/', { params }),
      api.get('/sales/pos-sales/', { params }),
      api.get('/sales/orders/', { params }),
      api.get('/sales/cash-registers/', { params: { ...params, is_active: true } }),
    ]).then((results) => {
      if (!active) return;
      const names = ['sessions', 'sales', 'orders', 'registers'];
      const nextData = {};
      const nextErrors = [];
      results.forEach((result, index) => {
        const name = names[index];
        if (result.status === 'fulfilled') {
          nextData[name] = unwrap(result.value.data);
        } else {
          nextData[name] = [];
          nextErrors.push(name);
        }
      });
      setDashboardData(nextData);
      setErrors(nextErrors);
      setLoadedBranchId(branchId);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [branchId, currentTenant?.slug, refreshKey]);

  const todaySales = dashboardData.sales.filter((sale) =>
    new Date(sale.created_at).toDateString() === new Date().toDateString()
  );
  const todayRevenue = todaySales.reduce(
    (total, sale) => total + Number(sale.grand_total || 0),
    0
  );
  const openSession = dashboardData.sessions.find(
    (session) => session.status === 'open' && String(session.opened_by) === String(user?.id)
  );
  const pendingOrders = dashboardData.orders.filter((order) => order.status === 'pending');
  const currency = currentTenant?.default_currency || 'TND';
  const branchLabel = branches.find((branch) => branch.id === branchId)?.label;
  const dashboardLoading = loading || loadedBranchId !== branchId;

  return (
    <div className="cashier-dashboard">
      <section className="cashier-hero">
        <div>
          <span className="cashier-eyebrow">ESPACE CAISSIER</span>
          <h1>Bonjour{user?.first_name ? `, ${user.first_name}` : ''}</h1>
          <p>{currentTenant?.name || 'Votre entreprise'} · {branchLabel || 'Aucune succursale affectée'}</p>
        </div>
        <div className="cashier-hero-icon" aria-hidden="true">₮</div>
      </section>

      <div className="cashier-toolbar">
        <CashierBranchPicker branches={branches} branchId={branchId} onChange={selectBranch} />
        <button
          className="btn btn-secondary"
          type="button"
          onClick={() => {
            setLoading(true);
            setRefreshKey((value) => value + 1);
          }}
          disabled={loading || !branchId}
        >
          {loading ? 'Actualisation…' : 'Actualiser'}
        </button>
      </div>

      {!branchId ? (
        <div className="cashier-alert" role="alert">
          Aucun rôle Caissier associé à une succursale de cette entreprise. Demandez à un administrateur de vous affecter à une succursale.
        </div>
      ) : (
        <>
          {loadedBranchId === branchId && errors.length > 0 && (
            <div className="cashier-alert" role="alert">
              Certaines données ne sont pas disponibles ({errors.join(', ')}). Vérifiez vos permissions ou réessayez.
            </div>
          )}
          <div className="cashier-kpis">
            <CashierKpi label="Ventes aujourd’hui" value={dashboardLoading ? '…' : todaySales.length} icon="▤" />
            <CashierKpi label="Chiffre encaissé" value={dashboardLoading ? '…' : displayValue(todayRevenue, 'money', currency)} icon="↗" />
            <CashierKpi label="Commandes à confirmer" value={dashboardLoading ? '…' : pendingOrders.length} icon="▣" />
            <CashierKpi
              label="Session personnelle"
              value={dashboardLoading ? '…' : openSession ? 'Ouverte' : 'Fermée'}
              icon={openSession ? '●' : '○'}
              tone={openSession ? 'green' : 'gold'}
            />
          </div>

          <div className="cashier-content-grid">
            <section className="card cashier-panel">
              <div className="cashier-panel-heading">
                <div>
                  <span className="cashier-eyebrow">PRISE DE POSTE</span>
                  <h2>{openSession ? `Session ${openSession.cash_register_code || ''} active` : 'Prêt à encaisser ?'}</h2>
                </div>
                <Link to="/cashier/cash">Gérer les sessions →</Link>
              </div>
              <p>
                {dashboardLoading
                  ? 'Chargement de votre session…'
                  : openSession
                  ? `Ouverte depuis le ${displayValue(openSession.opened_at, 'date', currency)}. Pensez à clôturer votre session avant de quitter la caisse.`
                  : `${dashboardData.registers.length} caisse(s) active(s) disponible(s) dans votre succursale.`}
              </p>
              {!openSession && (
                <Link className="btn btn-primary" to="/cashier/registers">Ouvrir une caisse</Link>
              )}
            </section>

            <section className="card cashier-panel cashier-pos-notice">
              <span className="cashier-eyebrow">POINT DE VENTE</span>
              <h2>Encaissement POS</h2>
              <p>
                L’historique des tickets et le catalogue sont accessibles. La création d’un ticket nécessite une API d’encaissement qui n’est pas encore présente côté backend.
              </p>
              <Link to="/cashier/sales">Voir les ventes →</Link>
            </section>
          </div>

          <section className="card cashier-panel cashier-recent">
            <div className="cashier-panel-heading">
              <div>
                <span className="cashier-eyebrow">ACTIVITÉ RÉCENTE</span>
                <h2>Dernières ventes</h2>
              </div>
              <Link to="/cashier/sales">Toutes les ventes →</Link>
            </div>
            {dashboardLoading ? (
              <div className="cashier-empty">Chargement des ventes…</div>
            ) : todaySales.length === 0 ? (
              <div className="cashier-empty">Aucune vente enregistrée aujourd’hui.</div>
            ) : (
              <div className="cashier-recent-list">
                {todaySales.slice(0, 5).map((sale) => (
                  <div className="cashier-recent-row" key={sale.id}>
                    <span className="cashier-sale-mark">#{String(sale.sale_number || '').slice(-3)}</span>
                    <span><strong>{sale.sale_number}</strong><small>{displayValue(sale.created_at, 'date', currency)}</small></span>
                    <strong>{displayValue(sale.grand_total, 'money', currency)}</strong>
                  </div>
                ))}
              </div>
            )}
          </section>

          <nav className="cashier-shortcuts" aria-label="Accès rapide">
            {[
              ['Commandes', '/cashier/orders', '▣'],
              ['Sessions de caisse', '/cashier/cash', '◷'],
              ['Clients', '/cashier/customers', '♙'],
              ['Catalogue POS', '/cashier/products', '✦'],
            ].map(([label, to, icon]) => (
              <Link className="card cashier-shortcut" to={to} key={to}>
                <span>{icon}</span><strong>{label}</strong><span aria-hidden="true">→</span>
              </Link>
            ))}
          </nav>
        </>
      )}
    </div>
  );
}

export function CashierModulePage() {
  const { module } = useParams();
  const config = MODULES[module];
  const { branches, branchId, selectBranch, currentTenant } = useCashierBranch();
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadedKey, setLoadedKey] = useState('');
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [busyId, setBusyId] = useState('');
  const [feedback, setFeedback] = useState('');
  const [openRegisterIds, setOpenRegisterIds] = useState(new Set());
  const [selected, setSelected] = useState(null);
  const [actionTarget, setActionTarget] = useState(null);
  const [actionValues, setActionValues] = useState({});
  const [customerForm, setCustomerForm] = useState(null);
  const [customerValues, setCustomerValues] = useState({});
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!config || !branchId) return undefined;
    let active = true;
    const currentKey = `${module}:${branchId}`;
    const params = {
      page_size: 100,
      ...(config.params ? config.params(branchId) : {}),
    };
    const requests = [api.get(config.endpoint, { params })];
    if (module === 'registers') {
      requests.push(api.get('/sales/cash-sessions/', {
        params: { branch: branchId, status: 'open', page_size: 100 },
      }));
    }
    Promise.allSettled(requests).then((results) => {
      if (!active) return;
      const [listResult, sessionsResult] = results;
      const errors = [];
      if (listResult.status === 'fulfilled') {
        setRecords(unwrap(listResult.value.data));
      } else {
        setRecords([]);
        errors.push(errorText(listResult.reason, 'Impossible de charger ces données.'));
      }
      if (module === 'registers' && sessionsResult?.status === 'fulfilled') {
        setOpenRegisterIds(new Set(
          unwrap(sessionsResult.value.data).map((session) => session.cash_register)
        ));
      } else {
        setOpenRegisterIds(new Set());
        if (module === 'registers' && sessionsResult?.status === 'rejected') {
          errors.push(errorText(sessionsResult.reason, 'Impossible de vérifier les sessions ouvertes.'));
        }
      }
      setError(errors.join(' · '));
      setLoadedKey(currentKey);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [config, module, branchId, currentTenant?.slug, refreshKey]);

  const filteredRecords = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('fr');
    if (!term) return records;
    return records.filter((record) =>
      JSON.stringify(record).toLocaleLowerCase('fr').includes(term)
    );
  }, [records, search]);

  const refresh = () => {
    setLoading(true);
    setRefreshKey((value) => value + 1);
    setFeedback('');
  };
  const currentKey = `${module}:${branchId}`;
  const isLoading = Boolean(branchId) && (loading || loadedKey !== currentKey);
  const visibleError = loadedKey === currentKey ? error : '';
  const currency = currentTenant?.default_currency || 'TND';

  const executeAction = async (record, action, payload = {}) => {
    setBusyId(record.id);
    setFeedback('');
    try {
      await api.post(`${config.endpoint}${record.id}/${action.endpoint}/`, payload);
      setActionTarget(null);
      setFeedback(`${action.label} : opération effectuée avec succès.`);
      setLoading(true);
      setRefreshKey((value) => value + 1);
    } catch (requestError) {
      setFormError(errorText(requestError, 'Cette action n’a pas pu être effectuée.'));
    } finally {
      setBusyId('');
    }
  };

  const submitAction = (event) => {
    event.preventDefault();
    if (!actionTarget || actionTarget.module !== module) return;
    const payload = { ...actionValues };
    for (const key of Object.keys(payload)) {
      if (payload[key] === '') delete payload[key];
    }
    executeAction(actionTarget.record, actionTarget.action, payload);
  };

  const openCustomerForm = async (record = null) => {
    setFormError('');
    setCustomerForm({ record, loading: Boolean(record), module });
    if (!record) {
      setCustomerValues({
        first_name: '',
        last_name: '',
        phone: '',
        email: '',
        accepts_marketing: false,
        is_active: true,
      });
      return;
    }
    try {
      const response = await api.get(`${config.endpoint}${record.id}/`);
      setCustomerValues(response.data);
      setCustomerForm({ record, loading: false, module });
    } catch (requestError) {
      setCustomerForm(null);
      setFormError(errorText(requestError, 'Impossible de charger la fiche client.'));
    }
  };

  const submitCustomer = async (event) => {
    event.preventDefault();
    if (!customerForm || customerForm.module !== module) return;
    setFormError('');
    setBusyId(customerForm?.record?.id || 'customer-create');
    const payload = { ...customerValues };
    if (!payload.email) payload.email = '';
    try {
      if (customerForm?.record) {
        await api.patch(`${config.endpoint}${customerForm.record.id}/`, payload);
      } else {
        await api.post(config.endpoint, payload);
      }
      setCustomerForm(null);
      setFeedback(customerForm.record ? 'Fiche client mise à jour.' : 'Client créé avec succès.');
      setLoading(true);
      setRefreshKey((value) => value + 1);
    } catch (requestError) {
      setFormError(errorText(requestError, 'Impossible d’enregistrer ce client.'));
    } finally {
      setBusyId('');
    }
  };

  if (!config) {
    return (
      <div className="cashier-page">
        <div className="cashier-alert" role="alert">Cette interface n’existe pas.</div>
        <Link className="btn btn-secondary" to="/dashboard">Retour au tableau de bord</Link>
      </div>
    );
  }

  return (
    <div className="cashier-page">
      <header className="cashier-page-header">
        <div>
          <span className="cashier-eyebrow">ESPACE CAISSIER</span>
          <h1>{config.title}</h1>
          <p>{config.description}</p>
        </div>
        <CashierBranchPicker branches={branches} branchId={branchId} onChange={selectBranch} />
        <button className="btn btn-secondary" type="button" onClick={refresh} disabled={isLoading || !branchId}>
          {isLoading ? 'Actualisation…' : 'Actualiser'}
        </button>
        {module === 'customers' && (
          <button className="btn btn-primary" type="button" onClick={() => openCustomerForm()}>
            + Nouveau client
          </button>
        )}
      </header>

      {!branchId ? (
        <div className="cashier-alert" role="alert">Aucune succursale n’est associée à votre rôle Caissier.</div>
      ) : (
        <>
          {config.notice && <div className="cashier-info" role="status">{config.notice}</div>}
          {feedback && <div className="cashier-info" role="status">{feedback}</div>}
          {formError && !actionTarget && !customerForm && <div className="cashier-alert" role="alert">{formError}</div>}
          {visibleError && <div className="cashier-alert" role="alert">{visibleError}</div>}

          <div className="cashier-list-toolbar">
            <label className="cashier-search">
              <span aria-hidden="true">⌕</span>
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={`Rechercher dans ${config.title.toLocaleLowerCase('fr')}`}
                aria-label={`Rechercher dans ${config.title.toLocaleLowerCase('fr')}`}
              />
            </label>
            <span>{filteredRecords.length} résultat(s)</span>
          </div>

          {isLoading ? (
            <div className="cashier-empty" role="status">Chargement des données…</div>
          ) : visibleError ? null : filteredRecords.length === 0 ? (
            <div className="card cashier-empty">Aucune donnée disponible pour le moment.</div>
          ) : (
            <div className="card cashier-table-wrap">
              <table className="cashier-table">
                <thead>
                  <tr>
                    {config.columns.map(([, label]) => <th key={label}>{label}</th>)}
                    <th>Fiche</th>
                    {(config.actions || module === 'customers' || module === 'registers') && <th>Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {filteredRecords.map((record) => (
                    <tr key={record.id}>
                      {config.columns.map(([key, , format]) => (
                        <td key={key}>
                          {key === 'status'
                            ? <span className={`cashier-status status-${record[key] || 'unknown'}`}>{displayValue(record[key])}</span>
                            : displayValue(record[key], format, currency)}
                        </td>
                      ))}
                      <td><button className="cashier-link-button" type="button" onClick={() => setSelected({ record, module })}>Détails</button></td>
                      {(config.actions || module === 'customers' || module === 'registers') && (
                        <td>
                          <div className="cashier-row-actions">
                            {config.actions?.filter((action) => action.when(record)).map((action) => (
                              <button
                                className="cashier-link-button"
                                type="button"
                                key={action.endpoint}
                                disabled={busyId === record.id}
                                onClick={() => {
                                  setFormError('');
                                  if (action.fields) {
                                    setActionValues(Object.fromEntries(action.fields.map((field) => [field.name, ''])));
                                    setActionTarget({ record, action, module });
                                  } else {
                                    executeAction(record, action);
                                  }
                                }}
                              >
                                {action.label}
                              </button>
                            ))}
                            {module === 'registers' && !openRegisterIds.has(record.id) && (
                              <button
                                className="cashier-link-button"
                                type="button"
                                disabled={busyId === record.id}
                                onClick={() => {
                                  setActionValues({ opening_balance: '0' });
                                  setActionTarget({
                                    record,
                                    action: {
                                      label: 'Ouvrir la session',
                                      endpoint: 'open-session',
                                      fields: [{ name: 'opening_balance', label: 'Fond initial (TND)', type: 'number', min: '0', step: '0.001' }],
                                    },
                                    module,
                                  });
                                  setFormError('');
                                }}
                              >
                                Ouvrir
                              </button>
                            )}
                            {module === 'customers' && (
                              <button className="cashier-link-button" type="button" onClick={() => openCustomerForm(record)}>
                                Modifier
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {selected?.module === module && (
        <CashierModal title="Détail" onClose={() => setSelected(null)}>
          <dl className="cashier-detail-list">
            {Object.entries(selected.record).map(([key, value]) => (
              <div key={key}>
                <dt>{key.replaceAll('_', ' ')}</dt>
                <dd>{displayValue(value, undefined, currency)}</dd>
              </div>
            ))}
          </dl>
        </CashierModal>
      )}

      {actionTarget?.module === module && (
        <CashierModal title={actionTarget.action.label} onClose={() => setActionTarget(null)}>
          <form className="cashier-form" onSubmit={submitAction}>
            {actionTarget.action.fields.map((field) => (
              <label className="cashier-form-field" key={field.name}>
                <span>{field.label}{field.required ? ' *' : ''}</span>
                {field.type === 'textarea' ? (
                  <textarea
                    required={field.required}
                    value={actionValues[field.name] || ''}
                    onChange={(event) => setActionValues((values) => ({ ...values, [field.name]: event.target.value }))}
                    rows={3}
                  />
                ) : (
                  <input
                    type={field.type || 'text'}
                    required={field.required}
                    min={field.min}
                    max={field.max}
                    step={field.step}
                    value={actionValues[field.name] || ''}
                    onChange={(event) => setActionValues((values) => ({ ...values, [field.name]: event.target.value }))}
                  />
                )}
              </label>
            ))}
            {formError && <div className="cashier-alert" role="alert">{formError}</div>}
            <div className="cashier-form-actions">
              <button className="btn btn-primary" type="submit" disabled={Boolean(busyId)}>
                {busyId ? 'Traitement…' : 'Confirmer'}
              </button>
              <button className="btn btn-secondary" type="button" onClick={() => setActionTarget(null)} disabled={Boolean(busyId)}>
                Annuler
              </button>
            </div>
          </form>
        </CashierModal>
      )}

      {customerForm?.module === module && (
        <CashierModal title={customerForm.record ? 'Modifier le client' : 'Nouveau client'} onClose={() => setCustomerForm(null)}>
          {customerForm.loading ? (
            <div className="cashier-empty">Chargement de la fiche client…</div>
          ) : (
            <form className="cashier-form" onSubmit={submitCustomer}>
              <div className="cashier-form-grid">
                <CashierInput label="Prénom" name="first_name" required values={customerValues} setValues={setCustomerValues} />
                <CashierInput label="Nom" name="last_name" required values={customerValues} setValues={setCustomerValues} />
                <CashierInput label="Téléphone" name="phone" required values={customerValues} setValues={setCustomerValues} />
                <CashierInput label="Email" name="email" type="email" values={customerValues} setValues={setCustomerValues} />
              </div>
              <label className="cashier-checkbox">
                <input
                  type="checkbox"
                  checked={Boolean(customerValues.accepts_marketing)}
                  onChange={(event) => setCustomerValues((values) => ({ ...values, accepts_marketing: event.target.checked }))}
                />
                Accepte les communications marketing
              </label>
              {formError && <div className="cashier-alert" role="alert">{formError}</div>}
              <div className="cashier-form-actions">
                <button className="btn btn-primary" type="submit" disabled={Boolean(busyId)}>
                  {busyId ? 'Enregistrement…' : 'Enregistrer'}
                </button>
                <button className="btn btn-secondary" type="button" onClick={() => setCustomerForm(null)} disabled={Boolean(busyId)}>
                  Annuler
                </button>
              </div>
            </form>
          )}
        </CashierModal>
      )}
    </div>
  );
}

function CashierInput({ label, name, type = 'text', required = false, values, setValues }) {
  return (
    <label className="cashier-form-field">
      <span>{label}{required ? ' *' : ''}</span>
      <input
        type={type}
        required={required}
        value={values[name] || ''}
        onChange={(event) => setValues((current) => ({ ...current, [name]: event.target.value }))}
      />
    </label>
  );
}

function CashierModal({ title, onClose, children }) {
  return (
    <div className="cashier-modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="card cashier-modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="cashier-modal-heading">
          <h2>{title}</h2>
          <button type="button" onClick={onClose} aria-label="Fermer">×</button>
        </div>
        {children}
      </section>
    </div>
  );
}

function CashierKpi({ label, value, icon, tone = 'warm' }) {
  return (
    <section className={`card cashier-kpi cashier-kpi-${tone}`}>
      <div><span>{label}</span><span aria-hidden="true">{icon}</span></div>
      <strong>{value}</strong>
    </section>
  );
}
