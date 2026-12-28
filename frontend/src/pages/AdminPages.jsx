import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useTenant } from '../context/TenantContext';
import { BusinessOwnerModulePage } from './BusinessOwnerPages';
import './AdminPages.css';

const unwrap = (response) => response?.results || response || [];

const localDate = (offset = 0) => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
};

const money = (value, currency = 'TND') =>
  new Intl.NumberFormat('fr-TN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 3,
  }).format(Number(value || 0));

const dateLabel = (value) =>
  value
    ? new Intl.DateTimeFormat('fr-FR', {
        dateStyle: 'medium',
        timeStyle: value.includes?.('T') ? 'short' : undefined,
      }).format(new Date(value))
    : '—';

function MetricCard({ label, value, detail, icon, tone = 'warm' }) {
  return (
    <article className={`admin-metric admin-tone-${tone}`}>
      <div className="admin-metric-heading">
        <span>{label}</span>
        <span className="admin-metric-icon" aria-hidden="true">{icon}</span>
      </div>
      <strong>{value}</strong>
      <small>{detail}</small>
    </article>
  );
}

const QUICK_LINKS = [
  { to: '/admin/orders', icon: '▣', title: 'Commandes', detail: 'Suivre les ventes' },
  { to: '/admin/products', icon: '✦', title: 'Catalogue', detail: 'Produits et catégories' },
  { to: '/branches', icon: '⌂', title: 'Succursales', detail: 'Réseau et points de vente' },
  { to: '/employees', icon: '♟', title: 'Équipe', detail: 'Comptes et fonctions' },
  { to: '/role-assignments', icon: '⛓', title: 'Accès', detail: 'Rôles et affectations' },
  { to: '/admin/support', icon: '◌', title: 'Support', detail: 'Demandes d’assistance' },
];

