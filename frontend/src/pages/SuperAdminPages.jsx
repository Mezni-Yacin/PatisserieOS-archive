import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  archiveAnnouncement,
  createAnnouncement,
  createPlatformPayment,
  createTicketMessage,
  deleteAnnouncement,
  getAuditSummary,
  getGlobalMetricsSummary,
  getPlatformSettings,
  getTenantModules,
  listAnnouncements,
  listAuditLogs,
  listDailyMetrics,
  listPlatformInvoices,
  listPlatformPayments,
  listSupportTickets,
  listTicketMessages,
  markPlatformPaymentFailed,
  markPlatformPaymentPaid,
  publishAnnouncement,
  refundPlatformPayment,
  resetTenantModule,
  setTenantModule,
  updatePlatformSettings,
  updateSupportTicket,
} from '../api/platform';
import { listSubscriptions } from '../api/saas';
import { getTenant } from '../api/tenants';
import { listBranches } from '../api/branches';
import { listUsers } from '../api/users';
import { useTenant } from '../context/TenantContext';
import './SuperAdminPages.css';

const unwrap = (response) => response?.results || response || [];
const money = (value, currency = 'TND') =>
  new Intl.NumberFormat('fr-TN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 3,
  }).format(Number(value || 0));
const date = (value) =>
  value
    ? new Intl.DateTimeFormat('fr-FR', {
        dateStyle: 'medium',
        timeStyle: value.includes?.('T') ? 'short' : undefined,
      }).format(new Date(value))
    : '—';
const errorMessage = (error, fallback) =>
  error.response?.data?.detail ||
  error.response?.data?.error ||
  fallback;

function PageHeading({ eyebrow = 'ESPACE SUPER ADMIN', title, description, action }) {
  return (
    <div className="page-header">
      <div>
        <div className="console-eyebrow">{eyebrow}</div>
        <h1 className="page-title">{title}</h1>
        <p className="page-subtitle">{description}</p>
      </div>
      {action}
    </div>
  );
}

function LoadState({ loading, error, empty, children }) {
  if (loading) return <div className="console-state">Chargement des données…</div>;
  if (error) return <div className="auth-error">{error}</div>;
  if (empty) return <div className="console-state">{empty}</div>;
  return children;
}

function Status({ children, kind = 'neutral' }) {
  return <span className={`console-status console-status-${kind}`}>{children}</span>;
}

