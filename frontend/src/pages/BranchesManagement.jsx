import { useEffect, useState } from 'react';
import { useTenant } from '../context/TenantContext';
import { useAuth } from '../context/AuthContext';
import { listTenants } from '../api/tenants';
import {
  listBranches,
  createBranch,
  updateBranch,
  deleteBranch,
  listDeliveryZones,
  createDeliveryZone,
  updateDeliveryZone,
  deleteDeliveryZone,
} from '../api/branches';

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

export default function BranchesManagement() {
  const { currentTenant, selectTenant } = useTenant();
  const { user } = useAuth();
  const isPlatformAdmin = Boolean(user?.is_platform_admin);
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tenants, setTenants] = useState([]);
  const [tenantsLoading, setTenantsLoading] = useState(true);
  const [tenantError, setTenantError] = useState('');
  const [selectedTenantId, setSelectedTenantId] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [selectedBranch, setSelectedBranch] = useState(null);

  const selectedTenant = isPlatformAdmin
    ? tenants.find((tenant) => String(tenant.id) === selectedTenantId) ||
      tenants.find((tenant) => tenant.slug === currentTenant?.slug)
    : currentTenant;
  const canManageSelectedTenant =
    selectedTenant?.is_active && selectedTenant.status === 'active';

  useEffect(() => {
    if (!isPlatformAdmin) return undefined;
    listTenants({ page_size: 100 })
      .then((response) => setTenants(response.results || response || []))
      .catch((err) =>
        setTenantError(
          err.response?.data?.detail ||
            'Impossible de charger les entreprises.'
        )
      )
      .finally(() => setTenantsLoading(false));
    return undefined;
  }, [isPlatformAdmin]);

  const loadBranches = () => {
    if (
      isPlatformAdmin &&
      (!canManageSelectedTenant ||
        currentTenant?.slug !== selectedTenant?.slug)
    ) {
      return;
    }
    listBranches({ page_size: 100 })
      .then((res) => setBranches(res.results || res || []))
      .catch((err) =>
        setError(err.response?.data?.detail || 'Erreur de chargement.')
      )
      .finally(() => setLoading(false));
  };

  useEffect(loadBranches, [
    isPlatformAdmin,
    canManageSelectedTenant,
    currentTenant?.slug,
    selectedTenant?.slug,
  ]);

  const handleSaved = () => {
    setLoading(true);
    setError('');
    loadBranches();
    setShowForm(false);
    setEditing(null);
  };

  const handleDelete = async (branch) => {
    if (!window.confirm(`Supprimer la succursale « ${branch.name?.fr || branch.code} » ?`)) return;
    try {
      await deleteBranch(branch.id);
      setLoading(true);
      setError('');
      loadBranches();
    } catch (err) {
      alert(err.response?.data?.error || 'Suppression impossible.');
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          {isPlatformAdmin && <div className="console-eyebrow">ESPACE SUPER ADMIN</div>}
          <h1 className="page-title">
            {isPlatformAdmin ? 'Gestion des succursales' : 'Succursales'}
          </h1>
          <p className="page-subtitle">
            {isPlatformAdmin
              ? 'Consultez et gérez les points de vente de chaque entreprise.'
              : 'Gérez les points de vente de votre entreprise'}
          </p>
        </div>
        <button
          className="btn btn-primary"
          disabled={isPlatformAdmin && !canManageSelectedTenant}
          onClick={() => {
            setEditing(null);
            setShowForm(true);
          }}
        >
          + Nouvelle succursale
        </button>
      </div>

      {isPlatformAdmin && (
        <div className="card" style={{ marginBottom: 18, padding: 16 }}>
          <label className="console-field" style={{ maxWidth: 460 }}>
            <span>Entreprise à gérer</span>
            <select
              value={selectedTenant?.id || ''}
              disabled={tenantsLoading || tenants.length === 0}
              onChange={(event) => {
                const tenant = tenants.find(
                  (item) => String(item.id) === event.target.value
                );
                setSelectedTenantId(event.target.value);
                setBranches([]);
                setSelectedBranch(null);
                setError('');
                setLoading(true);
                if (tenant) selectTenant(tenant);
              }}
            >
              <option value="">
                {tenantsLoading
                  ? 'Chargement des entreprises…'
                  : 'Sélectionner une entreprise'}
              </option>
              {tenants.map((tenant) => (
                <option
                  key={tenant.id}
                  value={tenant.id}
                  disabled={!tenant.is_active || tenant.status !== 'active'}
                >
                  {tenant.name} · {tenant.status}
                </option>
              ))}
            </select>
          </label>
          {tenantError && (
            <div className="auth-error" role="alert" style={{ marginTop: 12 }}>
              {tenantError}
            </div>
          )}
        </div>
      )}

      {showForm && (
        <BranchForm
          initial={editing}
          onSaved={handleSaved}
          onCancel={() => {
            setShowForm(false);
            setEditing(null);
          }}
        />
      )}

      {isPlatformAdmin && !selectedTenant ? (
        <div className="console-state">
          {tenantsLoading
            ? 'Chargement des entreprises…'
            : tenants.length
              ? 'Sélectionnez une entreprise pour consulter ou créer ses succursales.'
              : 'Aucune entreprise disponible.'}
        </div>
      ) : isPlatformAdmin && !canManageSelectedTenant ? (
        <div className="console-state">
          La gestion des succursales est disponible pour les entreprises actives.
        </div>
      ) : loading ? (
        <div className="console-state" role="status">Chargement des succursales…</div>
      ) : error ? (
        <div className="auth-error" role="alert">{error}</div>
      ) : branches.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 40 }}>
          <p style={{ color: '#6b7280', marginBottom: 16 }}>
            Aucune succursale configurée.
          </p>
          <button
            className="btn btn-primary"
            onClick={() => {
              setEditing(null);
              setShowForm(true);
            }}
          >
            + Créer ma première succursale
          </button>
        </div>
      ) : (
        <div className="card" style={{ overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ textAlign: 'left', color: '#6b7280', fontSize: '0.82rem' }}>
                <th style={{ padding: 12 }}>Code</th>
                <th style={{ padding: 12 }}>Nom</th>
                <th style={{ padding: 12 }}>Ville</th>
                <th style={{ padding: 12 }}>Gouvernorat</th>
                <th style={{ padding: 12 }}>Statut</th>
                <th style={{ padding: 12 }}>Services</th>
                <th style={{ padding: 12 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {branches.map((b) => (
                <tr key={b.id} style={{ borderTop: '1px solid #f3f4f6' }}>
                  <td style={{ padding: 12, fontWeight: 600 }}>{b.code}</td>
                  <td style={{ padding: 12 }}>
                    {b.name?.fr || b.name?.ar || b.name?.en || '—'}
                    {b.is_main && (
                      <span
                        style={{
                          marginLeft: 8,
                          fontSize: '0.7rem',
                          padding: '2px 8px',
                          borderRadius: 6,
                          background: '#f4e9df',
                          color: '#8b5e45',
                          fontWeight: 600,
                        }}
                      >
                        Principale
                      </span>
                    )}
                  </td>
                  <td style={{ padding: 12 }}>{b.city}</td>
                  <td style={{ padding: 12, fontSize: '0.85rem' }}>
                    {b.governorate}
                  </td>
                  <td style={{ padding: 12 }}>
                    <span
                      style={{
                        padding: '4px 10px',
                        borderRadius: 8,
                        fontSize: '0.75rem',
                        background: b.is_active ? '#ecfdf5' : '#fef2f2',
                        color: b.is_active ? '#065f46' : '#b91c1c',
                        fontWeight: 600,
                      }}
                    >
                      {b.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td style={{ padding: 12, fontSize: '0.78rem' }}>
                    {[
                      b.supports_pickup && '🛍️ Pickup',
                      b.supports_delivery && '🚚 Livraison',
                      b.supports_pos && '💰 POS',
                    ]
                      .filter(Boolean)
                      .join(' · ') || '—'}
                  </td>
                  <td style={{ padding: 12 }}>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <SmallBtn
                        color="#a67355"
                        onClick={() => {
                          setEditing(b);
                          setShowForm(true);
                        }}
                      >
                        Modifier
                      </SmallBtn>
                      <SmallBtn
                        color="#8b5cf6"
                        onClick={() => setSelectedBranch(b)}
                      >
                        Zones
                      </SmallBtn>
                      <SmallBtn
                        color="#b91c1c"
                        onClick={() => handleDelete(b)}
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

      {selectedBranch && (
        <DeliveryZonesPanel
          branch={selectedBranch}
          onClose={() => setSelectedBranch(null)}
        />
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Formulaire de succursale
// ---------------------------------------------------------------------------
function BranchForm({ initial, onSaved, onCancel }) {
  const [form, setForm] = useState({
    code: initial?.code || '',
    name: initial?.name || { fr: '', ar: '', en: '' },
    phone: initial?.phone || '',
    whatsapp_number: initial?.whatsapp_number || '',
    email: initial?.email || '',
    governorate: initial?.governorate || 'tunis',
    city: initial?.city || '',
    address_line: initial?.address_line || '',
    postal_code: initial?.postal_code || '',
    latitude: initial?.latitude || '',
    longitude: initial?.longitude || '',
    opening_hours: initial?.opening_hours || {},
    is_main: initial?.is_main ?? false,
    supports_pickup: initial?.supports_pickup ?? true,
    supports_delivery: initial?.supports_delivery ?? true,
    supports_pos: initial?.supports_pos ?? true,
    is_active: initial?.is_active ?? true,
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
      const payload = { ...form };
      if (payload.latitude === '') delete payload.latitude;
      if (payload.longitude === '') delete payload.longitude;
      if (payload.email === '') delete payload.email;
      if (payload.whatsapp_number === '') delete payload.whatsapp_number;
      if (initial?.id) {
        await updateBranch(initial.id, payload);
      } else {
        await createBranch(payload);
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
        {initial?.id ? `Modifier ${initial.code}` : 'Nouvelle succursale'}
      </h2>
      <form onSubmit={handleSubmit}>
        {/* Code + Nom */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '150px 1fr',
            gap: 12,
            marginBottom: 16,
          }}
        >
          <Field
            label="Code"
            value={form.code}
            onChange={(v) => setField('code', v.toUpperCase())}
            required
            placeholder="TUN-01"
          />
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: 8,
            }}
          >
            {LANGUAGES.map((l) => (
              <Field
                key={l.code}
                label={`Nom (${l.label})`}
                value={form.name[l.code] || ''}
                onChange={(v) => setTranslation('name', l.code, v)}
                required={l.code === 'fr'}
              />
            ))}
          </div>
        </div>

        {/* Coordonnées */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 12,
            marginBottom: 16,
          }}
        >
          <Field
            label="Téléphone"
            value={form.phone}
            onChange={(v) => setField('phone', v)}
            required
            placeholder="+216..."
          />
          <Field
            label="WhatsApp"
            value={form.whatsapp_number}
            onChange={(v) => setField('whatsapp_number', v)}
            placeholder="+216..."
          />
          <Field
            label="Email"
            type="email"
            value={form.email}
            onChange={(v) => setField('email', v)}
          />
        </div>

        {/* Localisation */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 12,
            marginBottom: 16,
          }}
        >
          <Select
            label="Gouvernorat"
            value={form.governorate}
            onChange={(v) => setField('governorate', v)}
            options={GOVERNORATES.map((g) => ({
              value: g,
              label: g.replace('_', ' ').replace(/^\w/, (c) => c.toUpperCase()),
            }))}
          />
          <Field
            label="Ville / Délégation"
            value={form.city}
            onChange={(v) => setField('city', v)}
            required
          />
          <Field
            label="Code postal"
            value={form.postal_code}
            onChange={(v) => setField('postal_code', v)}
          />
        </div>

        <div style={{ marginBottom: 16 }}>
          <Field
            label="Adresse"
            value={form.address_line}
            onChange={(v) => setField('address_line', v)}
            required
            placeholder="12 rue Habib Bourguiba"
          />
        </div>

        {/* GPS */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, 1fr)',
            gap: 12,
            marginBottom: 16,
          }}
        >
          <Field
            label="Latitude (optionnel)"
            value={form.latitude}
            onChange={(v) => setField('latitude', v)}
            placeholder="36.8065"
          />
          <Field
            label="Longitude (optionnel)"
            value={form.longitude}
            onChange={(v) => setField('longitude', v)}
            placeholder="10.1815"
          />
        </div>

        {/* Options */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: 12,
            marginBottom: 16,
          }}
        >
          <Checkbox
            label="🛍️ Accepte le retrait (pickup)"
            checked={form.supports_pickup}
            onChange={(v) => setField('supports_pickup', v)}
          />
          <Checkbox
            label="🚚 Assure la livraison"
            checked={form.supports_delivery}
            onChange={(v) => setField('supports_delivery', v)}
          />
          <Checkbox
            label="💰 Point de vente (POS)"
            checked={form.supports_pos}
            onChange={(v) => setField('supports_pos', v)}
          />
          <Checkbox
            label="⭐ Succursale principale"
            checked={form.is_main}
            onChange={(v) => setField('is_main', v)}
          />
          <Checkbox
            label="✓ Active"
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
// Panneau des zones de livraison
// ---------------------------------------------------------------------------
function DeliveryZonesPanel({ branch, onClose }) {
  const [zones, setZones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);

  const loadZones = () => {
    listDeliveryZones({ branch: branch.id, page_size: 100 })
      .then((res) => setZones(res.results || res || []))
      .catch(() => setError('Erreur de chargement des zones.'))
      .finally(() => setLoading(false));
  };

  useEffect(loadZones, [branch.id]);

  const refreshZones = () => {
    setLoading(true);
    setError('');
    loadZones();
  };

  const handleSaved = () => {
    refreshZones();
    setShowForm(false);
    setEditing(null);
  };

  const handleDelete = async (zone) => {
    if (!window.confirm(`Supprimer la zone « ${zone.name?.fr || '—'} » ?`)) return;
    try {
      await deleteDeliveryZone(zone.id);
      refreshZones();
    } catch (err) {
      alert(err.response?.data?.error || 'Suppression impossible.');
    }
  };

  return (
    <div
      className="card"
      style={{
        marginTop: 20,
        border: '2px solid #a67355',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 16,
        }}
      >
        <h2 className="card-title">
          🚚 Zones de livraison — {branch.name?.fr || branch.code}
        </h2>
        <button className="btn btn-secondary" onClick={onClose}>
          Fermer
        </button>
      </div>

      {showForm && (
        <ZoneForm
          branchId={branch.id}
          initial={editing}
          onSaved={handleSaved}
          onCancel={() => {
            setShowForm(false);
            setEditing(null);
          }}
        />
      )}

      {loading ? (
        <p>Chargement…</p>
      ) : error ? (
        <div className="auth-error">{error}</div>
      ) : zones.length === 0 ? (
        <p style={{ color: '#6b7280', marginBottom: 16 }}>
          Aucune zone de livraison pour cette succursale.
        </p>
      ) : (
        <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 16 }}>
          <thead>
            <tr style={{ textAlign: 'left', color: '#6b7280', fontSize: '0.82rem' }}>
              <th style={{ padding: 10 }}>Nom</th>
              <th style={{ padding: 10 }}>Gouvernorat</th>
              <th style={{ padding: 10 }}>Frais</th>
              <th style={{ padding: 10 }}>Gratuit dès</th>
              <th style={{ padding: 10 }}>Délai</th>
              <th style={{ padding: 10 }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {zones.map((z) => (
              <tr key={z.id} style={{ borderTop: '1px solid #f3f4f6' }}>
                <td style={{ padding: 10 }}>{z.name?.fr || '—'}</td>
                <td style={{ padding: 10 }}>{z.governorate}</td>
                <td style={{ padding: 10 }}>{z.delivery_fee} TND</td>
                <td style={{ padding: 10 }}>
                  {z.free_delivery_threshold ? `${z.free_delivery_threshold} TND` : '—'}
                </td>
                <td style={{ padding: 10 }}>{z.estimated_minutes} min</td>
                <td style={{ padding: 10 }}>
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
                    <SmallBtn color="#b91c1c" onClick={() => handleDelete(z)}>
                      Supprimer
                    </SmallBtn>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {!showForm && (
        <button
          className="btn btn-primary"
          onClick={() => {
            setEditing(null);
            setShowForm(true);
          }}
        >
          + Ajouter une zone
        </button>
      )}
    </div>
  );
}

function ZoneForm({ branchId, initial, onSaved, onCancel }) {
  const [form, setForm] = useState({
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
    setForm((f) => ({ ...f, [field]: { ...f[field], [lang]: value } }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        ...form,
        branch: branchId,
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
    <div
      style={{
        padding: 16,
        background: '#f9fafb',
        borderRadius: 12,
        marginBottom: 16,
      }}
    >
      <h3 style={{ fontSize: '0.95rem', fontWeight: 600, marginBottom: 12 }}>
        {initial?.id ? 'Modifier la zone' : 'Nouvelle zone'}
      </h3>
      <form onSubmit={handleSubmit}>
        <div style={{ marginBottom: 12 }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 600, marginBottom: 6 }}>
            Nom de la zone
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: 8,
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

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: 10,
            marginBottom: 12,
          }}
        >
          <Select
            label="Gouvernorat"
            value={form.governorate}
            onChange={(v) => setField('governorate', v)}
            options={GOVERNORATES.map((g) => ({
              value: g,
              label: g.replace('_', ' ').replace(/^\w/, (c) => c.toUpperCase()),
            }))}
          />
          <Field
            label="Frais (TND)"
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

        <Checkbox
          label="Active"
          checked={form.is_active}
          onChange={(v) => setField('is_active', v)}
        />

        {error && (
          <div className="auth-error" style={{ marginTop: 12 }}>
            {error}
          </div>
        )}

        <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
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
          padding: '9px 11px',
          border: '1px solid #e5e7eb',
          borderRadius: 10,
          fontSize: '0.85rem',
          fontFamily: 'inherit',
        }}
      />
    </label>
  );
}

function Select({ label, value, onChange, options }) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <span style={{ fontSize: '0.75rem', color: '#6b7280' }}>{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={{
          padding: '9px 11px',
          border: '1px solid #e5e7eb',
          borderRadius: 10,
          fontSize: '0.85rem',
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
        style={{ width: 14, height: 14, accentColor: '#8b5e45' }}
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
        padding: '5px 10px',
        fontSize: '0.75rem',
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