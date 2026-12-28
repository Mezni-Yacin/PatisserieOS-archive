import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTenant } from '../context/TenantContext';
import { listUsers } from '../api/users';
import { listBranches } from '../api/branches';
import {
  listRoles,
  listUserRoles,
  assignRole,
  unassignRole,
  updateUserRole,
} from '../api/roles';

export default function RoleAssignmentsManagement() {
  const { user } = useAuth();
  const { tenants, currentTenant, selectTenant } = useTenant();
  const selectedTenant =
    tenants.find((tenant) => tenant.slug === currentTenant?.slug) || currentTenant;
  const [userRoles, setUserRoles] = useState([]);
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [branches, setBranches] = useState([]);   // ✅ ajouté
  const [loading, setLoading] = useState(true);
  const [loadedTenant, setLoadedTenant] = useState(null);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [filterUser, setFilterUser] = useState('');
  const [filterRole, setFilterRole] = useState('');
  const [filterActive, setFilterActive] = useState('');

  const tenantSlug = currentTenant?.slug || '';
  const isLoading = loading || loadedTenant !== tenantSlug;
  const fetchAll = useCallback(() => Promise.all([
      listUserRoles({ page_size: 200 }),
      listUsers({ page_size: 100 }),
      listRoles({ page_size: 100 }),
      listBranches({ page_size: 100 }),   // ✅ ajouté
    ]), []);
  const applyData = useCallback(([urRes, usersRes, rolesRes, branchesRes]) => {
    setUserRoles(urRes.results || urRes || []);
    setUsers(usersRes.results || usersRes || []);
    setRoles(rolesRes.results || rolesRes || []);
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
  };

  const handleTenantChange = (slug) => {
    const tenant = tenants.find((item) => item.slug === slug);
    if (tenant) {
      selectTenant(tenant);
      setShowForm(false);
    }
  };

  const handleToggleActive = async (ur) => {
    try {
      await updateUserRole(ur.id, { is_active: !ur.is_active });
      loadAll();
    } catch (err) {
      alert(err.response?.data?.error || 'Action impossible.');
    }
  };

  const handleUnassign = async (ur) => {
    if (!window.confirm('Désassigner ce rôle ?')) return;
    try {
      await unassignRole(ur.id);
      loadAll();
    } catch {
      alert('Désassignation impossible.');
    }
  };

  const visibleUserRoles = user?.is_platform_admin
    ? userRoles.filter(
        (userRole) =>
          selectedTenant?.id &&
          String(userRole.tenant) === String(selectedTenant.id)
      )
    : userRoles;
  const visibleRoles = user?.is_platform_admin
    ? roles.filter(
        (role) =>
          !role.tenant ||
          (selectedTenant?.id && String(role.tenant) === String(selectedTenant.id))
      )
    : roles;
  const filtered = visibleUserRoles.filter((ur) => {
    const matchUser = !filterUser || ur.user === filterUser;
    const matchRole = !filterRole || ur.role === filterRole;
    const matchActive =
      !filterActive ||
      (filterActive === 'active' && ur.is_active) ||
      (filterActive === 'inactive' && !ur.is_active);
    return matchUser && matchRole && matchActive;
  });

  if (isLoading) return <p style={{ textAlign: 'center', padding: 40 }}>Chargement…</p>;
  if (error) return <div className="auth-error">{error}</div>;

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Affectations des rôles</h1>
          <p className="page-subtitle">
            Gérez les rôles attribués aux utilisateurs
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          {user?.is_platform_admin && (
            <select
              aria-label="Entreprise"
              value={currentTenant?.slug || ''}
              onChange={(e) => handleTenantChange(e.target.value)}
              style={{
                padding: '10px 14px',
                border: '1px solid #e5e7eb',
                borderRadius: 10,
                fontSize: '0.85rem',
                fontFamily: 'inherit',
                background: '#fff',
              }}
            >
              <option value="">Choisir une entreprise</option>
              {tenants.map((tenant) => (
                <option key={tenant.id} value={tenant.slug}>
                  {tenant.name}
                </option>
              ))}
            </select>
          )}
          <button
            className="btn btn-primary"
            onClick={() => setShowForm(true)}
            disabled={!currentTenant?.slug}
            title={!currentTenant?.slug ? 'Sélectionnez une entreprise' : ''}
          >
            + Assigner un rôle
          </button>
        </div>
      </div>

      {user?.is_platform_admin && !currentTenant?.slug && (
        <div className="card" style={{ marginBottom: 20 }}>
          Sélectionnez une entreprise pour charger ses succursales et gérer ses
          affectations.
        </div>
      )}

      {showForm && (
        <AssignForm
          users={users}
          roles={visibleRoles}
          branches={branches}   // ✅ ajouté
          hasTenant={Boolean(currentTenant?.slug)}
          onSaved={handleSaved}
          onCancel={() => setShowForm(false)}
        />
      )}

      <div
        style={{
          display: 'flex',
          gap: 10,
          marginBottom: 16,
          flexWrap: 'wrap',
        }}
      >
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
          value={filterRole}
          onChange={(e) => setFilterRole(e.target.value)}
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
          <option value="">Tous les rôles</option>
          {roles.map((r) => (
            <option key={r.id} value={r.id}>
              {r.code}
            </option>
          ))}
        </select>
        <select
          value={filterActive}
          onChange={(e) => setFilterActive(e.target.value)}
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
          <option value="">Tous</option>
          <option value="active">Actifs</option>
          <option value="inactive">Inactifs</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 40 }}>
          <p style={{ color: '#6b7280' }}>Aucune affectation correspondante.</p>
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
              {filtered.map((ur) => (
                <tr key={ur.id} style={{ borderTop: '1px solid #f3f4f6' }}>
                  <td style={{ padding: 12, fontSize: '0.88rem' }}>
                    {ur.user_email || ur.user}
                  </td>
                  <td style={{ padding: 12, fontWeight: 600 }}>
                    {ur.role_code}
                  </td>
                  <td style={{ padding: 12, fontSize: '0.85rem' }}>
                    {ur.branch_code || ur.branch || '—'}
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
                    <div style={{ display: 'flex', gap: 6 }}>
                      <SmallBtn
                        color={ur.is_active ? '#f59e0b' : '#10b981'}
                        onClick={() => handleToggleActive(ur)}
                      >
                        {ur.is_active ? 'Désactiver' : 'Activer'}
                      </SmallBtn>
                      <SmallBtn
                        color="#b91c1c"
                        onClick={() => handleUnassign(ur)}
                      >
                        Désassigner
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

function AssignForm({ users, roles, branches, hasTenant, onSaved, onCancel }) {
  const [form, setForm] = useState({
    user: '',
    role: '',
    branch: '',   // ✅ ajouté
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const setField = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const selectedRole = roles.find((role) => role.id === form.role);
  const branchRequired = selectedRole?.scope === 'branch';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      // ✅ Envoyer null si aucune succursale sélectionnée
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
                label: `${u.full_name || u.email}`,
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
                label: `${r.code} — ${r.name?.fr || ''}`,
              })),
            ]}
            required
          />
          {/* ✅ Nouveau sélecteur de succursale */}
          <Select
            label={branchRequired ? 'Succursale' : 'Succursale (optionnel)'}
            value={form.branch}
            onChange={(v) => setField('branch', v)}
            options={[
              {
                value: '',
                label: branchRequired
                  ? '— Sélectionner une succursale —'
                  : '— Aucune (rôle tenant) —',
              },
              ...branches.map((b) => ({
                value: b.id,
                label: `${b.code} — ${b.name?.fr || b.name?.ar || ''}`,
              })),
            ]}
            required={branchRequired}
          />
        </div>
        {branches.length === 0 && hasTenant && (
          <p style={{ fontSize: '0.85rem', color: '#6b7280', marginBottom: 16 }}>
            Aucune succursale n’est configurée pour cette entreprise.{' '}
            <Link to="/branches">Créer une succursale</Link>, puis revenez ici.
          </p>
        )}
        {error && <div className="auth-error" style={{ marginBottom: 16 }}>{error}</div>}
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

function SmallBtn({ children, onClick, color = '#667eea' }) {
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