function SectionCard({ title, description, action, children }) {
  return (
    <section className="card console-section">
      <div className="console-section-heading">
        <div>
          <h2 className="card-title">{title}</h2>
          {description && <p className="page-subtitle">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function SearchBox({ value, onChange, placeholder = 'Rechercher…' }) {
  return (
    <label className="console-search">
      <span aria-hidden="true">⌕</span>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
      />
    </label>
  );
}

export function BusinessOwnersManagement() {
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    listUsers({ page_size: 200 })
      .then((response) => setUsers(unwrap(response)))
      .catch((requestError) => setError(errorMessage(requestError, 'Impossible de charger les propriétaires.')))
      .finally(() => setLoading(false));
  }, []);

  const owners = useMemo(
    () =>
      users
        .map((user) => ({
          ...user,
          ownerRoles: (user.roles || []).filter(
            (role) => role.code === 'BUSINESS_OWNER' && role.is_active
          ),
        }))
        .filter((user) => user.ownerRoles.length > 0)
        .filter((user) =>
          `${user.full_name} ${user.email} ${user.ownerRoles
            .map((role) => role.tenant || '')
            .join(' ')}`
            .toLowerCase()
            .includes(query.toLowerCase())
        ),
    [users, query]
  );

  return (
    <>
      <PageHeading
        title="Propriétaires"
        description="Comptes Business Owner et entreprises auxquelles ils sont rattachés."
        action={
          <button className="btn btn-primary" onClick={() => navigate('/role-assignments')}>
            + Affecter un propriétaire
          </button>
        }
      />
      <div className="console-toolbar">
        <SearchBox value={query} onChange={setQuery} placeholder="Nom, email ou entreprise" />
        <span className="console-result-count">{owners.length} propriétaire(s)</span>
      </div>
      <LoadState loading={loading} error={error} empty={owners.length === 0 ? 'Aucun propriétaire correspondant.' : ''}>
        <div className="card console-table-wrap">
          <table>
            <thead>
              <tr><th>Propriétaire</th><th>Entreprise(s)</th><th>Accès</th><th /></tr>
            </thead>
            <tbody>
              {owners.map((owner) => (
                <tr key={owner.id}>
                  <td>
                    <strong>{owner.full_name || '—'}</strong>
                    <span className="console-cell-subtitle">{owner.email}</span>
                  </td>
                  <td>{owner.ownerRoles.map((role) => role.tenant || 'Plateforme').join(', ')}</td>
                  <td><Status kind={owner.is_active ? 'success' : 'danger'}>{owner.is_active ? 'Actif' : 'Inactif'}</Status></td>
                  <td><button className="btn btn-secondary btn-small" onClick={() => navigate('/users')}>Voir le compte</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </LoadState>
    </>
  );
}

export function TenantDetailsManagement() {
  const { tenantId } = useParams();
  const { currentTenant, selectTenant } = useTenant();
  const [tenant, setTenant] = useState(null);
  const [subscriptions, setSubscriptions] = useState([]);
  const [branches, setBranches] = useState([]);
  const [activity, setActivity] = useState(null);
  const [activityError, setActivityError] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getTenant(tenantId)
      .then(setTenant)
      .catch((requestError) => setError(errorMessage(requestError, 'Entreprise introuvable.')))
      .finally(() => setLoading(false));
  }, [tenantId]);

  useEffect(() => {
    if (!tenant) return;
    if (currentTenant?.slug !== tenant.slug) selectTenant(tenant);
  }, [tenant, currentTenant?.slug, selectTenant]);

  useEffect(() => {
    if (!tenant) return;
    listSubscriptions({ tenant: tenant.id, page_size: 5 })
      .then((response) => setSubscriptions(unwrap(response)))
      .catch((requestError) => setError(errorMessage(requestError, 'Impossible de charger les abonnements.')));
  }, [tenant]);

  useEffect(() => {
    if (!tenant || currentTenant?.slug !== tenant.slug) return;
    listBranches({ page_size: 100 })
      .then((response) => setBranches(unwrap(response)))
      .catch((requestError) => setError(errorMessage(requestError, 'Impossible de charger les succursales.')));
  }, [tenant, currentTenant?.slug]);

  useEffect(() => {
    if (!tenant) return;
    const end = new Date();
    const start = new Date(end);
    start.setDate(end.getDate() - 29);
    getGlobalMetricsSummary({
      tenant: tenant.id,
      date_from: start.toISOString().slice(0, 10),
      date_to: end.toISOString().slice(0, 10),
    })
      .then(setActivity)
      .catch((requestError) => setActivityError(errorMessage(requestError, 'Activité indisponible.')))
  }, [tenant]);

  if (loading) return <div className="console-state">Chargement de l’entreprise…</div>;
  if (error && !tenant) return <div className="auth-error">{error}</div>;
  if (!tenant) return <div className="console-state">Entreprise introuvable.</div>;

  const subscription = subscriptions[0];
  return (
    <>
      <PageHeading
        eyebrow="ENTREPRISE"
        title={tenant.name}
        description={`${tenant.slug} · Créée le ${date(tenant.created_at)}`}
        action={<Link className="btn btn-secondary" to="/tenants">← Toutes les entreprises</Link>}
      />
      {error && <div className="auth-error">{error}</div>}
      <div className="console-kpi-grid">
        <Kpi label="Statut" value={<Status kind={tenant.status === 'active' ? 'success' : 'warning'}>{tenant.status}</Status>} detail={tenant.is_active ? 'Compte activé' : 'Compte désactivé'} />
        <Kpi label="Abonnement" value={subscription?.plan_code || 'Aucun'} detail={subscription?.status || 'Aucune souscription'} />
        <Kpi label="Succursales" value={branches.length} detail="Points de vente rattachés" />
        <Kpi label="Transactions (30 j)" value={activityError ? '—' : activity?.totals?.total_transactions ?? '…'} detail={activityError || `${money(activity?.totals?.gross_revenue)} de chiffre d’affaires brut`} />
      </div>
      <div className="console-two-column">
        <SectionCard title="Informations de l’entreprise">
          <dl className="console-detail-list">
            <div><dt>Email</dt><dd>{tenant.email || '—'}</dd></div>
            <div><dt>Téléphone</dt><dd>{tenant.phone || '—'}</dd></div>
            <div><dt>Raison sociale</dt><dd>{tenant.legal_name || '—'}</dd></div>
            <div><dt>Matricule fiscal</dt><dd>{tenant.tax_id || '—'}</dd></div>
            <div><dt>Devise</dt><dd>{tenant.default_currency || 'TND'}</dd></div>
            <div><dt>Langue</dt><dd>{tenant.default_language || 'fr'}</dd></div>
          </dl>
        </SectionCard>
        <SectionCard title="Abonnement actuel">
          {subscription ? (
            <div className="console-subscription-card">
              <div className="console-plan-icon">✦</div>
              <div><strong>{subscription.plan_code}</strong><span>{subscription.billing_cycle === 'yearly' ? 'Facturation annuelle' : 'Facturation mensuelle'}</span></div>
              <Status kind={subscription.status === 'active' ? 'success' : 'warning'}>{subscription.status}</Status>
            </div>
          ) : <p className="console-muted">Aucun abonnement n’est associé à cette entreprise.</p>}
          <Link to="/subscriptions" className="console-text-link">Gérer les abonnements →</Link>
        </SectionCard>
      </div>
      <SectionCard
        title="Succursales"
        description="Points de vente associés à cette entreprise."
        action={<Link className="btn btn-secondary btn-small" to="/branches">Gérer les succursales</Link>}
      >
        {branches.length === 0 ? (
          <div className="console-empty-inline">Aucune succursale configurée.</div>
        ) : (
          <div className="console-branch-grid">
            {branches.map((branch) => (
              <div className="console-branch-card" key={branch.id}>
                <span className="console-plan-icon">⌂</span>
                <div><strong>{branch.name?.fr || branch.code}</strong><span>{branch.code} · {branch.city}</span></div>
                <Status kind={branch.is_active ? 'success' : 'neutral'}>{branch.is_active ? 'Active' : 'Inactive'}</Status>
              </div>
            ))}
          </div>
        )}
      </SectionCard>
    </>
  );
}

export function PlatformPaymentsManagement() {
  const [payments, setPayments] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [form, setForm] = useState({ subscription: '', amount: '', method: 'bank_transfer', reference: '', notes: '' });

  const loadAll = () => {
    Promise.all([
      listPlatformPayments({ page_size: 100 }),
      listSubscriptions({ page_size: 100 }),
    ])
      .then(([paymentResponse, subscriptionResponse]) => {
        setPayments(unwrap(paymentResponse));
        setSubscriptions(unwrap(subscriptionResponse));
      })
      .catch((requestError) => setError(errorMessage(requestError, 'Impossible de charger les paiements.')))
      .finally(() => setLoading(false));
  };

  const refreshAll = () => {
    setLoading(true);
    setError('');
    loadAll();
  };

  useEffect(loadAll, []);

  const savePayment = async (event) => {
    event.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      await createPlatformPayment({ ...form, amount: form.amount });
      setShowForm(false);
      setForm({ subscription: '', amount: '', method: 'bank_transfer', reference: '', notes: '' });
      refreshAll();
    } catch (requestError) {
      setFormError(errorMessage(requestError, 'Impossible d’enregistrer le paiement.'));
    } finally {
      setSaving(false);
    }
  };

  const actOnPayment = async (payment, action) => {
    const actionNames = { paid: 'confirmer le paiement', refund: 'rembourser ce paiement', failed: 'déclarer ce paiement échoué' };
    if (!window.confirm(`Voulez-vous ${actionNames[action]} ?`)) return;
    try {
      if (action === 'paid') await markPlatformPaymentPaid(payment.id);
      if (action === 'refund') await refundPlatformPayment(payment.id);
      if (action === 'failed') await markPlatformPaymentFailed(payment.id);
      refreshAll();
    } catch (requestError) {
      window.alert(errorMessage(requestError, 'Cette action est impossible.'));
    }
  };

  const subscriptionOptions = subscriptions.filter((subscription) =>
    !form.subscription || subscription.id === form.subscription
  );
  const filteredPayments = payments.filter((payment) =>
    (!statusFilter || payment.status === statusFilter) &&
    `${payment.tenant_name} ${payment.tenant_slug} ${payment.plan_code} ${payment.reference} ${payment.status}`
      .toLowerCase()
      .includes(query.toLowerCase())
  );

  return (
    <>
      <PageHeading
        title="Paiements SaaS"
        description="Registre manuel des transactions, confirmations et remboursements."
        action={<button className="btn btn-primary" onClick={() => setShowForm((shown) => !shown)}>+ Enregistrer un paiement</button>}
      />
      {showForm && (
        <SectionCard title="Nouveau paiement" description="Le paiement reste en attente jusqu’à sa confirmation par un administrateur.">
          <form className="console-form-grid" onSubmit={savePayment}>
            <label className="console-field"><span>Abonnement</span><select required value={form.subscription} onChange={(event) => {
              const selected = subscriptions.find((item) => item.id === event.target.value);
              setForm((current) => ({ ...current, subscription: event.target.value, amount: selected?.price_at_subscription || '' }));
            }}><option value="">Choisir un abonnement</option>{subscriptions.map((item) => <option key={item.id} value={item.id}>{item.tenant_slug} · {item.plan_code} · {item.status}</option>)}</select></label>
            <label className="console-field"><span>Montant (TND)</span><input type="number" min="0.001" step="0.001" required value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} /></label>
            <label className="console-field"><span>Mode de règlement</span><select value={form.method} onChange={(event) => setForm({ ...form, method: event.target.value })}><option value="bank_transfer">Virement bancaire</option><option value="cash">Espèces</option><option value="card">Carte confirmée hors plateforme</option><option value="other">Autre</option></select></label>
            <label className="console-field"><span>Référence</span><input value={form.reference} onChange={(event) => setForm({ ...form, reference: event.target.value })} placeholder="Référence de transaction" /></label>
            <label className="console-field console-field-wide"><span>Note interne</span><textarea rows="2" value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} /></label>
            {formError && <div className="auth-error console-field-wide">{formError}</div>}
            <div className="console-form-actions console-field-wide"><button className="btn btn-primary" disabled={saving || subscriptionOptions.length === 0}>{saving ? 'Enregistrement…' : 'Enregistrer le paiement'}</button><button type="button" className="btn btn-secondary" onClick={() => setShowForm(false)}>Annuler</button></div>
          </form>
          {subscriptions.length === 0 && <p className="console-inline-note">Aucun abonnement à facturer. <Link to="/subscriptions">Créer un abonnement</Link>.</p>}
        </SectionCard>
      )}
      <div className="console-toolbar">
        <SearchBox value={query} onChange={setQuery} placeholder="Entreprise, plan, référence" />
        <select className="console-filter" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
          <option value="">Tous les statuts</option>
          <option value="pending">En attente</option>
          <option value="paid">Payé</option>
          <option value="failed">Échoué</option>
          <option value="refunded">Remboursé</option>
        </select>
        <span className="console-result-count">{filteredPayments.length} transaction(s)</span>
        <span className="console-inline-note">Les factures sont créées automatiquement à l’enregistrement.</span>
      </div>
      <LoadState loading={loading} error={error} empty={filteredPayments.length === 0 ? (payments.length ? 'Aucun paiement ne correspond aux filtres.' : 'Aucun paiement enregistré.') : ''}>
        <div className="card console-table-wrap"><table><thead><tr><th>Entreprise</th><th>Abonnement</th><th>Montant</th><th>Mode</th><th>Référence</th><th>Statut</th><th>Date</th><th>Actions</th></tr></thead><tbody>
          {filteredPayments.map((payment) => (
            <tr key={payment.id}>
              <td><strong>{payment.tenant_name}</strong><span className="console-cell-subtitle">{payment.tenant_slug}</span></td>
              <td>{payment.plan_code}</td><td>{money(payment.amount, payment.currency)}</td><td>{payment.method.replace('_', ' ')}</td><td>{payment.reference || '—'}</td>
              <td><Status kind={payment.status === 'paid' ? 'success' : payment.status === 'pending' ? 'warning' : payment.status === 'refunded' ? 'danger' : 'neutral'}>{payment.status}</Status></td>
              <td>{date(payment.paid_at || payment.created_at)}</td>
              <td className="console-actions">
                {payment.status === 'pending' && <><button className="btn btn-secondary btn-small" onClick={() => actOnPayment(payment, 'paid')}>Confirmer</button><button className="btn btn-secondary btn-small" onClick={() => actOnPayment(payment, 'failed')}>Échoué</button></>}
                {payment.status === 'paid' && <button className="btn btn-danger btn-small" onClick={() => actOnPayment(payment, 'refund')}>Rembourser</button>}
              </td>
            </tr>
          ))}
        </tbody></table></div>
      </LoadState>
    </>
  );
}

