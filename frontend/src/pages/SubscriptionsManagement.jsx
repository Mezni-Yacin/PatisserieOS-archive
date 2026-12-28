import { useEffect, useState } from 'react';
import {
  getSubscription,
  listPlans,
  listSubscriptions,
  createSubscription,
  updateSubscription,
  cancelSubscription,
} from '../api/saas';
import { useTenant } from '../context/TenantContext';

const STATUSES = [
  { value: 'trialing', label: 'En essai', color: '#8b5e45', bg: '#f4e9df' },
  { value: 'active', label: 'Actif', color: '#065f46', bg: '#ecfdf5' },
  { value: 'past_due', label: 'Paiement en retard', color: '#92400e', bg: '#fef3c7' },
  { value: 'suspended', label: 'Suspendu', color: '#b91c1c', bg: '#fef2f2' },
  { value: 'cancelled', label: 'Annulé', color: '#6b7280', bg: '#f3f4f6' },
  { value: 'expired', label: 'Expiré', color: '#6b7280', bg: '#f3f4f6' },
];

export default function SubscriptionsManagement() {
  const { tenants, currentTenant, selectTenant } = useTenant();
  const [subscriptions, setSubscriptions] = useState([]);
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [filterStatus, setFilterStatus] = useState('');
  const [filterPlan, setFilterPlan] = useState('');
  const [filterTenant, setFilterTenant] = useState('');
  const [editingId, setEditingId] = useState('');

  const loadAll = () => {
    Promise.all([
      listSubscriptions({ page_size: 100 }),
      listPlans({ page_size: 50 }),
    ])
      .then(([subsRes, plansRes]) => {
        setSubscriptions(subsRes.results || subsRes || []);
        setPlans(plansRes.results || plansRes || []);
      })
      .catch((err) =>
        setError(err.response?.data?.detail || 'Erreur de chargement.')
      )
      .finally(() => setLoading(false));
  };

  const refreshAll = () => {
    setLoading(true);
    setError('');
    loadAll();
  };

  useEffect(loadAll, []);

  const handleSaved = () => {
    refreshAll();
    setShowForm(false);
    setEditing(null);
  };

  const handleEdit = async (subscription) => {
    setEditingId(subscription.id);
    setError('');
    try {
      const details = await getSubscription(subscription.id);
      setEditing({ ...subscription, ...details });
      setShowForm(true);
    } catch (err) {
      setError(err.response?.data?.detail || 'Impossible de charger cet abonnement.');
    } finally {
      setEditingId('');
    }
  };

  const handleCancel = async (sub) => {
    if (
      !window.confirm(
        `Annuler l'abonnement de « ${sub.tenant_slug} » au plan « ${sub.plan_code} » ?`
      )
    )
      return;
    try {
      await cancelSubscription(sub.id);
      refreshAll();
    } catch (err) {
      alert(err.response?.data?.error || 'Annulation impossible.');
    }
  };

  const filtered = subscriptions.filter((s) => {
    const matchStatus = !filterStatus || s.status === filterStatus;
    const matchPlan = !filterPlan || s.plan_code === filterPlan;
    const matchTenant = !filterTenant || s.tenant === filterTenant;
    return matchStatus && matchPlan && matchTenant;
  });

  if (loading) return <p style={{ textAlign: 'center', padding: 40 }}>Chargement…</p>;
  if (error) return <div className="auth-error">{error}</div>;

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Abonnements</h1>
          <p className="page-subtitle">
            Gérez les abonnements des entreprises aux plans SaaS
          </p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => {
            setEditing(null);
            setShowForm(true);
          }}
          disabled={plans.length === 0 || tenants.length === 0}
        >
          + Nouvel abonnement
        </button>
      </div>

      {plans.length === 0 && (
        <div className="card" style={{ padding: 20, marginBottom: 20 }}>
          <p style={{ color: '#b91c1c', fontSize: '0.9rem' }}>
            ⚠️ Créez d'abord au moins un plan tarifaire avant de créer un abonnement.
          </p>
        </div>
      )}
      {plans.length > 0 && tenants.length === 0 && (
        <div className="card" style={{ padding: 20, marginBottom: 20 }}>
          <p style={{ color: '#92400e', fontSize: '0.9rem' }}>
            Aucune entreprise active n’est disponible pour créer un abonnement.
          </p>
        </div>
      )}

      {showForm && (
        <SubscriptionForm
          plans={plans}
          tenants={tenants}
          currentTenant={currentTenant}
          selectTenant={selectTenant}
          initial={editing}
          key={editing?.id || 'new-subscription'}
          onSaved={handleSaved}
          onCancel={() => {
            setShowForm(false);
            setEditing(null);
          }}
        />
      )}

      <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
        <select
          value={filterTenant}
          onChange={(e) => setFilterTenant(e.target.value)}
          aria-label="Filtrer par entreprise"
          style={{
            padding: '10px 14px',
            border: '1px solid #e5e7eb',
            borderRadius: 10,
            fontSize: '0.85rem',
            fontFamily: 'inherit',
            background: '#fff',
            minWidth: 180,
          }}
        >
          <option value="">Toutes les entreprises</option>
          {tenants.map((tenant) => (
            <option key={tenant.id} value={tenant.id}>{tenant.name}</option>
          ))}
        </select>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          style={{
            padding: '10px 14px',
            border: '1px solid #e5e7eb',
            borderRadius: 10,
            fontSize: '0.85rem',
            fontFamily: 'inherit',
            background: '#fff',
            minWidth: 160,
          }}
        >
          <option value="">Tous les statuts</option>
          {STATUSES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        <select
          value={filterPlan}
          onChange={(e) => setFilterPlan(e.target.value)}
          style={{
            padding: '10px 14px',
            border: '1px solid #e5e7eb',
            borderRadius: 10,
            fontSize: '0.85rem',
            fontFamily: 'inherit',
            background: '#fff',
            minWidth: 160,
          }}
        >
          <option value="">Tous les plans</option>
          {plans.map((p) => (
            <option key={p.id} value={p.code}>
              {p.code}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 40 }}>
          <p style={{ color: '#6b7280' }}>Aucun abonnement correspondant.</p>
        </div>
      ) : (
        <div className="card" style={{ overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ textAlign: 'left', color: '#6b7280', fontSize: '0.82rem' }}>
                <th style={{ padding: 12 }}>Tenant</th>
                <th style={{ padding: 12 }}>Plan</th>
                <th style={{ padding: 12 }}>Cycle</th>
                <th style={{ padding: 12 }}>Statut</th>
                <th style={{ padding: 12 }}>Prix</th>
                <th style={{ padding: 12 }}>Début</th>
                <th style={{ padding: 12 }}>Fin</th>
                <th style={{ padding: 12 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => {
                const statusInfo =
                  STATUSES.find((st) => st.value === s.status) || STATUSES[0];
                return (
                  <tr key={s.id} style={{ borderTop: '1px solid #f3f4f6' }}>
                    <td style={{ padding: 12, fontWeight: 600 }}>
                      {s.tenant_slug}
                    </td>
                    <td style={{ padding: 12, fontSize: '0.88rem' }}>
                      {s.plan_code}
                    </td>
                    <td style={{ padding: 12, fontSize: '0.85rem' }}>
                      {s.billing_cycle === 'yearly' ? 'Annuel' : 'Mensuel'}
                    </td>
                    <td style={{ padding: 12 }}>
                      <span
                        style={{
                          padding: '4px 10px',
                          borderRadius: 8,
                          fontSize: '0.75rem',
                          background: statusInfo.bg,
                          color: statusInfo.color,
                          fontWeight: 600,
                        }}
                      >
                        {statusInfo.label}
                      </span>
                    </td>
                    <td style={{ padding: 12, fontSize: '0.85rem' }}>
                      {s.price_at_subscription} TND
                    </td>
                    <td style={{ padding: 12, fontSize: '0.82rem' }}>
                      {s.starts_at
                        ? new Date(s.starts_at).toLocaleDateString('fr-FR')
                        : '—'}
                    </td>
                    <td style={{ padding: 12, fontSize: '0.82rem' }}>
                      {s.ends_at
                        ? new Date(s.ends_at).toLocaleDateString('fr-FR')
                        : '—'}
                    </td>
                    <td style={{ padding: 12 }}>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <SmallBtn
                          color="#a67355"
                          onClick={() => handleEdit(s)}
                          disabled={editingId === s.id}
                        >
                          {editingId === s.id ? 'Chargement…' : 'Modifier'}
                        </SmallBtn>
                        {s.status !== 'cancelled' && (
                          <SmallBtn
                            color="#b91c1c"
                            onClick={() => handleCancel(s)}
                          >
                            Annuler
                          </SmallBtn>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function SubscriptionForm({
  plans,
  tenants,
  currentTenant,
  selectTenant,
  initial,
  onSaved,
  onCancel,
}) {
  const now = new Date();
  const oneMonthLater = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const defaultTenant =
    tenants.find((tenant) => tenant.slug === currentTenant?.slug)?.id || '';

  const [form, setForm] = useState({
    tenant: initial?.tenant || defaultTenant,
    plan: initial?.plan || '',
    billing_cycle: initial?.billing_cycle || 'monthly',
    status: initial?.status || 'trialing',
    starts_at: initial?.starts_at?.slice(0, 16) || now.toISOString().slice(0, 16),
    ends_at: initial?.ends_at?.slice(0, 16) || oneMonthLater.toISOString().slice(0, 16),
    auto_renew: initial?.auto_renew ?? true,
    notes: initial?.notes || '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const setField = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const { tenant: tenantId, ...subscriptionPayload } = form;
      if (initial?.id) {
        await updateSubscription(initial.id, {
          ...subscriptionPayload,
          cancelled_at:
            form.status === 'cancelled' ? initial.cancelled_at : null,
        });
      } else {
        const selectedTenant = tenants.find((tenant) => tenant.id === tenantId);
        if (!selectedTenant) {
          setError('Sélectionnez une entreprise pour créer cet abonnement.');
          return;
        }
        selectTenant(selectedTenant);
        await createSubscription(subscriptionPayload);
      }
      onSaved();
    } catch (err) {
      const data = err.response?.data;
      if (data && typeof data === 'object') {
        setError(Object.values(data).flat().join(' '));
      } else {
        setError("Erreur lors de l'enregistrement.");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card" style={{ marginBottom: 20 }}>
      <h2 className="card-title" style={{ marginBottom: 16 }}>
        {initial?.id
          ? `Modifier l'abonnement ${initial.tenant_slug}`
          : 'Nouvel abonnement'}
      </h2>

      <form onSubmit={handleSubmit}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: 12,
            marginBottom: 16,
          }}
        >
          {!initial?.id && (
            <Select
              label="Entreprise"
              value={form.tenant}
              onChange={(v) => setField('tenant', v)}
              options={[
                { value: '', label: '— Sélectionner —' },
                ...tenants.map((tenant) => ({
                  value: tenant.id,
                  label: tenant.name,
                })),
              ]}
              required
            />
          )}
          <Select
            label="Plan"
            value={form.plan}
            onChange={(v) => setField('plan', v)}
            options={[
              { value: '', label: '— Sélectionner —' },
              ...plans.map((p) => ({
                value: p.id,
                label: `${p.code} — ${p.name?.fr || ''} (${p.monthly_price} TND/mois)`,
              })),
            ]}
            required
          />
          <Select
            label="Cycle de facturation"
            value={form.billing_cycle}
            onChange={(v) => setField('billing_cycle', v)}
            options={[
              { value: 'monthly', label: 'Mensuel' },
              { value: 'yearly', label: 'Annuel' },
            ]}
          />
          <Select
            label="Statut"
            value={form.status}
            onChange={(v) => setField('status', v)}
            options={STATUSES.map((s) => ({
              value: s.value,
              label: s.label,
            })).filter((status) =>
              status.value !== 'cancelled' || initial?.status === 'cancelled'
            )}
          />
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: 12,
            marginBottom: 16,
          }}
        >
          <Field
            label="Début"
            type="datetime-local"
            value={form.starts_at}
            onChange={(v) => setField('starts_at', v)}
            required
          />
          <Field
            label="Fin"
            type="datetime-local"
            value={form.ends_at}
            onChange={(v) => setField('ends_at', v)}
            required
          />
        </div>

        {initial?.tenant_slug && (
          <p className="page-subtitle" style={{ marginBottom: 16 }}>
            Entreprise : <strong>{initial.tenant_slug}</strong>
          </p>
        )}

        <div style={{ marginBottom: 16 }}>
          <Checkbox
            label="Renouvellement automatique"
            checked={form.auto_renew}
            onChange={(v) => setField('auto_renew', v)}
          />
        </div>

        <div style={{ marginBottom: 16 }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span style={{ fontSize: '0.75rem', color: '#6b7280' }}>Notes</span>
            <textarea
              value={form.notes}
              onChange={(e) => setField('notes', e.target.value)}
              rows={3}
              style={{
                padding: '10px 12px',
                border: '1px solid #e5e7eb',
                borderRadius: 10,
                fontSize: '0.88rem',
                fontFamily: 'inherit',
                resize: 'vertical',
              }}
            />
          </label>
        </div>

        {error && (
          <div className="auth-error" style={{ marginBottom: 16 }}>
            {error}
          </div>
        )}

        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn btn-primary" type="submit" disabled={saving}>
            {saving ? 'Enregistrement…' : 'Enregistrer'}
          </button>
          <button className="btn btn-secondary" type="button" onClick={onCancel}>
            Annuler
          </button>
        </div>
      </form>
    </div>
  );
}

function Field({ label, value, onChange, type = 'text', required, step }) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <span style={{ fontSize: '0.75rem', color: '#6b7280' }}>{label}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        step={step}
        style={{
          padding: '10px 12px',
          border: '1px solid #e5e7eb',
          borderRadius: 10,
          fontSize: '0.88rem',
          fontFamily: 'inherit',
        }}
      />
    </label>
  );
}

function Select({ label, value, onChange, options, required }) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <span style={{ fontSize: '0.75rem', color: '#6b7280' }}>{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        style={{
          padding: '10px 12px',
          border: '1px solid #e5e7eb',
          borderRadius: 10,
          fontSize: '0.88rem',
          fontFamily: 'inherit',
          background: '#fff',
        }}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </label>
  );
}

function Checkbox({ label, checked, onChange }) {
  return (
    <label
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        padding: '10px 12px',
        border: '1px solid #e5e7eb',
        borderRadius: 10,
        cursor: 'pointer',
        background: checked ? '#f4e9df' : '#fff',
        fontSize: '0.85rem',
      }}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        style={{ accentColor: '#8b5e45' }}
      />
      {label}
    </label>
  );
}

function SmallBtn({ children, onClick, color = '#a67355', disabled = false }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        padding: '6px 12px',
        fontSize: '0.78rem',
        background: `${color}15`,
        color,
        border: 'none',
        borderRadius: 8,
        cursor: 'pointer',
        fontWeight: 600,
      }}
    >
      {children}
    </button>
  );
}