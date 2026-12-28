import { useCallback, useEffect, useState } from 'react';
import { useTenant } from '../context/TenantContext';
import { listUsers } from '../api/users';
import {
  listPermissions,
  listRoles,
  createRole,
  updateRole,
  deleteRole,
  listUserRoles,
  assignRole,
  unassignRole,
} from '../api/roles';

export default function RolesManagement() {
  const { currentTenant } = useTenant();
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [userRoles, setUserRoles] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadedTenant, setLoadedTenant] = useState(null);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('roles');
  const [showRoleForm, setShowRoleForm] = useState(false);
  const [editingRole, setEditingRole] = useState(null);
  const [showAssignForm, setShowAssignForm] = useState(false);

  const tenantSlug = currentTenant?.slug || '';
  const isLoading = loading || loadedTenant !== tenantSlug;
  const fetchAll = useCallback(() => Promise.all([
      listRoles({ page_size: 100 }),
      listPermissions({ page_size: 500 }),
      listUserRoles({ page_size: 200 }),
      listUsers({ page_size: 100 }),
    ]), []);
  const applyData = useCallback(([rolesRes, permsRes, urRes, usersRes]) => {
    setRoles(rolesRes.results || rolesRes || []);
    setPermissions(permsRes.results || permsRes || []);
    setUserRoles(urRes.results || urRes || []);
    setUsers(usersRes.results || usersRes || []);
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

  const handleRoleSaved = () => {
    loadAll();
    setShowRoleForm(false);
    setEditingRole(null);
  };

  const handleDeleteRole = async (role) => {
    if (role.is_system) {
      alert('Un rôle système ne peut pas être supprimé.');
      return;
    }
    if (!window.confirm(`Supprimer le rôle « ${role.code} » ?`)) return;
    try {
      await deleteRole(role.id);
      loadAll();
    } catch (err) {
      alert(err.response?.data?.error || 'Suppression impossible.');
    }
  };

  if (isLoading) return <p style={{ textAlign: 'center', padding: 40 }}>Chargement…</p>;
  if (error) return <div className="auth-error">{error}</div>;

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Rôles & permissions</h1>
          <p className="page-subtitle">
            Gérez les rôles et les assignations RBAC
          </p>
        </div>
        {activeTab === 'roles' && (
          <button
            className="btn btn-primary"
            onClick={() => {
              setEditingRole(null);
              setShowRoleForm(true);
            }}
          >
            + Nouveau rôle
          </button>
        )}
        {activeTab === 'assignments' && (
          <button
            className="btn btn-primary"
            onClick={() => setShowAssignForm(true)}
          >
            + Assigner un rôle
          </button>
        )}
      </div>

      {/* Onglets */}
      <div
        style={{
          display: 'flex',
          gap: 4,
          marginBottom: 20,
          borderBottom: '1px solid #e5e7eb',
        }}
      >
        {[
          { id: 'roles', label: '📋 Rôles' },
          { id: 'assignments', label: '👥 Assignations' },
          { id: 'permissions', label: '🔑 Permissions' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            style={{
              padding: '10px 16px',
              background: 'transparent',
              border: 'none',
              borderBottom:
                activeTab === tab.id
                  ? '2px solid #8b5e45'
                  : '2px solid transparent',
              color: activeTab === tab.id ? '#8b5e45' : '#6b7280',
              fontWeight: 600,
              fontSize: '0.88rem',
              cursor: 'pointer',
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'roles' && (
        <>
          {showRoleForm && (
            <RoleForm
              permissions={permissions}
              initial={editingRole}
              onSaved={handleRoleSaved}
              onCancel={() => {
                setShowRoleForm(false);
                setEditingRole(null);
              }}
            />
          )}

          {roles.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: 40 }}>
              <p style={{ color: '#6b7280' }}>Aucun rôle configuré.</p>
            </div>
          ) : (
            <div className="card" style={{ overflow: 'hidden' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ textAlign: 'left', color: '#6b7280', fontSize: '0.82rem' }}>
                    <th style={{ padding: 12 }}>Code</th>
                    <th style={{ padding: 12 }}>Nom</th>
                    <th style={{ padding: 12 }}>Scope</th>
                    <th style={{ padding: 12 }}>Permissions</th>
                    <th style={{ padding: 12 }}>Type</th>
                    <th style={{ padding: 12 }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {roles.map((r) => (
                    <tr key={r.id} style={{ borderTop: '1px solid #f3f4f6' }}>
                      <td style={{ padding: 12, fontWeight: 600 }}>
                        {r.code}
                      </td>
                      <td style={{ padding: 12 }}>
                        {r.name?.fr || r.name?.ar || r.name?.en || '—'}
                      </td>
                      <td style={{ padding: 12, fontSize: '0.85rem' }}>
                        {r.scope}
                      </td>
                      <td style={{ padding: 12, fontSize: '0.85rem' }}>
                        {r.permissions_count || 0} permission(s)
                      </td>
                      <td style={{ padding: 12 }}>
                        <span
                          style={{
                            padding: '4px 10px',
                            borderRadius: 8,
                            fontSize: '0.75rem',
                            background: r.is_system ? '#f4e9df' : '#fef3c7',
                            color: r.is_system ? '#8b5e45' : '#92400e',
                            fontWeight: 600,
                          }}
                        >
                          {r.is_system ? 'Système' : 'Personnalisé'}
                        </span>
                      </td>
                      <td style={{ padding: 12 }}>
                        <div style={{ display: 'flex', gap: 6 }}>
                          {!r.is_system && (
                            <>
                              <SmallBtn
                                color="#a67355"
                                onClick={() => {
                                  setEditingRole(r);
                                  setShowRoleForm(true);
                                }}
                              >
                                Modifier
                              </SmallBtn>
                              <SmallBtn
                                color="#b91c1c"
                                onClick={() => handleDeleteRole(r)}
                              >
                                Supprimer
                              </SmallBtn>
                            </>
                          )}
                          {r.is_system && (
                            <span
                              style={{
                                fontSize: '0.75rem',
                                color: '#6b7280',
                                fontStyle: 'italic',
                              }}
                            >
                              Non modifiable
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {activeTab === 'assignments' && (
        <>
          {showAssignForm && (
            <AssignForm
              users={users}
              roles={roles}
              onSaved={() => {
                loadAll();
                setShowAssignForm(false);
              }}
              onCancel={() => setShowAssignForm(false)}
            />
          )}

          {userRoles.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: 40 }}>
              <p style={{ color: '#6b7280' }}>
                Aucune assignation de rôle.
              </p>
            </div>
          ) : (
            <div className="card" style={{ overflow: 'hidden' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ textAlign: 'left', color: '#6b7280', fontSize: '0.82rem' }}>
                    <th style={{ padding: 12 }}>Utilisateur</th>
                    <th style={{ padding: 12 }}>Rôle</th>
                    <th style={{ padding: 12 }}>Succursale</th>
                    <th style={{ padding: 12 }}>Statut</th>
                    <th style={{ padding: 12 }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {userRoles.map((ur) => (
                    <tr key={ur.id} style={{ borderTop: '1px solid #f3f4f6' }}>
                      <td style={{ padding: 12, fontSize: '0.88rem' }}>
                        {ur.user_email || ur.user}
                      </td>
                      <td style={{ padding: 12, fontWeight: 600 }}>
                        {ur.role_code}
                      </td>
                      <td style={{ padding: 12, fontSize: '0.85rem' }}>
                        {ur.branch || '—'}
                      </td>
                      <td style={{ padding: 12 }}>
                        <span
                          style={{
                            padding: '4px 10px',
                            borderRadius: 8,
                            fontSize: '0.75rem',
                            background: ur.is_active ? '#ecfdf5' : '#fef2f2',
                            color: ur.is_active ? '#065f46' : '#b91c1c',
                            fontWeight: 600,
                          }}
                        >
                          {ur.is_active ? 'Actif' : 'Inactif'}
                        </span>
                      </td>
                      <td style={{ padding: 12 }}>
                        <SmallBtn
                          color="#b91c1c"
                          onClick={async () => {
                            if (!window.confirm('Désassigner ce rôle ?')) return;
                            try {
                              await unassignRole(ur.id);
                              loadAll();
                            } catch {
                              alert('Suppression impossible.');
                            }
                          }}
                        >
                          Désassigner
                        </SmallBtn>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {activeTab === 'permissions' && (
        <div className="card" style={{ overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ textAlign: 'left', color: '#6b7280', fontSize: '0.82rem' }}>
                <th style={{ padding: 12 }}>Code</th>
                <th style={{ padding: 12 }}>Module</th>
                <th style={{ padding: 12 }}>Nom</th>
              </tr>
            </thead>
            <tbody>
              {permissions.map((p) => (
                <tr key={p.id} style={{ borderTop: '1px solid #f3f4f6' }}>
                  <td style={{ padding: 12, fontWeight: 600, fontSize: '0.88rem' }}>
                    {p.code}
                  </td>
                  <td style={{ padding: 12, fontSize: '0.85rem', color: '#6b7280' }}>
                    {p.module}
                  </td>
                  <td style={{ padding: 12, fontSize: '0.88rem' }}>
                    {p.name?.fr || p.name?.en || '—'}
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
// Formulaire de rôle
// ---------------------------------------------------------------------------
function RoleForm({ permissions, initial, onSaved, onCancel }) {
  const [form, setForm] = useState({
    code: initial?.code || '',
    name: initial?.name || { fr: '', ar: '', en: '' },
    description: initial?.description || { fr: '', ar: '', en: '' },
    scope: initial?.scope || 'tenant',
    permission_ids: initial?.permissions?.map((p) => p.id) || [],
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const setField = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const setTranslation = (field, lang, value) =>
    setForm((f) => ({ ...f, [field]: { ...f[field], [lang]: value } }));

  const togglePermission = (permId) => {
    setForm((f) => ({
      ...f,
      permission_ids: f.permission_ids.includes(permId)
        ? f.permission_ids.filter((id) => id !== permId)
        : [...f.permission_ids, permId],
    }));
  };

  // Grouper les permissions par module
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
      if (initial?.id) {
        await updateRole(initial.id, form);
      } else {
        await createRole(form);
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
        {initial?.id ? `Modifier ${initial.code}` : 'Nouveau rôle'}
      </h2>

      <form onSubmit={handleSubmit}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr 1fr',
            gap: 12,
            marginBottom: 16,
          }}
        >
          <Field
            label="Code"
            value={form.code}
            onChange={(v) => setField('code', v.toUpperCase())}
            required
            placeholder="CUSTOM_ROLE"
          />
          <Select
            label="Scope"
            value={form.scope}
            onChange={(v) => setField('scope', v)}
            options={[
              { value: 'tenant', label: 'Tenant' },
              { value: 'branch', label: 'Branche' },
            ]}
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

        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: '0.82rem', fontWeight: 600, marginBottom: 8 }}>
            Permissions ({form.permission_ids.length} sélectionnée(s))
          </div>
          <div
            style={{
              maxHeight: 300,
              overflowY: 'auto',
              border: '1px solid #e5e7eb',
              borderRadius: 10,
              padding: 12,
            }}
          >
            {Object.entries(groupedPermissions).map(([module, perms]) => (
              <div key={module} style={{ marginBottom: 12 }}>
                <div
                  style={{
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    color: '#8b5e45',
                    textTransform: 'uppercase',
                    marginBottom: 6,
                  }}
                >
                  {module}
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
                    gap: 6,
                  }}
                >
                  {perms.map((p) => (
                    <label
                      key={p.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        fontSize: '0.82rem',
                        cursor: 'pointer',
                        padding: '4px 6px',
                        borderRadius: 6,
                        background: form.permission_ids.includes(p.id)
                          ? '#f4e9df'
                          : 'transparent',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={form.permission_ids.includes(p.id)}
                        onChange={() => togglePermission(p.id)}
                        style={{ accentColor: '#8b5e45' }}
                      />
                      {p.name?.fr || p.code}
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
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

// ---------------------------------------------------------------------------
// Formulaire d'assignation
// ---------------------------------------------------------------------------
function AssignForm({ users, roles, onSaved, onCancel }) {
  const [form, setForm] = useState({
    user: '',
    role: '',
    branch: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const setField = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await assignRole({
        user: form.user,
        role: form.role,
        branch: form.branch || null,
      });
      onSaved();
    } catch (err) {
      const data = err.response?.data;
      if (data && typeof data === 'object') {
        setError(Object.values(data).flat().join(' '));
      } else {
        setError("Erreur lors de l'assignation.");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card" style={{ marginBottom: 20 }}>
      <h2 className="card-title" style={{ marginBottom: 16 }}>
        Assigner un rôle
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
                label: `${u.full_name || u.email} (${u.email})`,
              })),
            ]}
            required
          />
          <Select
            label="Rôle"
            value={form.role}
            onChange={(v) => setField('role', v)}
            options={[
              { value: '', label: '— Sélectionner —' },
              ...roles.map((r) => ({
                value: r.id,
                label: `${r.code} — ${r.name?.fr || ''}${r.is_system ? ' (système)' : ''}`,
              })),
            ]}
            required
          />
        </div>

        {error && (
          <div className="auth-error" style={{ marginBottom: 16 }}>
            {error}
          </div>
        )}

        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn btn-primary" type="submit" disabled={saving}>
            {saving ? 'Assignation…' : 'Assigner'}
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
function Field({ label, value, onChange, type = 'text', required, placeholder }) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <span style={{ fontSize: '0.75rem', color: '#6b7280' }}>{label}</span>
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