export function PlatformInvoicesManagement() {
  const [invoices, setInvoices] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    listPlatformInvoices({ page_size: 200 })
      .then((response) => setInvoices(unwrap(response)))
      .catch((requestError) => setError(errorMessage(requestError, 'Impossible de charger les factures.')))
      .finally(() => setLoading(false));
  }, []);

  const filtered = invoices.filter((invoice) =>
    (!statusFilter || invoice.status === statusFilter) &&
    `${invoice.number} ${invoice.tenant_name} ${invoice.tenant_slug} ${invoice.plan_code}`.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <>
      <PageHeading title="Facturation SaaS" description="Factures générées lors de l’enregistrement des paiements et leur historique." />
      <div className="console-toolbar">
        <SearchBox value={query} onChange={setQuery} placeholder="N° facture ou entreprise" />
        <select className="console-filter" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="">Tous les statuts</option><option value="issued">Émise</option><option value="paid">Payée</option><option value="void">Annulée</option></select>
        <span className="console-result-count">{filtered.length} facture(s)</span>
      </div>
      <LoadState loading={loading} error={error} empty={filtered.length === 0 ? 'Aucune facture pour ces critères.' : ''}>
        <div className="card console-table-wrap"><table><thead><tr><th>Facture</th><th>Entreprise</th><th>Plan</th><th>Montant</th><th>Émise le</th><th>Échéance</th><th>Statut</th></tr></thead><tbody>
          {filtered.map((invoice) => <tr key={invoice.id}><td><strong>{invoice.number}</strong></td><td>{invoice.tenant_name}<span className="console-cell-subtitle">{invoice.tenant_slug}</span></td><td>{invoice.plan_code}</td><td>{money(invoice.amount, invoice.currency)}</td><td>{date(invoice.issued_at)}</td><td>{date(invoice.due_at)}</td><td><Status kind={invoice.status === 'paid' ? 'success' : invoice.status === 'void' ? 'danger' : 'warning'}>{invoice.status}</Status></td></tr>)}
        </tbody></table></div>
      </LoadState>
    </>
  );
}

