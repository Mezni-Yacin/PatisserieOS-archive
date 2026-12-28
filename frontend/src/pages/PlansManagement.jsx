import { useEffect, useState } from 'react';
import {
  listPlans,
  getPlan,
  createPlan,
  updatePlan,
  deletePlan,
} from '../api/saas';

const PLAN_FEATURES = [
  { key: 'orders', label: 'Commandes' },
  { key: 'pos', label: 'Caisse' },
  { key: 'inventory', label: 'Gestion des stocks' },
  { key: 'deliveries', label: 'Livraison' },
  { key: 'loyalty', label: 'Fidélité' },
  { key: 'analytics', label: 'Statistiques' },
  { key: 'support', label: 'Support' },
  { key: 'online_store', label: 'Boutique en ligne' },
  { key: 'marketing', label: 'Marketing' },
  { key: 'employees', label: 'Gestion des employés' },
  { key: 'qr_menu', label: 'Menu QR' },
  { key: 'reports', label: 'Rapports' },
];

export default function PlansManagement() {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [editingPlanId, setEditingPlanId] = useState('');

  const loadPlans = () => {
    listPlans({ page_size: 50 })
      .then((res) => setPlans(res.results || res || []))
      .catch((err) =>
        setError(err.response?.data?.detail || 'Erreur de chargement.')
      )
      .finally(() => setLoading(false));
  };

  const refreshPlans = () => {
    setLoading(true);
    setError('');
    loadPlans();
  };

  useEffect(loadPlans, []);

  const handleSaved = () => {
    refreshPlans();
    setShowForm(false);
    setEditing(null);
  };

  const handleDelete = async (plan) => {
    if (!window.confirm(`Supprimer le plan « ${plan.code} » ?`)) return;
    try {
      await deletePlan(plan.id);
      refreshPlans();
    } catch (err) {
      alert(err.response?.data?.error || 'Suppression impossible.');
    }
  };

  const handleEdit = async (plan) => {
    setEditingPlanId(plan.id);
    setError('');
    try {
      const fullPlan = await getPlan(plan.id);
      setEditing(fullPlan);
      setShowForm(true);
    } catch (err) {
      setError(err.response?.data?.detail || 'Impossible de charger ce plan.');
    } finally {
      setEditingPlanId('');
    }
  };

  if (loading) return <p style={{ textAlign: 'center', padding: 40 }}>Chargement…</p>;
  if (error) return <div className="auth-error">{error}</div>;

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Plans tarifaires</h1>
          <p className="page-subtitle">
            Configurez les offres SaaS de la plateforme
          </p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => {
            setEditing(null);
            setShowForm(true);
          }}
        >
          + Nouveau plan
        </button>
      </div>

      {showForm && (
        <PlanForm
          initial={editing}
          onSaved={handleSaved}
          onCancel={() => {
            setShowForm(false);
            setEditing(null);
          }}
        />
      )}

      {plans.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 40 }}>
          <p style={{ color: '#6b7280', marginBottom: 16 }}>
            Aucun plan configuré.
          </p>
          <button
            className="btn btn-primary"
            onClick={() => {
              setEditing(null);
              setShowForm(true);
            }}
          >
            + Créer le premier plan
          </button>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
            gap: 16,
          }}
        >
          {plans.map((plan) => (
            <div
              key={plan.id}
              className="card"
              style={{ position: 'relative', padding: 20 }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  marginBottom: 12,
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: '1.05rem' }}>
                    {plan.name?.fr || plan.name?.en || plan.code}
                  </div>
                  <div
                    style={{
                      fontSize: '0.75rem',
                      color: '#6b7280',
                      fontFamily: 'monospace',
                    }}
                  >
                    {plan.code}
                  </div>
                </div>
                <span
                  style={{
                    padding: '4px 10px',
                    borderRadius: 8,
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    background: plan.is_active ? '#ecfdf5' : '#fef2f2',
                    color: plan.is_active ? '#065f46' : '#b91c1c',
                  }}
                >
                  {plan.is_active ? 'Actif' : 'Inactif'}
                </span>
              </div>

              <div style={{ marginBottom: 12 }}>
                <div style={{ fontSize: '1.6rem', fontWeight: 700, color: '#8b5e45' }}>
                  {plan.monthly_price} TND
                  <span style={{ fontSize: '0.8rem', color: '#6b7280', fontWeight: 400 }}>
                    {' '}/mois
                  </span>
                </div>
                <div style={{ fontSize: '0.82rem', color: '#6b7280', marginTop: 4 }}>
                  Annuel : {plan.yearly_price} TND · Essai : {plan.trial_days} jours
                </div>
              </div>

              <div
                style={{
                  padding: 12,
                  background: '#f9fafb',
                  borderRadius: 10,
                  fontSize: '0.82rem',
                  marginBottom: 12,
                }}
              >
                <div style={{ color: '#6b7280', marginBottom: 4 }}>Quotas</div>
                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                  <span>🏬 {plan.max_branches} succ.</span>
                  <span>👥 {plan.max_users} util.</span>
                  <span>🧁 {plan.max_products} prod.</span>
                </div>
              </div>

              {plan.features && Object.keys(plan.features).length > 0 && (
                <div style={{ marginBottom: 12 }}>
                  <div
                    style={{
                      fontSize: '0.75rem',
                      color: '#6b7280',
                      marginBottom: 4,
                    }}
                  >
                    Fonctionnalités
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {Object.entries(plan.features)
                      .filter(([, v]) => v)
                      .map(([k]) => (
                        <span
                          key={k}
                          style={{
                            padding: '2px 8px',
                            background: '#f4e9df',
                            color: '#8b5e45',
                            borderRadius: 6,
                            fontSize: '0.72rem',
                            fontWeight: 600,
                          }}
                        >
                          {PLAN_FEATURES.find((feature) => feature.key === k)?.label || k}
                        </span>
                      ))}
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', gap: 8 }}>
                <SmallBtn
                  color="#a67355"
                  onClick={() => handleEdit(plan)}
                  disabled={editingPlanId === plan.id}
                >
                  {editingPlanId === plan.id ? 'Chargement…' : 'Modifier'}
                </SmallBtn>
                <SmallBtn color="#b91c1c" onClick={() => handleDelete(plan)}>
                  Supprimer
                </SmallBtn>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function PlanForm({ initial, onSaved, onCancel }) {
  const [form, setForm] = useState({
    code: initial?.code || '',
    name: initial?.name || { fr: '', ar: '', en: '' },
    description: initial?.description || { fr: '', ar: '', en: '' },
    monthly_price: initial?.monthly_price || '0.000',
    yearly_price: initial?.yearly_price || '0.000',
    trial_days: initial?.trial_days ?? 14,
    max_branches: initial?.max_branches || 1,
    max_users: initial?.max_users || 5,
    max_products: initial?.max_products || 100,
    features: initial?.features || {},
    is_active: initial?.is_active ?? true,
    sort_order: initial?.sort_order || 0,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const setField = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const setTranslation = (field, lang, value) =>
    setForm((f) => ({ ...f, [field]: { ...f[field], [lang]: value } }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      if (initial?.id) {
        await updatePlan(initial.id, form);
      } else {
        await createPlan(form);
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
        {initial?.id ? `Modifier ${initial.code}` : 'Nouveau plan'}
      </h2>

      <form onSubmit={handleSubmit}>
        <div style={{ marginBottom: 16 }}>
          <Field
            label="Code"
            value={form.code}
            onChange={(v) => setField('code', v.toLowerCase())}
            required
            placeholder="starter"
          />
        </div>

        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: '0.82rem', fontWeight: 600, marginBottom: 8 }}>
            Nom multilingue
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: 12,
            }}
          >
            {[
              { code: 'fr', label: 'Français' },
              { code: 'ar', label: 'العربية' },
              { code: 'en', label: 'English' },
            ].map((l) => (
              <Field
                key={l.code}
                label={l.label}
                value={form.name[l.code] || ''}
                onChange={(v) => setTranslation('name', l.code, v)}
                required={l.code === 'fr'}
              />
            ))}
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: 12,
            marginBottom: 16,
          }}
        >
          <Field
            label="Prix mensuel (TND)"
            type="number"
            step="0.001"
            value={form.monthly_price}
            onChange={(v) => setField('monthly_price', v)}
            required
          />
          <Field
            label="Prix annuel (TND)"
            type="number"
            step="0.001"
            value={form.yearly_price}
            onChange={(v) => setField('yearly_price', v)}
            required
          />
          <Field
            label="Jours d'essai"
            type="number"
            value={form.trial_days}
            onChange={(v) => setField('trial_days', Number(v))}
          />
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: 12,
            marginBottom: 16,
          }}
        >
          <Field
            label="Max succursales"
            type="number"
            value={form.max_branches}
            onChange={(v) => setField('max_branches', Number(v))}
          />
          <Field
            label="Max utilisateurs"
            type="number"
            value={form.max_users}
            onChange={(v) => setField('max_users', Number(v))}
          />
          <Field
            label="Max produits"
            type="number"
            value={form.max_products}
            onChange={(v) => setField('max_products', Number(v))}
          />
        </div>

        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: '0.82rem', fontWeight: 600, marginBottom: 8 }}>
            Fonctionnalités activées
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
              gap: 8,
            }}
          >
            {[...PLAN_FEATURES, ...Object.keys(form.features)
              .filter((key) => !PLAN_FEATURES.some((feature) => feature.key === key))
              .map((key) => ({ key, label: `Autre · ${key}` }))].map((f) => (
              <Checkbox
                key={f.key}
                label={f.label}
                checked={!!form.features[f.key]}
                onChange={(v) =>
                  setField('features', { ...form.features, [f.key]: v })
                }
              />
            ))}
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: 12,
            marginBottom: 16,
          }}
        >
          <Field
            label="Ordre d'affichage"
            type="number"
            value={form.sort_order}
            onChange={(v) => setField('sort_order', Number(v))}
          />
          <Checkbox
            label="✓ Plan actif"
            checked={form.is_active}
            onChange={(v) => setField('is_active', v)}
          />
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

function Field({ label, value, onChange, type = 'text', required, placeholder, step }) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <span style={{ fontSize: '0.75rem', color: '#6b7280' }}>{label}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        placeholder={placeholder}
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

function Checkbox({ label, checked, onChange }) {
  return (
    <label
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '8px 12px',
        border: '1px solid #e5e7eb',
        borderRadius: 10,
        cursor: 'pointer',
        background: checked ? '#f4e9df' : '#fff',
        fontSize: '0.82rem',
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