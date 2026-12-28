import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  listTenants,
  createTenant,
  updateTenant,
  suspendTenant,
  reactivateTenant,
} from '../api/tenants';
import './SuperAdminPages.css';

export default function TenantsManagement() {
  const navigate = useNavigate();
  const [tenants, setTenants] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);

  const loadTenants = () => {
    listTenants({ page_size: 100 })
      .then((res) => setTenants(res.results || res))
      .catch((err) =>
        setError(err.response?.data?.detail || 'Erreur de chargement.')
      )
      .finally(() => setLoading(false));
  };

  const refreshTenants = () => {
    setLoading(true);
    setError('');
    loadTenants();
  };

  useEffect(loadTenants, []);

  const handleToggleStatus = async (tenant) => {
    const action =
      tenant.status === 'active' || tenant.status === 'trial'
        ? suspendTenant
        : reactivateTenant;
    if (!window.confirm(`Confirmer l'action sur ${tenant.name} ?`)) return;
    try {
      await action(tenant.id);
      refreshTenants();
    } catch (err) {
      alert(err.response?.data?.error || 'Action impossible.');
    }
  };

  const handleSaved = () => {
    refreshTenants();
    setShowForm(false);
    setEditing(null);
  };

  const filteredTenants = tenants.filter((tenant) =>
    `${tenant.name} ${tenant.slug} ${tenant.email || ''}`
      .toLowerCase()
      .includes(query.toLowerCase())
  );

  return (
    <div className="platform-tenants-page">
      <div className="page-header">
        <div>
          <div className="console-eyebrow">ESPACE SUPER ADMIN</div>
          <h1 className="page-title">Gestion des entreprises</h1>
          <p className="page-subtitle">
            Créez et pilotez les comptes des pâtisseries de la plateforme.
          </p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => {
            setEditing(null);
            setShowForm(true);
          }}
        >
          + Nouvelle entreprise
        </button>
      </div>

      {error && <div className="auth-error" style={{ marginBottom: 16 }} role="alert">{error}</div>}

      <div className="console-toolbar">
        <label className="console-search">
          <span aria-hidden="true">⌕</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Rechercher une entreprise, un slug ou un email"
          />
        </label>
        <span className="console-result-count">
          {filteredTenants.length} entreprise(s)
        </span>
      </div>

      {/* Formulaire */}
      {showForm && (
        <TenantForm
          initial={editing}
          onSaved={handleSaved}
          onCancel={() => {
            setShowForm(false);
            setEditing(null);
          }}
        />
      )}

      {/* Table */}
      {loading ? (
        <div className="console-state" role="status">Chargement des entreprises…</div>
      ) : filteredTenants.length === 0 ? (
        <div className="console-state">
          {query ? 'Aucune entreprise ne correspond à votre recherche.' : 'Aucune entreprise enregistrée.'}
        </div>
      ) : (
        <div className="card console-table-wrap">
          <table>
            <thead>
              <tr style={{ textAlign: 'left', color: '#6b7280', fontSize: '0.82rem' }}>
                <th style={{ padding: 12 }}>Nom</th>
                <th style={{ padding: 12 }}>Slug</th>
                <th style={{ padding: 12 }}>Email</th>
                <th style={{ padding: 12 }}>Statut</th>
                <th style={{ padding: 12 }}>Essai jusqu'à</th>
                <th style={{ padding: 12 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredTenants.map((t) => (
                <tr key={t.id} style={{ borderTop: '1px solid #f3f4f6' }}>
                  <td style={{ padding: 12, fontWeight: 600 }}>{t.name}</td>
                  <td style={{ padding: 12, color: '#6b7280' }}>{t.slug}</td>
                  <td style={{ padding: 12 }}>{t.email || '—'}</td>
                  <td style={{ padding: 12 }}>
                    <StatusBadge status={t.status} active={t.is_active} />
                  </td>
                  <td style={{ padding: 12, fontSize: '0.82rem' }}>
                    {t.trial_ends_at
                      ? new Date(t.trial_ends_at).toLocaleDateString('fr-FR')
                      : '—'}
                  </td>
                  <td style={{ padding: 12 }}>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <SmallBtn
                        color="#6b7280"
                        onClick={() => navigate(`/tenants/${t.id}`)}
                      >
                        Détails
                      </SmallBtn>
                      <SmallBtn
                        color="#a67355"
                        onClick={() => {
                          setEditing(t);
                          setShowForm(true);
                        }}
                      >
                        Modifier
                      </SmallBtn>
                      {t.status !== 'cancelled' && (
                        <SmallBtn
                          color={
                            t.status === 'active' || t.status === 'trial'
                              ? '#b91c1c'
                              : '#065f46'
                          }
                          onClick={() => handleToggleStatus(t)}
                        >
                          {t.status === 'active' || t.status === 'trial'
                            ? 'Suspendre'
                            : 'Réactiver'}
                        </SmallBtn>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Formulaire création / édition
// ---------------------------------------------------------------------------
function TenantForm({ initial, onSaved, onCancel }) {
  const [form, setForm] = useState({
    name: initial?.name || '',
    slug: initial?.slug || '',
    email: initial?.email || '',
    phone: initial?.phone || '',
    legal_name: initial?.legal_name || '',
    tax_id: initial?.tax_id || '',
    commercial_register: initial?.commercial_register || '',
    status: initial?.status || 'trial',
    is_active: initial?.is_active ?? true,
    default_currency: initial?.default_currency || 'TND',
    default_language: initial?.default_language || 'fr',
    supported_languages: initial?.supported_languages || ['fr', 'ar'],
    default_vat_rate: initial?.default_vat_rate || '19.00',
    fiscal_stamp_amount: initial?.fiscal_stamp_amount || '1.000',
    trial_ends_at: initial?.trial_ends_at || '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const setField = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = { ...form };
      if (!payload.trial_ends_at) payload.trial_ends_at = null;
      if (initial) {
        await updateTenant(initial.id, payload);
      } else {
        await createTenant(payload);
      }
      onSaved(); // ⚠️ Recharge la liste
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
    <div
      style={{
        marginBottom: 24,
        padding: 24,
        background: 'rgba(255,255,255,0.9)',
        borderRadius: 20,
        border: '1px solid rgba(255,255,255,0.6)',
      }}
    >
      <h2 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: 16 }}>
        {initial ? `Modifier ${initial.name}` : 'Nouvelle entreprise'}
      </h2>
      <form
        onSubmit={handleSubmit}
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: 12,
        }}
      >
        <Field label="Nom commercial" value={form.name} onChange={(v) => setField('name', v)} required />
        <Field label="Slug" value={form.slug} onChange={(v) => setField('slug', v)} required placeholder="ex: patisserie-lac" />
        <Field label="Email" type="email" value={form.email} onChange={(v) => setField('email', v)} required />
        <Field label="Téléphone" value={form.phone} onChange={(v) => setField('phone', v)} required placeholder="+216..." />
        <Field label="Raison sociale" value={form.legal_name} onChange={(v) => setField('legal_name', v)} />
        <Field label="Matricule Fiscal (MF)" value={form.tax_id} onChange={(v) => setField('tax_id', v)} />
        <Field label="Registre RNE" value={form.commercial_register} onChange={(v) => setField('commercial_register', v)} />

        <Select
          label="Statut"
          value={form.status}
          onChange={(v) => setField('status', v)}
          options={[
            { value: 'trial', label: 'Essai' },
            { value: 'active', label: 'Actif' },
            { value: 'suspended', label: 'Suspendu' },
            { value: 'cancelled', label: 'Résilié' },
          ]}
        />
        <Select
          label="Devise"
          value={form.default_currency}
          onChange={(v) => setField('default_currency', v)}
          options={[
            { value: 'TND', label: 'TND' },
            { value: 'EUR', label: 'EUR' },
            { value: 'USD', label: 'USD' },
          ]}
        />
        <Select
          label="Langue par défaut"
          value={form.default_language}
          onChange={(v) => setField('default_language', v)}
          options={[
            { value: 'fr', label: 'Français' },
            { value: 'ar', label: 'العربية' },
            { value: 'en', label: 'English' },
          ]}
        />
        <Field label="TVA (%)" value={form.default_vat_rate} onChange={(v) => setField('default_vat_rate', v)} />
        <Field label="Timbre fiscal" value={form.fiscal_stamp_amount} onChange={(v) => setField('fiscal_stamp_amount', v)} />
        <Field
          label="Fin d'essai"
          type="datetime-local"
          value={form.trial_ends_at?.slice(0, 16) || ''}
          onChange={(v) => setField('trial_ends_at', v)}
        />

        <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 10, marginTop: 8 }}>
          <button className="auth-btn" type="submit" disabled={saving} style={{ width: 'auto', padding: '10px 24px' }}>
            {saving ? 'Enregistrement…' : 'Enregistrer'}
          </button>
          <button
            type="button"
            onClick={onCancel}
            style={{
              padding: '10px 24px',
              border: '1px solid #e5e7eb',
              borderRadius: 12,
              background: '#fff',
              cursor: 'pointer',
            }}
          >
            Annuler
          </button>
        </div>
      </form>
      {error && <div className="auth-error" style={{ marginTop: 12 }}>{error}</div>}
    </div>
  );
}

function Field({ label, value, onChange, type = 'text', required, placeholder }) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <span style={{ fontSize: '0.78rem', color: '#6b7280' }}>{label}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        placeholder={placeholder}
        style={{
          padding: '10px 12px',
          border: '1px solid #e5e7eb',
          borderRadius: 10,
          fontSize: '0.9rem',
          fontFamily: 'inherit',
        }}
      />
    </label>
  );
}

function Select({ label, value, onChange, options }) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <span style={{ fontSize: '0.78rem', color: '#6b7280' }}>{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={{
          padding: '10px 12px',
          border: '1px solid #e5e7eb',
          borderRadius: 10,
          fontSize: '0.9rem',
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

function SmallBtn({ children, onClick, color = '#a67355' }) {
  return (
    <button
      onClick={onClick}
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

function StatusBadge({ status, active }) {
  const map = {
    trial: { bg: '#f4e9df', fg: '#8b5e45', label: 'Essai' },
    active: { bg: '#ecfdf5', fg: '#065f46', label: 'Actif' },
    suspended: { bg: '#fee2e2', fg: '#b91c1c', label: 'Suspendu' },
    cancelled: { bg: '#f3f4f6', fg: '#6b7280', label: 'Résilié' },
  };
  const c = map[status] || map.trial;
  return (
    <span
      style={{
        padding: '4px 10px',
        borderRadius: 8,
        fontSize: '0.75rem',
        background: c.bg,
        color: c.fg,
        fontWeight: 600,
      }}
    >
      {c.label}
      {!active && status !== 'cancelled' ? ' (inactif)' : ''}
    </span>
  );
}