export function PlatformModulesManagement() {
  const { tenants } = useTenant();
  const [tenantSlug, setTenantSlug] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [savingCode, setSavingCode] = useState('');

  useEffect(() => {
    if (!tenantSlug) return undefined;
    let active = true;
    getTenantModules(tenantSlug)
      .then((response) => {
        if (active) setData(response);
      })
      .catch((requestError) => {
        if (active) setError(errorMessage(requestError, 'Impossible de charger les modules.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [tenantSlug]);

  const saveModule = async (module, action) => {
    setSavingCode(module.code);
    setError('');
    try {
      const response = action === 'reset'
        ? await resetTenantModule(tenantSlug, module.code)
        : await setTenantModule({
            tenant: tenantSlug,
            module_code: module.code,
            enabled: action === 'enable',
          });
      setData(response);
    } catch (requestError) {
      setError(errorMessage(requestError, 'Impossible de modifier ce module.'));
    } finally {
      setSavingCode('');
    }
  };

  return (
    <>
      <PageHeading title="Modules SaaS" description="Gérez les exceptions enregistrées par entreprise par rapport aux fonctionnalités de son plan." />
      <p className="console-inline-note" role="note">
        Les exceptions sont sauvegardées et journalisées. Elles ne bloquent pas encore automatiquement les routes métier.
      </p>
      <SectionCard title="Entreprise" description="Choisissez une entreprise pour afficher ses modules et ses paramètres effectifs.">
        <label className="console-field console-select-short"><span>Entreprise</span><select value={tenantSlug} onChange={(event) => {
          const nextTenantSlug = event.target.value;
          if (nextTenantSlug === tenantSlug) return;
          setData(null);
          setError('');
          setLoading(Boolean(nextTenantSlug));
          setTenantSlug(nextTenantSlug);
        }}><option value="">Choisir une entreprise</option>{tenants.map((tenant) => <option key={tenant.id} value={tenant.slug}>{tenant.name}</option>)}</select></label>
        {data && <div className="console-plan-context">Plan actuel : <strong>{data.plan_code || 'Aucun abonnement actif'}</strong></div>}
      </SectionCard>
      {error && <div className="auth-error">{error}</div>}
      {loading ? <div className="console-state">Chargement des modules…</div> : data && (
        <div className="console-module-grid">
          {data.modules.map((module) => (
            <article className="card console-module-card" key={module.code}>
              <div className="console-module-top"><span className={`console-module-indicator ${module.enabled ? 'is-enabled' : ''}`} /><Status kind={module.enabled ? 'success' : 'neutral'}>{module.enabled ? 'Activé' : 'Désactivé'}</Status></div>
              <h2>{module.label}</h2>
              <p>Valeur du plan : <strong>{module.plan_enabled ? 'Activé' : 'Désactivé'}</strong></p>
              <div className="console-module-actions">
                <button className={`btn ${module.enabled ? 'btn-secondary' : 'btn-primary'} btn-small`} disabled={savingCode === module.code} onClick={() => saveModule(module, module.enabled ? 'disable' : 'enable')}>{savingCode === module.code ? 'Mise à jour…' : module.enabled ? 'Désactiver' : 'Activer'}</button>
                {module.overridden && <button className="console-text-button" disabled={savingCode === module.code} onClick={() => saveModule(module, 'reset')}>Réinitialiser au plan</button>}
              </div>
            </article>
          ))}
        </div>
      )}
      {!tenantSlug && <div className="console-state">Sélectionnez une entreprise pour gérer ses modules.</div>}
    </>
  );
}

export function PlatformSettingsManagement() {
  const [settings, setSettings] = useState([]);
  const [values, setValues] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const loadSettings = () => {
    getPlatformSettings()
      .then((response) => {
        setSettings(response.settings);
        setValues(Object.fromEntries(response.settings.map((entry) => [entry.key, entry.value])));
      })
      .catch((requestError) => setError(errorMessage(requestError, 'Impossible de charger les paramètres.')))
      .finally(() => setLoading(false));
  };
  useEffect(loadSettings, []);

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setSuccess(false);
    try {
      await updatePlatformSettings(values);
      setSuccess(true);
    } catch (requestError) {
      setError(errorMessage(requestError, 'Impossible d’enregistrer les paramètres.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeading title="Paramètres plateforme" description="Configuration générale, coordonnées d’assistance et paramètres SaaS par défaut." />
      <LoadState loading={loading} error={error}>
        <form onSubmit={save}>
          <div className="console-settings-grid">
            {settings.map((setting) => {
              const isBoolean = typeof setting.value === 'boolean';
              const isNumber = typeof setting.value === 'number';
              return (
                <label className={`card console-setting-card ${isBoolean ? 'console-setting-toggle' : ''}`} key={setting.key}>
                  <span className="console-setting-label">{setting.label}</span>
                  {isBoolean ? (
                    <input type="checkbox" checked={Boolean(values[setting.key])} onChange={(event) => setValues({ ...values, [setting.key]: event.target.checked })} />
                  ) : (
                    <input type={isNumber ? 'number' : setting.key === 'support_email' ? 'email' : 'text'} min={isNumber ? 0 : undefined} max={setting.key === 'default_trial_days' ? 365 : undefined} value={values[setting.key] ?? ''} onChange={(event) => {
                      const value = event.target.value;
                      const normalized = ['default_currency', 'invoice_prefix'].includes(setting.key)
                        ? value.toUpperCase()
                        : isNumber ? Number(value) : value;
                      setValues({ ...values, [setting.key]: normalized });
                    }} />
                  )}
                  <small>{setting.key === 'maintenance_mode'
                    ? 'Ce réglage est enregistré, mais le blocage automatique des accès n’est pas encore appliqué.'
                    : `Clé de configuration : ${setting.key}`}</small>
                </label>
              );
            })}
          </div>
          {error && <div className="auth-error console-form-feedback">{error}</div>}
          {success && <div className="console-success console-form-feedback">Paramètres enregistrés.</div>}
          <div className="console-form-actions"><button className="btn btn-primary" disabled={saving}>{saving ? 'Enregistrement…' : 'Enregistrer les paramètres'}</button></div>
        </form>
      </LoadState>
    </>
  );
}

export function PlatformAnnouncementsManagement() {
  const { tenants } = useTenant();
  const [announcements, setAnnouncements] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: '',
    body: '',
    severity: 'info',
    tenant: '',
    starts_at: '',
    ends_at: '',
  });

  const loadAnnouncements = () => {
    listAnnouncements({ page_size: 100 })
      .then((response) => setAnnouncements(unwrap(response)))
      .catch((requestError) => setError(errorMessage(requestError, 'Impossible de charger les annonces.')))
      .finally(() => setLoading(false));
  };
  const refreshAnnouncements = () => {
    setLoading(true);
    setError('');
    loadAnnouncements();
  };
  useEffect(loadAnnouncements, []);

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      const payload = {
        ...form,
        tenant: form.tenant || null,
        ends_at: form.ends_at || null,
      };
      if (!payload.starts_at) delete payload.starts_at;
      await createAnnouncement(payload);
      setForm({
        title: '',
        body: '',
        severity: 'info',
        tenant: '',
        starts_at: '',
        ends_at: '',
      });
      setShowForm(false);
      refreshAnnouncements();
    } catch (requestError) {
      setFormError(errorMessage(requestError, 'Impossible de créer cette annonce.'));
    } finally {
      setSaving(false);
    }
  };

  const runAction = async (action, announcement) => {
    try {
      if (action === 'publish') await publishAnnouncement(announcement.id);
      if (action === 'archive') await archiveAnnouncement(announcement.id);
      if (action === 'delete') {
        if (!window.confirm('Supprimer définitivement cette annonce ?')) return;
        await deleteAnnouncement(announcement.id);
      }
      refreshAnnouncements();
    } catch (requestError) {
      window.alert(errorMessage(requestError, 'Action impossible.'));
    }
  };

  return (
    <>
      <PageHeading title="Annonces globales" description="Rédigez des communications de plateforme, ciblées sur toutes les entreprises ou une entreprise précise." action={<button className="btn btn-primary" onClick={() => setShowForm((shown) => !shown)}>+ Nouvelle annonce</button>} />
      {showForm && <SectionCard title="Rédiger une annonce" description="Une annonce globale s’applique à toutes les entreprises."><form className="console-form-grid" onSubmit={save}>
        <label className="console-field"><span>Titre</span><input required maxLength="160" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label>
        <label className="console-field"><span>Priorité</span><select value={form.severity} onChange={(event) => setForm({ ...form, severity: event.target.value })}><option value="info">Information</option><option value="warning">Avertissement</option><option value="critical">Critique</option></select></label>
        <label className="console-field"><span>Cible</span><select value={form.tenant} onChange={(event) => setForm({ ...form, tenant: event.target.value })}><option value="">Toutes les entreprises</option>{tenants.map((tenant) => <option key={tenant.id} value={tenant.id}>{tenant.name}</option>)}</select></label>
        <label className="console-field"><span>Début de diffusion (facultatif)</span><input type="datetime-local" value={form.starts_at} onChange={(event) => setForm({ ...form, starts_at: event.target.value })} /></label>
        <label className="console-field"><span>Fin de diffusion (facultatif)</span><input type="datetime-local" value={form.ends_at} onChange={(event) => setForm({ ...form, ends_at: event.target.value })} /></label>
        <label className="console-field console-field-wide"><span>Message</span><textarea required rows="4" maxLength="5000" value={form.body} onChange={(event) => setForm({ ...form, body: event.target.value })} /></label>
        {formError && <div className="auth-error console-field-wide">{formError}</div>}
        <div className="console-form-actions console-field-wide"><button className="btn btn-primary" disabled={saving}>{saving ? 'Enregistrement…' : 'Enregistrer comme brouillon'}</button><button type="button" className="btn btn-secondary" onClick={() => setShowForm(false)}>Annuler</button></div>
      </form></SectionCard>}
      <LoadState loading={loading} error={error} empty={announcements.length === 0 ? 'Aucune annonce créée.' : ''}>
        <div className="console-announcement-list">{announcements.map((announcement) => <article className="card console-announcement" key={announcement.id}>
          <div className="console-announcement-body"><div className="console-announcement-meta"><Status kind={announcement.severity === 'critical' ? 'danger' : announcement.severity === 'warning' ? 'warning' : 'neutral'}>{announcement.severity}</Status><Status kind={announcement.status === 'published' ? 'success' : announcement.status === 'archived' ? 'neutral' : 'warning'}>{announcement.status}</Status><span>{announcement.tenant_name || 'Toutes les entreprises'}</span><time>{date(announcement.created_at)}</time></div><h2>{announcement.title}</h2><p>{announcement.body}</p><span className="console-cell-subtitle">Diffusion : {date(announcement.starts_at)} — {date(announcement.ends_at)}</span></div>
          <div className="console-actions">{announcement.status === 'draft' && <button className="btn btn-primary btn-small" onClick={() => runAction('publish', announcement)}>Publier</button>}{announcement.status === 'published' && <button className="btn btn-secondary btn-small" onClick={() => runAction('archive', announcement)}>Archiver</button>}<button className="btn btn-danger btn-small" onClick={() => runAction('delete', announcement)}>Supprimer</button></div>
        </article>)}</div>
      </LoadState>
    </>
  );
}

export function PlatformSupportManagement() {
  const { tenants } = useTenant();
  const [tickets, setTickets] = useState([]);
  const [selected, setSelected] = useState(null);
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState('');
  const [internal, setInternal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [tenantFilter, setTenantFilter] = useState('');

  useEffect(() => {
    let active = true;
    listSupportTickets({ page_size: 100, ...(tenantFilter ? { tenant: tenantFilter } : {}) })
      .then((response) => {
        if (active) setTickets(unwrap(response));
      })
      .catch((requestError) => {
        if (active) setError(errorMessage(requestError, 'Impossible de charger les tickets.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [tenantFilter]);

  const openTicket = async (ticket) => {
    setSelected(ticket);
    setError('');
    try {
      const response = await listTicketMessages({ ticket: ticket.id, page_size: 100 });
      setMessages(unwrap(response));
    } catch (requestError) {
      setError(errorMessage(requestError, 'Impossible de charger les messages.'));
    }
  };

  const changeStatus = async (status) => {
    try {
      const updated = await updateSupportTicket(selected.id, { status });
      setSelected((current) => ({ ...current, ...updated }));
      setTickets((current) => current.map((ticket) => ticket.id === updated.id ? { ...ticket, ...updated } : ticket));
    } catch (requestError) {
      setError(errorMessage(requestError, 'Impossible de mettre à jour le ticket.'));
    }
  };

  const sendMessage = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const created = await createTicketMessage({
        ticket: selected.id,
        body: message,
        is_internal_note: internal,
      });
      setMessages((current) => [...current, created]);
      setMessage('');
    } catch (requestError) {
      setError(errorMessage(requestError, 'Impossible d’envoyer le message.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeading title="Support" description="Boîte de réception centralisée des demandes de toutes les entreprises." />
      {error && <div className="auth-error">{error}</div>}
      <div className="console-toolbar">
        <select
          className="console-filter"
          aria-label="Filtrer les tickets par entreprise"
          value={tenantFilter}
          onChange={(event) => {
            if (event.target.value === tenantFilter) return;
            setLoading(true);
            setError('');
            setTenantFilter(event.target.value);
            setSelected(null);
            setMessages([]);
          }}
        >
          <option value="">Toutes les entreprises</option>
          {tenants.map((tenant) => <option key={tenant.id} value={tenant.id}>{tenant.name}</option>)}
        </select>
        <span className="console-result-count">{tickets.length} ticket(s)</span>
      </div>
      <LoadState loading={loading} error="" empty={tickets.length === 0 ? 'Aucun ticket de support.' : ''}>
        <div className="console-support-layout">
          <div className="card console-ticket-list">
            {tickets.map((ticket) => <button className={`console-ticket-item ${selected?.id === ticket.id ? 'is-selected' : ''}`} key={ticket.id} onClick={() => openTicket(ticket)}>
              <div><strong>{ticket.subject}</strong><Status kind={ticket.priority === 'urgent' ? 'danger' : ticket.priority === 'high' ? 'warning' : 'neutral'}>{ticket.priority}</Status></div>
              <span>{ticket.tenant_slug} · {ticket.ticket_number}</span>
              <small>{date(ticket.last_message_at || ticket.created_at)}</small>
            </button>)}
          </div>
          {selected ? <section className="card console-ticket-detail">
            <div className="console-ticket-heading"><div><span className="console-eyebrow">{selected.ticket_number} · {selected.tenant_slug}</span><h2>{selected.subject}</h2><p>{selected.category} · {selected.priority}</p></div><select aria-label="Statut du ticket" value={selected.status} onChange={(event) => changeStatus(event.target.value)}><option value="open">Ouvert</option><option value="in_progress">En cours</option><option value="waiting_customer">En attente client</option><option value="resolved">Résolu</option><option value="closed">Fermé</option></select></div>
            <div className="console-message-list">{messages.map((entry) => <div className={`console-message ${entry.is_internal_note ? 'is-internal' : ''}`} key={entry.id}><div><strong>{entry.sender_email || 'Administrateur'}</strong><time>{date(entry.created_at)}</time>{entry.is_internal_note && <Status kind="warning">Note interne</Status>}</div><p>{entry.body}</p></div>)}</div>
            <form className="console-reply-form" onSubmit={sendMessage}><textarea required rows="3" placeholder="Répondre au ticket…" value={message} onChange={(event) => setMessage(event.target.value)} /><label><input type="checkbox" checked={internal} onChange={(event) => setInternal(event.target.checked)} /> Note interne</label><button className="btn btn-primary" disabled={saving || !message.trim()}>{saving ? 'Envoi…' : 'Envoyer'}</button></form>
          </section> : <div className="card console-state">Sélectionnez un ticket pour lire et traiter la demande.</div>}
        </div>
      </LoadState>
    </>
  );
}

export function GlobalAnalyticsManagement() {
  const [summary, setSummary] = useState(null);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const end = new Date();
    const start = new Date(end);
    start.setDate(end.getDate() - 29);
    const params = {
      date_from: start.toISOString().slice(0, 10),
      date_to: end.toISOString().slice(0, 10),
      page_size: 500,
    };
    Promise.all([getGlobalMetricsSummary(params), listDailyMetrics(params)])
      .then(([summaryResponse, rowsResponse]) => {
        setSummary(summaryResponse);
        setRows(unwrap(rowsResponse));
      })
      .catch((requestError) => setError(errorMessage(requestError, 'Impossible de charger les statistiques.')))
      .finally(() => setLoading(false));
  }, []);

  const series = useMemo(() => {
    const days = new Map();
    rows.forEach((row) => {
      const current = days.get(row.date) || 0;
      days.set(row.date, current + Number(row.gross_revenue || 0));
    });
    return [...days.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(-30);
  }, [rows]);

  return (
    <>
      <PageHeading title="Statistiques globales" description="Activité commerciale cumulée de toutes les entreprises sur les 30 derniers jours." />
      <LoadState loading={loading} error={error}>
        <div className="console-kpi-grid">
          <Kpi label="Chiffre d’affaires brut" value={money(summary?.totals?.gross_revenue)} detail={`${summary?.totals?.total_transactions || 0} transactions`} />
          <Kpi label="Chiffre d’affaires net" value={money(summary?.totals?.net_revenue)} detail="Après remboursements" />
          <Kpi label="Panier moyen" value={money(summary?.totals?.average_basket)} detail="Toutes entreprises confondues" />
          <Kpi label="Nouveaux clients" value={summary?.totals?.new_customers_count || 0} detail="Sur la période" />
        </div>
        <SectionCard title="Évolution du chiffre d’affaires" description="Agrégat quotidien de la plateforme, en TND.">
          {series.length === 0 ? <div className="console-empty-inline">Aucune donnée analytique sur cette période.</div> : <div className="console-chart" role="img" aria-label="Évolution quotidienne du chiffre d’affaires">{series.map(([day, value]) => {
            const max = Math.max(...series.map(([, amount]) => amount), 1);
            return <div className="console-chart-column" key={day} title={`${date(day)} · ${money(value)}`}><span style={{ height: `${Math.max(3, (value / max) * 100)}%` }} /><small>{day.slice(8)}</small></div>;
          })}</div>}
        </SectionCard>
      </LoadState>
    </>
  );
}

export function AuditLogsManagement() {
  const { tenants } = useTenant();
  const [logs, setLogs] = useState([]);
  const [summary, setSummary] = useState(null);
  const [severity, setSeverity] = useState('');
  const [tenantFilter, setTenantFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const updateFilter = (setter, nextValue, currentValue) => {
    if (nextValue === currentValue) return;
    setLoading(true);
    setError('');
    setter(nextValue);
  };

  useEffect(() => {
    const params = {
      page_size: 100,
      ...(severity ? { severity } : {}),
      ...(tenantFilter ? { tenant: tenantFilter } : {}),
      ...(dateFrom ? { date_from: dateFrom } : {}),
      ...(dateTo ? { date_to: dateTo } : {}),
    };
    let active = true;
    Promise.all([listAuditLogs(params), getAuditSummary(params)])
      .then(([logsResponse, summaryResponse]) => {
        if (!active) return;
        setLogs(unwrap(logsResponse));
        setSummary(summaryResponse);
      })
      .catch((requestError) => {
        if (active) setError(errorMessage(requestError, 'Impossible de charger les journaux.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [severity, tenantFilter, dateFrom, dateTo]);

  const filtered = logs.filter((log) =>
    `${log.actor_label} ${log.action} ${log.entity_type} ${log.tenant || ''}`.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <>
      <PageHeading title="Journal d’audit" description="Historique immuable des opérations sensibles sur l’ensemble de la plateforme." />
      <div className="console-kpi-grid console-kpi-grid-3">
        <Kpi label="Événements" value={summary?.count || 0} detail="Correspondant aux filtres" />
        <Kpi label="Critiques" value={summary?.by_severity?.critical || 0} detail="À examiner en priorité" />
        <Kpi label="Avertissements" value={summary?.by_severity?.warning || 0} detail="Événements à surveiller" />
      </div>
      <div className="console-toolbar">
        <SearchBox value={query} onChange={setQuery} placeholder="Acteur, action ou type" />
        <select className="console-filter" value={tenantFilter} onChange={(event) => updateFilter(setTenantFilter, event.target.value, tenantFilter)} aria-label="Filtrer par entreprise">
          <option value="">Toutes les entreprises</option>
          {tenants.map((tenant) => <option key={tenant.id} value={tenant.id}>{tenant.name}</option>)}
        </select>
        <select className="console-filter" value={severity} onChange={(event) => updateFilter(setSeverity, event.target.value, severity)} aria-label="Filtrer par sévérité">
          <option value="">Toutes les sévérités</option><option value="info">Information</option><option value="warning">Avertissement</option><option value="critical">Critique</option>
        </select>
        <label className="console-field"><span>Du</span><input type="date" value={dateFrom} onChange={(event) => updateFilter(setDateFrom, event.target.value, dateFrom)} /></label>
        <label className="console-field"><span>Au</span><input type="date" value={dateTo} onChange={(event) => updateFilter(setDateTo, event.target.value, dateTo)} /></label>
        <span className="console-result-count">{filtered.length} événement(s)</span>
      </div>
      <LoadState loading={loading} error={error} empty={filtered.length === 0 ? 'Aucun événement à afficher.' : ''}>
        <div className="card console-table-wrap"><table><thead><tr><th>Horodatage</th><th>Acteur</th><th>Action</th><th>Entité</th><th>Entreprise</th><th>Sévérité</th><th>Adresse IP</th></tr></thead><tbody>{filtered.map((log) => <tr key={log.id}><td>{date(log.created_at)}</td><td>{log.actor_label || 'Système'}</td><td><code>{log.action}</code></td><td>{log.entity_type} · {log.entity_id.slice(0, 8)}</td><td>{log.tenant || '—'}</td><td><Status kind={log.severity === 'critical' ? 'danger' : log.severity === 'warning' ? 'warning' : 'neutral'}>{log.severity}</Status></td><td>{log.ip_address || '—'}</td></tr>)}</tbody></table></div>
      </LoadState>
    </>
  );
}

function Kpi({ label, value, detail }) {
  return <article className="card console-kpi"><span>{label}</span><strong>{value}</strong><small>{detail}</small></article>;
}
