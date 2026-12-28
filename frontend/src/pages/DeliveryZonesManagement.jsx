import { useCallback, useEffect, useState } from 'react';
import { useTenant } from '../context/TenantContext';
import {
  listBranches,
} from '../api/branches';
import {
  listDeliveryZones,
  createDeliveryZone,
  updateDeliveryZone,
  deleteDeliveryZone,
} from '../api/deliveryZones';

const GOVERNORATES = [
  'ariana', 'beja', 'ben_arous', 'bizerte', 'gabes', 'gafsa',
  'jendouba', 'kairouan', 'kasserine', 'kebili', 'kef', 'mahdia',
  'manouba', 'medenine', 'monastir', 'nabeul', 'sfax', 'sidi_bouzid',
  'siliana', 'sousse', 'tataouine', 'tozeur', 'tunis', 'zaghouan',
];

const LANGUAGES = [
  { code: 'fr', label: 'Français' },
  { code: 'ar', label: 'العربية' },
  { code: 'en', label: 'English' },
];

export default function DeliveryZonesManagement() {
  const { currentTenant } = useTenant();
  const [zones, setZones] = useState([]);
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadedTenant, setLoadedTenant] = useState(null);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [filterBranch, setFilterBranch] = useState('');

  const tenantSlug = currentTenant?.slug || '';
  const isLoading = loading || loadedTenant !== tenantSlug;
  const fetchAll = useCallback(() => Promise.all([
      listDeliveryZones({ page_size: 100 }),
      listBranches({ page_size: 100 }),
    ]), []);
  const applyData = useCallback(([zonesRes, branchesRes]) => {
    setZones(zonesRes.results || zonesRes || []);
    setBranches(branchesRes.results || branchesRes || []);
  }, []);
  const loadAll = () => {
    setLoading(true);
    setError('');
    fetchAll()
      .then(applyData)
      .catch((err) => setError(err.response?.data?.detail || 'Erreur de chargement.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    let active = true;
    fetchAll()
      .then((results) => {
        if (!active) return;
        applyData(results);
        setError('');
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.detail || 'Erreur de chargement.');
      })
      .finally(() => {
        if (active) {
          setLoadedTenant(tenantSlug);
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [applyData, fetchAll, tenantSlug]);

  const handleSaved = () => {
    loadAll();
    setShowForm(false);
    setEditing(null);
  };

  const handleDelete = async (zone) => {
    if (!window.confirm(`Supprimer la zone « ${zone.name?.fr || '—'} » ?`)) return;
    try {
      await deleteDeliveryZone(zone.id);
      loadAll();
    } catch (err) {
      alert(err.response?.data?.error || 'Suppression impossible.');
    }
  };

  const filteredZones = filterBranch
    ? zones.filter((z) => z.branch === filterBranch)
    : zones;

  if (isLoading) return <p style={{ textAlign: 'center', padding: 40 }}>Chargement…</p>;
  if (error) return <div className="auth-error">{error}</div>;

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Zones de livraison</h1>
          <p className="page-subtitle">
            Définissez les zones desservies par vos succursales
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <select
            value={filterBranch}
            onChange={(e) => setFilterBranch(e.target.value)}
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
            <option value="">Toutes les succursales</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name?.fr || b.code}
              </option>
            ))}
          </select>
          <button
            className="btn btn-primary"
            onClick={() => {
              setEditing(null);
              setShowForm(true);
            }}
            disabled={branches.length === 0}
          >
            + Nouvelle zone
          </button>
        </div>
      </div>

      {branches.length === 0 && (
        <div className="card" style={{ padding: 20, marginBottom: 20 }}>
          <p style={{ color: '#b91c1c', fontSize: '0.9rem' }}>
            ⚠️ Vous devez d'abord créer au moins une succursale avant de pouvoir ajouter des zones de livraison.
          </p>
        </div>
      )}

      {showForm && (
        <ZoneForm
          branches={branches}
          initial={editing}
          onSaved={handleSaved}
          onCancel={() => {
            setShowForm(false);
            setEditing(null);
          }}
        />
      )}

      {filteredZones.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 40 }}>
          <p style={{ color: '#6b7280', marginBottom: 16 }}>
            {filterBranch
              ? 'Aucune zone pour cette succursale.'
              : 'Aucune zone de livraison configurée.'}
          </p>
        </div>
      ) : (
        <div className="card" style={{ overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ textAlign: 'left', color: '#6b7280', fontSize: '0.82rem' }}>
                <th style={{ padding: 12 }}>Nom</th>
                <th style={{ padding: 12 }}>Succursale</th>
                <th style={{ padding: 12 }}>Gouvernorat</th>
                <th style={{ padding: 12 }}>Frais</th>
                <th style={{ padding: 12 }}>Gratuit dès</th>
                <th style={{ padding: 12 }}>Min. commande</th>
                <th style={{ padding: 12 }}>Délai</th>
                <th style={{ padding: 12 }}>Statut</th>
                <th style={{ padding: 12 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredZones.map((z) => (
                <tr key={z.id} style={{ borderTop: '1px solid #f3f4f6' }}>
                  <td style={{ padding: 12, fontWeight: 600 }}>
                    {z.name?.fr || z.name?.ar || z.name?.en || '—'}
                  </td>
                  <td style={{ padding: 12, fontSize: '0.85rem' }}>
                    {z.branch_code || '—'}
                  </td>
                  <td style={{ padding: 12, fontSize: '0.85rem' }}>
                    {z.governorate}
                  </td>
                  <td style={{ padding: 12 }}>{z.delivery_fee} TND</td>
                  <td style={{ padding: 12 }}>
                    {z.free_delivery_threshold
                      ? `${z.free_delivery_threshold} TND`
                      : '—'}
                  </td>
                  <td style={{ padding: 12 }}>{z.min_order_amount} TND</td>
                  <td style={{ padding: 12 }}>{z.estimated_minutes} min</td>
                  <td style={{ padding: 12 }}>
                    <span
                      style={{
                        padding: '4px 10px',
                        borderRadius: 8,
                        fontSize: '0.75rem',
                        background: z.is_active ? '#ecfdf5' : '#fef2f2',
                        color: z.is_active ? '#065f46' : '#b91c1c',
                        fontWeight: 600,
                      }}
                    >
                      {z.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td style={{ padding: 12 }}>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <SmallBtn
                        color="#a67355"
                        onClick={() => {
                          setEditing(z);
                          setShowForm(true);
                        }}
                      >
                        Modifier
                      </SmallBtn>
                      <SmallBtn
                        color="#b91c1c"
                        onClick={() => handleDelete(z)}
                      >
                        Supprimer
                      </SmallBtn>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Formulaire
// ---------------------------------------------------------------------------
function ZoneForm({ branches, initial, onSaved, onCancel }) {
  const [form, setForm] = useState({
    branch: initial?.branch || branches[0]?.id || '',
    name: initial?.name || { fr: '', ar: '', en: '' },
    governorate: initial?.governorate || 'tunis',
    delivery_fee: initial?.delivery_fee || '7.000',
    free_delivery_threshold: initial?.free_delivery_threshold || '',
    min_order_amount: initial?.min_order_amount || '0.000',
    estimated_minutes: initial?.estimated_minutes || 45,
    is_active: initial?.is_active ?? true,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const setField = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const setTranslation = (field, lang, value) =>
    setForm((f) => ({
      ...f,
      [field]: { ...f[field], [lang]: value },
    }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        ...form,
        free_delivery_threshold: form.free_delivery_threshold || null,
      };
      if (initial?.id) {
        await updateDeliveryZone(initial.id, payload);
      } else {
        await createDeliveryZone(payload);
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
        {initial?.id ? 'Modifier la zone' : 'Nouvelle zone de livraison'}
      </h2>

      <form onSubmit={handleSubmit}>
        {/* Nom multilingue */}
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: '0.82rem', fontWeight: 600, marginBottom: 8 }}>
            Nom de la zone
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: 12,
            }}
          >
            {LANGUAGES.map((l) => (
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

        {/* Succursale + Gouvernorat */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 12,
            marginBottom: 16,
          }}
        >
          <Select
            label="Succursale"
            value={form.branch}
            onChange={(v) => setField('branch', v)}
            options={branches.map((b) => ({
              value: b.id,
              label: `${b.code} — ${b.name?.fr || b.name?.ar || ''}`,
            }))}
            required
          />
          <Select
            label="Gouvernorat"
            value={form.governorate}
            onChange={(v) => setField('governorate', v)}
            options={GOVERNORATES.map((g) => ({
              value: g,
              label: g.replace('_', ' ').replace(/^\w/, (c) => c.toUpperCase()),
            }))}
          />
        </div>

        {/* Tarification */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: 12,
            marginBottom: 16,
          }}
        >
          <Field
            label="Frais de livraison (TND)"
            type="number"
            step="0.001"
            value={form.delivery_fee}
            onChange={(v) => setField('delivery_fee', v)}
            required
          />
          <Field
            label="Gratuit dès (TND)"
            type="number"
            step="0.001"
            value={form.free_delivery_threshold}
            onChange={(v) => setField('free_delivery_threshold', v)}
            placeholder="ex: 50.000"
          />
          <Field
            label="Montant min. commande (TND)"
            type="number"
            step="0.001"
            value={form.min_order_amount}
            onChange={(v) => setField('min_order_amount', v)}
          />
          <Field
            label="Délai estimé (minutes)"
            type="number"
            value={form.estimated_minutes}
            onChange={(v) => setField('estimated_minutes', Number(v))}
          />
        </div>

        <div style={{ marginBottom: 16 }}>
          <Checkbox
            label="Zone active"
            checked={form.is_active}
            onChange={(v) => setField('is_active', v)}
          />
        </div>

        {error && <div className="auth-error" style={{ marginBottom: 16 }}>{error}</div>}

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

// ---------------------------------------------------------------------------
// Composants réutilisables
// ---------------------------------------------------------------------------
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
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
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
        style={{ width: 16, height: 16, accentColor: '#8b5e45' }}
      />
      {label}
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