export function AdminDashboard() {
  const { user } = useAuth();
  const { currentTenant } = useTenant();
  const [summary, setSummary] = useState(null);
  const [orders, setOrders] = useState([]);
  const [branches, setBranches] = useState([]);
  const [employeesTotal, setEmployeesTotal] = useState(0);
  const [dailyMetrics, setDailyMetrics] = useState([]);
  const [errors, setErrors] = useState([]);
  const [loadedTenant, setLoadedTenant] = useState('');

  useEffect(() => {
    let active = true;
    const params = {
      date_from: localDate(-29),
      date_to: localDate(),
      page_size: 100,
    };
    const requests = [
      api.get('/analytics/daily-branch-metrics/summary/', { params }),
      api.get('/sales/orders/', { params: { page_size: 8 } }),
      api.get('/ops/branches/', { params: { page_size: 100 } }),
      api.get('/crm/employees/', { params: { page_size: 1 } }),
      api.get('/analytics/daily-branch-metrics/', { params }),
    ];

    Promise.allSettled(requests).then((results) => {
      if (!active) return;
      const nextErrors = [];
      if (results[0].status === 'fulfilled') {
        setSummary(results[0].value.data);
      } else {
        nextErrors.push('indicateurs');
      }
      if (results[1].status === 'fulfilled') {
        setOrders(unwrap(results[1].value.data));
      } else {
        nextErrors.push('commandes récentes');
      }
      if (results[2].status === 'fulfilled') {
        setBranches(unwrap(results[2].value.data));
      } else {
        nextErrors.push('succursales');
      }
      if (results[3].status === 'fulfilled') {
        setEmployeesTotal(results[3].value.data?.count ?? unwrap(results[3].value.data).length);
      } else {
        nextErrors.push('équipe');
      }
      if (results[4].status === 'fulfilled') {
        setDailyMetrics(unwrap(results[4].value.data));
      } else {
        nextErrors.push('évolution du chiffre d’affaires');
      }
      setErrors(nextErrors);
      setLoadedTenant(currentTenant?.slug || '');
    });

    return () => {
      active = false;
    };
  }, [currentTenant?.slug]);

  const loading = loadedTenant !== (currentTenant?.slug || '');
  const currency = currentTenant?.default_currency || 'TND';
  const totals = summary?.totals || {};
  const activeBranches = branches.filter((branch) => branch.is_active).length;
  const chartValues = useMemo(() => {
    const byDate = new Map();
    dailyMetrics.forEach((metric) => {
      byDate.set(metric.date, (byDate.get(metric.date) || 0) + Number(metric.gross_revenue || 0));
    });
    return [...byDate.entries()]
      .sort(([left], [right]) => left.localeCompare(right))
      .slice(-7);
  }, [dailyMetrics]);
  const maxRevenue = Math.max(...chartValues.map(([, revenue]) => revenue), 1);

  return (
    <main className="admin-dashboard">
      <section className="admin-hero">
        <div>
          <span className="admin-eyebrow">ESPACE ADMINISTRATEUR</span>
          <h1>Bonjour{user?.first_name ? `, ${user.first_name}` : ''}</h1>
          <p>
            {currentTenant?.name || 'Votre entreprise'} · Le pilotage de vos
            opérations, de votre équipe et de vos succursales.
          </p>
        </div>
        <div className="admin-hero-mark" aria-hidden="true">A</div>
      </section>

      {!loading && errors.length > 0 && (
        <div className="admin-alert" role="alert">
          Certaines données n’ont pas pu être chargées : {errors.join(', ')}.
        </div>
      )}

      <section className="admin-metrics" aria-label="Indicateurs des 30 derniers jours">
        <MetricCard
          label="Chiffre d’affaires"
          value={loading ? '…' : money(totals.gross_revenue, currency)}
          detail="Commandes et ventes POS · 30 jours"
          icon="↗"
          tone="warm"
        />
        <MetricCard
          label="Transactions"
          value={loading ? '…' : totals.total_transactions ?? '—'}
          detail={loading
            ? 'Chargement des indicateurs…'
            : `${totals.orders_count ?? 0} commandes · ${totals.pos_sales_count ?? 0} ventes POS`}
          icon="▤"
          tone="blue"
        />
        <MetricCard
          label="Succursales actives"
          value={loading ? '…' : activeBranches}
          detail={loading
            ? 'Chargement des succursales…'
            : `${branches.length} succursale(s) répertoriée(s)`}
          icon="⌂"
          tone="green"
        />
        <MetricCard
          label="Équipe"
          value={loading ? '…' : employeesTotal}
          detail="Comptes employés du tenant"
          icon="♟"
          tone="gold"
        />
      </section>

      <section className="admin-overview-grid">
        <article className="card admin-panel admin-revenue">
          <div className="admin-panel-heading">
            <div>
              <span className="admin-eyebrow">PERFORMANCE</span>
              <h2>Évolution du chiffre d’affaires</h2>
            </div>
            <Link to="/admin/analytics">Analyses détaillées →</Link>
          </div>
          {loading ? (
            <div className="admin-empty">Chargement des indicateurs…</div>
          ) : chartValues.length ? (
            <div className="admin-chart" aria-label="Chiffre d’affaires journalier">
              {chartValues.map(([day, revenue]) => (
                <div
                  className="admin-chart-column"
                  key={day}
                  title={`${day} : ${money(revenue, currency)}`}
                >
                  <div className="admin-chart-bar-wrap">
                    <div
                      className="admin-chart-bar"
                      style={{ height: `${Math.max((revenue / maxRevenue) * 100, 3)}%` }}
                    />
                  </div>
                  <span>
                    {new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit' })
                      .format(new Date(`${day}T12:00:00`))}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="admin-empty">Aucune donnée pour cette période.</div>
          )}
        </article>

        <article className="card admin-panel admin-orders">
          <div className="admin-panel-heading">
            <div>
              <span className="admin-eyebrow">ACTIVITÉ RÉCENTE</span>
              <h2>Dernières commandes</h2>
            </div>
            <Link to="/admin/orders">Tout voir →</Link>
          </div>
          {loading ? (
            <div className="admin-empty">Chargement des commandes…</div>
          ) : orders.length ? (
            <div className="admin-order-list">
              {orders.slice(0, 5).map((order) => (
                <Link className="admin-order-row" to="/admin/orders" key={order.id}>
                  <span className="admin-order-avatar">
                    #{String(order.order_number || '').slice(-3)}
                  </span>
                  <span className="admin-order-main">
                    <strong>{order.order_number}</strong>
                    <small>{order.customer_email || 'Client'} · {dateLabel(order.created_at)}</small>
                  </span>
                  <span className={`admin-order-status status-${order.status || 'unknown'}`}>
                    {order.status || '—'}
                  </span>
                  <strong className="admin-order-total">{money(order.grand_total, currency)}</strong>
                </Link>
              ))}
            </div>
          ) : (
            <div className="admin-empty">Aucune commande récente.</div>
          )}
        </article>
      </section>

      <section className="admin-shortcuts" aria-label="Accès rapides">
        <div className="admin-section-heading">
          <div>
            <span className="admin-eyebrow">VOTRE ESPACE</span>
            <h2>Accès rapides</h2>
          </div>
        </div>
        <div className="admin-shortcut-grid">
          {QUICK_LINKS.map((item) => (
            <Link className="card admin-shortcut" to={item.to} key={item.to}>
              <span className="admin-shortcut-icon" aria-hidden="true">{item.icon}</span>
              <span>
                <strong>{item.title}</strong>
                <small>{item.detail}</small>
              </span>
              <span className="admin-shortcut-arrow" aria-hidden="true">→</span>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}

const HIDDEN_DELETE_MODULES = [
  'products',
  'categories',
  'variants',
  'ingredients',
  'recipes',
  'recipe-items',
  'suppliers',
  'purchase-items',
  'customers',
];

export function AdminModulePage() {
  const { module } = useParams();
  return (
    <BusinessOwnerModulePage
      eyebrow="ESPACE ADMINISTRATEUR"
      hiddenDeleteModules={HIDDEN_DELETE_MODULES}
      hiddenActions={['purchases:cancel']}
      moduleOverride={module}
    />
  );
}
