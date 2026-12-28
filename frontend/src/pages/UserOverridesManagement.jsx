import { useCallback, useEffect, useState } from 'react';
import { useTenant } from '../context/TenantContext';
import { listUsers } from '../api/users';
import {
  listPermissions,
  listUserOverrides,
  createUserOverride,
  deleteUserOverride,
} from '../api/roles';

export default function UserOverridesManagement() {
  const { currentTenant } = useTenant();
  const [overrides, setOverrides] = useState([]);
  const [users, setUsers] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadedTenant, setLoadedTenant] = useState(null);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [filterUser, setFilterUser] = useState('');
  const [filterEffect, setFilterEffect] = useState('');

  const tenantSlug = currentTenant?.slug || '';
  const isLoading = loading || loadedTenant !== tenantSlug;
  const fetchAll = useCallback(() => Promise.all([
      listUserOverrides({ page_size: 200 }),
      listUsers({ page_size: 100 }),
      listPermissions({ page_size: 500 }),
    ]), []);
  const applyData = useCallback(([ovRes, usersRes, permsRes]) => {
    setOverrides(ovRes.results || ovRes || []);
    setUsers(usersRes.results || usersRes || []);
    setPermissions(permsRes.results || permsRes || []);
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
  };

  const handleDelete = async (ov) => {
    if (!window.confirm(`Supprimer cet override « ${ov.permission_code} » ?`)) return;
    try {
      await deleteUserOverride(ov.id);
      loadAll();
    } catch {
      alert('Suppression impossible.');
    }
  };

  const filtered = overrides.filter((ov) => {
    const matchUser = !filterUser || ov.user === filterUser;
    const matchEffect = !filterEffect || ov.effect === filterEffect;
    return matchUser && matchEffect;
  });

  if (isLoading) return <p style={{ textAlign: 'center', padding: 40 }}>Chargement…</p>;
  if (error) return <div className="auth-error">{error}</div>;

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Accès personnalisés</h1>
          <p className="page-subtitle">
            Surcharges granulaires ALLOW/DENY par utilisateur
          </p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => setShowForm(true)}
        >
          + Nouvel override
        </button>
      </div>

      {showForm && (
        <OverrideForm
          users={users}
          permissions={permissions}
          onSaved={handleSaved}
          onCancel={() => setShowForm(false)}
        />
      )}

      <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
        <select
          value={filterUser}
          onChange={(e) => setFilterUser(e.target.value)}
          style={{
            padding: '10px 14px',
            border: '1px solid #e5e7eb',
            borderRadius: 10,
            fontSize: '0.85rem',
            fontFamily: 'inherit',
            background: '#fff',
            minWidth: 200,
          }}
        >
          <option value="">Tous les utilisateurs</option>
          {users.map((u) => (
            <option key={u.id} value={u.id}>
              {u.full_name || u.email}
            </option>
          ))}
        </select>
        <select
          value={filterEffect}
          onChange={(e) => setFilterEffect(e.target.value)}
          style={{
            padding: '10px 14px',
            border: '1px solid #e5e7eb',
            borderRadius: 10,
            fontSize: '0.85rem',
            fontFamily: 'inherit',
            background: '#fff',
            minWidth: 140,
          }}
        >
          <option value="">Tous les effets</option>
          <option value="allow">Autoriser (ALLOW)</option>
          <option value="deny">Refuser (DENY)</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 40 }}>
          <p style={{ color: '#6b7280' }}>
            Aucun override configuré pour cette entreprise.
          </p>
        </div>
      ) : (
        <div className="card" style={{ overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ textAlign: 'left', color: '#6b7280', fontSize: '0.82rem' }}>
                <th style={{ padding: 12 }}>Utilisateur</th>
                <th style={{ padding: 12 }}>Permission</th>
                <th style={{ padding: 12 }}>Succursale</th>
                <th style={{ padding: 12 }}>Effet</th>
                <th style={{ padding: 12 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((ov) => (
                <tr key={ov.id} style={{ borderTop: '1px solid #f3f4f6' }}>
                  <td style={{ padding: 12, fontSize: '0.88rem' }}>
                    {ov.user_email || ov.user}
                  </td>
                  <td style={{ padding: 12, fontFamily: 'monospace', fontSize: '0.85rem' }}>
                    {ov.permission_code}
                  </td>
                  <td style={{ padding: 12, fontSize: '0.85rem' }}>
                    {ov.branch || '—'}
                  </td>
                  <td style={{ padding: 12 }}>
                    <span
                      style={{
                        padding: '4px 10px',
                        borderRadius: 8,
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        background:
                          ov.effect === 'allow' ? '#ecfdf5' : '#fef2f2',
                        color:
                          ov.effect === 'allow' ? '#065f46' : '#b91c1c',
                      }}
                    >
                      {ov.effect === 'allow' ? '✓ ALLOW' : '✗ DENY'}
                    </span>
                  </td>
                  <td style={{ padding: 12 }}>
                    <SmallBtn
                      color="#b91c1c"
                      onClick={() => handleDelete(ov)}
                    >
                      Supprimer
                    </SmallBtn>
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

function OverrideForm({ users, permissions, onSaved, onCancel }) {
  const [form, setForm] = useState({
    user: '',
    permission: '',
    effect: 'deny',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const setField = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const groupedPermissions = permissions.reduce((acc, p) => {
    if (!acc[p.module]) acc[p.module] = [];
    acc[p.module].push(p);
    return acc;
  }, {});

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await createUserOverride(form);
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
        Nouvel override
      </h2>
      <form onSubmit={handleSubmit}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 12,
            marginBottom: 16,
          }}
        >
          <Select
            label="Utilisateur"
            value={form.user}
            onChange={(v) => setField('user', v)}
            options={[
              { value: '', label: '— Sélectionner —' },
              ...users.map((u) => ({
                value: u.id,
                label: `${u.full_name || u.email}`,
              })),
            ]}
            required
          />
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span style={{ fontSize: '0.75rem', color: '#6b7280' }}>Permission</span>
            <select
              value={form.permission}
              onChange={(e) => setField('permission', e.target.value)}
              required
              style={{
                padding: '10px 12px',
                border: '1px solid #e5e7eb',
                borderRadius: 10,
                fontSize: '0.88rem',
                fontFamily: 'inherit',
                background: '#fff',
              }}
            >
              <option value="">— Sélectionner —</option>
              {Object.entries(groupedPermissions).map(([module, perms]) => (
                <optgroup key={module} label={module}>
                  {perms.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <Select
            label="Effet"
            value={form.effect}
            onChange={(v) => setField('effect', v)}
            options={[
              { value: 'deny', label: 'Refuser (DENY)' },
              { value: 'allow', label: 'Autoriser (ALLOW)' },
            ]}
            required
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