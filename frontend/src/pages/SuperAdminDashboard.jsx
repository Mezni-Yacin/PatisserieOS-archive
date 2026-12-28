import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getPlatformSummary, listPlatformPayments } from '../api/platform';
import { listTenants } from '../api/tenants';
import { useAuth } from '../context/AuthContext';
import './SuperAdminPages.css';
import './SuperAdminDashboard.css';

const rows = (response) => response?.results || response || [];
const money = (value) =>
  new Intl.NumberFormat('fr-TN', {
    style: 'currency',
    currency: 'TND',
    maximumFractionDigits: 3,
  }).format(Number(value || 0));
const date = (value) =>
  value
    ? new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' }).format(
        new Date(value)
      )
    : '—';

export default function SuperAdminDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);
  const [tenants, setTenants] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      getPlatformSummary(),
      listTenants({ page_size: 5 }),
      listPlatformPayments({ page_size: 5 }),
    ])
      .then(([summaryResponse, tenantsResponse, paymentResponse]) => {
        setSummary(summaryResponse);
        setTenants(rows(tenantsResponse));
        setPayments(rows(paymentResponse));
      })
      .catch((requestError) => {
        setError(
          requestError.response?.data?.detail ||
            requestError.response?.data?.error ||
            'Impossible de charger les données de la plateforme.'
        );
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="console-state">Préparation de la vue d’ensemble…</div>;
  }
  if (error) return <div className="auth-error">{error}</div>;

  return (
    <div className="super-dashboard">
      <section className="super-dashboard-hero">
        <div className="super-dashboard-hero-copy">
          <span className="console-eyebrow">CENTRE DE PILOTAGE · PATISSERIEOS</span>
          <h1>Bonjour{user?.first_name ? `, ${user.first_name}` : ''}</h1>
          <p>
            Voici la situation de votre plateforme. Gérez vos entreprises,
            abonnements et opérations SaaS depuis un seul espace.
          </p>
          <button className="btn super-dashboard-hero-button" onClick={() => navigate('/tenants')}>
            Explorer les entreprises <span aria-hidden="true">→</span>
          </button>
        </div>
        <div className="super-dashboard-orbit" aria-hidden="true">
          <span className="orbit orbit-one" />
          <span className="orbit orbit-two" />
          <span className="orbit orbit-three" />
          <span className="orbit-center">P</span>
        </div>
      </section>

      <div className="super-dashboard-heading">
        <div>
          <div className="console-eyebrow">SYNTHÈSE</div>
          <h2>Indicateurs plateforme</h2>
        </div>
        <span className="super-dashboard-date">
          Mise à jour · {new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full' }).format(new Date())}
        </span>
      </div>

      <div className="console-kpi-grid super-dashboard-kpis">
        <Kpi
          label="Revenu mensuel récurrent"
          value={money(summary?.monthly_recurring_revenue)}
          detail="Abonnements actifs, base mensuelle"
          icon="↗"
          tone="brown"
        />
        <Kpi
          label="Entreprises actives"
          value={`${summary?.tenants?.active || 0} / ${summary?.tenants?.total || 0}`}
          detail="Comptes de la plateforme"
          icon="▦"
          tone="green"
        />
        <Kpi
          label="Abonnements actifs"
          value={summary?.subscriptions?.active || 0}
          detail={`${summary?.subscriptions?.trialing || 0} en période d’essai`}
          icon="⟳"
          tone="blue"
        />
        <Kpi
          label="Paiements encaissés"
          value={money(summary?.paid_total)}
          detail={`${summary?.unpaid_invoices || 0} facture(s) à régler`}
          icon="◈"
          tone="gold"
        />
      </div>

      <div className="super-dashboard-content">
        <section className="card super-dashboard-panel">
          <div className="console-section-heading">
            <div>
              <h2 className="card-title">Entreprises récentes</h2>
              <p className="page-subtitle">Les derniers comptes créés sur la plateforme.</p>
            </div>
            <button className="console-text-button" onClick={() => navigate('/tenants')}>
              Voir tout →
            </button>
          </div>
          {tenants.length === 0 ? (
            <div className="console-empty-inline">Aucune entreprise enregistrée.</div>
          ) : (
            <div className="super-dashboard-tenant-list">
              {tenants.map((tenant) => (
                <button
                  className="super-dashboard-tenant"
                  key={tenant.id}
                  onClick={() => navigate(`/tenants/${tenant.id}`)}
                >
                  <span className="super-dashboard-tenant-avatar">
                    {tenant.name?.[0]?.toUpperCase() || 'E'}
                  </span>
                  <span className="super-dashboard-tenant-info">
                    <strong>{tenant.name}</strong>
                    <small>{tenant.slug} · {tenant.email}</small>
                  </span>
                  <span className={`super-dashboard-tenant-status ${tenant.status === 'active' ? 'is-active' : ''}`}>
                    {tenant.status}
                  </span>
                  <span className="super-dashboard-chevron" aria-hidden="true">→</span>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="card super-dashboard-panel">
          <div className="console-section-heading">
            <div>
              <h2 className="card-title">Paiements récents</h2>
              <p className="page-subtitle">Transactions SaaS saisies manuellement.</p>
            </div>
            <button className="console-text-button" onClick={() => navigate('/payments')}>
              Gérer →
            </button>
          </div>
          {payments.length === 0 ? (
            <div className="console-empty-inline">Aucun paiement enregistré.</div>
          ) : (
            <div className="super-dashboard-payment-list">
              {payments.map((payment) => (
                <div className="super-dashboard-payment" key={payment.id}>
                  <span className="super-dashboard-payment-icon">↗</span>
                  <span className="super-dashboard-payment-info">
                    <strong>{payment.tenant_name}</strong>
                    <small>{payment.plan_code} · {date(payment.created_at)}</small>
                  </span>
                  <span className="super-dashboard-payment-amount">
                    {money(payment.amount)}
                    <small>{payment.status}</small>
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="super-dashboard-quick-actions">
        <QuickAction title="Ajouter une entreprise" description="Créer un nouveau compte client." icon="＋" onClick={() => navigate('/tenants')} />
        <QuickAction title="Créer un abonnement" description="Associer un plan à une entreprise." icon="◇" onClick={() => navigate('/subscriptions')} />
        <QuickAction title="Ouvrir le support" description="Traiter les demandes des clients." icon="◌" onClick={() => navigate('/support')} />
        <QuickAction title="Publier une annonce" description="Informer une ou plusieurs entreprises." icon="◉" onClick={() => navigate('/announcements')} />
      </section>
    </div>
  );
}

function Kpi({ label, value, detail, icon, tone }) {
  return (
    <article className={`card super-dashboard-kpi tone-${tone}`}>
      <div className="super-dashboard-kpi-top">
        <span>{label}</span>
        <span className="super-dashboard-kpi-icon">{icon}</span>
      </div>
      <strong>{value}</strong>
      <small>{detail}</small>
    </article>
  );
}

function QuickAction({ title, description, icon, onClick }) {
  return (
    <button className="card super-dashboard-action" onClick={onClick}>
      <span className="super-dashboard-action-icon">{icon}</span>
      <span><strong>{title}</strong><small>{description}</small></span>
      <span className="super-dashboard-chevron" aria-hidden="true">→</span>
    </button>
  );
}
