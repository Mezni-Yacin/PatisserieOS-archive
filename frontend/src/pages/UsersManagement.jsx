import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTenant } from '../context/TenantContext';
import {
  listUsers,
  createUser,
  updateUser,
  deleteUser,
  changePassword,
} from '../api/users';

const LANGUAGES = [
  { code: 'fr', label: 'Français' },
  { code: 'ar', label: 'العربية' },
  { code: 'en', label: 'English' },
];

export default function UsersManagement() {
  const { user } = useAuth();
  const { currentTenant } = useTenant();
  const [users, setUsers] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [showPasswordModal, setShowPasswordModal] = useState(null);

  const loadUsers = () => {
    listUsers({ page_size: 100 })
      .then((res) => setUsers(res.results || res || []))
      .catch((err) =>
        setError(err.response?.data?.detail || 'Erreur de chargement.')
      )
      .finally(() => setLoading(false));
  };

  const refreshUsers = () => {
    setLoading(true);
    setError('');
    loadUsers();
  };

  useEffect(loadUsers, [currentTenant?.slug]);

  const handleSaved = () => {
    refreshUsers();
    setShowForm(false);
    setEditing(null);
  };

  const handleDelete = async (user) => {
    if (
      !window.confirm(
        `Supprimer l'utilisateur « ${user.full_name || user.email} » ?`
      )
    )
      return;
    try {
      await deleteUser(user.id);
      refreshUsers();
    } catch (err) {
      alert(err.response?.data?.error || 'Suppression impossible.');
    }
  };

  const filteredUsers = users.filter((userItem) =>
    `${userItem.full_name || ''} ${userItem.email || ''} ${userItem.phone || ''} ${(userItem.roles || [])
      .map((role) => `${role.code} ${role.name?.fr || ''} ${role.tenant || ''}`)
      .join(' ')}`
      .toLowerCase()
      .includes(query.toLowerCase())
  );

  if (loading) return <p style={{ textAlign: 'center', padding: 40 }}>Chargement…</p>;
  if (error) return <div className="auth-error">{error}</div>;

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Utilisateurs</h1>
          <p className="page-subtitle">
            {user?.is_platform_admin
              ? 'Gérez les comptes et les rôles de toute la plateforme.'
              : 'Gérez les comptes de votre entreprise.'}
          </p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => {
            setEditing(null);
            setShowForm(true);
          }}
        >
          + Nouvel utilisateur
        </button>
      </div>

      {showForm && (
        <UserForm
          initial={editing}
          onSaved={handleSaved}
          onCancel={() => {
            setShowForm(false);
            setEditing(null);
          }}
        />
      )}

      <div className="console-toolbar">
        <label className="console-search">
          <span aria-hidden="true">⌕</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Rechercher un nom, email, rôle ou entreprise"
          />
        </label>
        <span className="console-result-count">{filteredUsers.length} compte(s)</span>
      </div>

      {filteredUsers.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 40 }}>
          <p style={{ color: '#6b7280', marginBottom: 16 }}>
            {query ? 'Aucun compte ne correspond à votre recherche.' : 'Aucun utilisateur configuré.'}
          </p>
          <button
            className="btn btn-primary"
            onClick={() => {
              setEditing(null);
              setShowForm(true);
            }}
          >
            + Créer le premier utilisateur
          </button>
        </div>
      ) : (
        <div className="card" style={{ overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ textAlign: 'left', color: '#6b7280', fontSize: '0.82rem' }}>
                <th style={{ padding: 12 }}>Nom complet</th>
                <th style={{ padding: 12 }}>Email</th>
                <th style={{ padding: 12 }}>Rôle</th>
                <th style={{ padding: 12 }}>Téléphone</th>
                <th style={{ padding: 12 }}>Langue</th>
                <th style={{ padding: 12 }}>Statut</th>
                <th style={{ padding: 12 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.map((u) => (
                <tr key={u.id} style={{ borderTop: '1px solid #f3f4f6' }}>
                  <td style={{ padding: 12, fontWeight: 600 }}>
                    {u.full_name || `${u.first_name} ${u.last_name}`}
                  </td>
                  <td style={{ padding: 12, fontSize: '0.88rem' }}>{u.email}</td>
                  <td style={{ padding: 12, fontSize: '0.85rem' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      {u.is_platform_admin && (
                        <span style={{ fontWeight: 600 }}>Super Admin</span>
                      )}
                      {(u.roles || []).length === 0 && !u.is_platform_admin
                        ? 'Aucun rôle'
                        : (u.roles || []).map((role, index) => (
                            <span key={`${role.code}-${role.tenant || 'platform'}-${index}`}>
                              {role.name?.fr || role.name?.en || role.code}
                              {role.tenant ? ` (${role.tenant})` : ''}
                              {!role.is_active ? ' — Inactif' : ''}
                            </span>
                          ))}
                    </div>
                  </td>
                  <td style={{ padding: 12, fontSize: '0.88rem' }}>
                    {u.phone || '—'}
                  </td>
                  <td style={{ padding: 12, fontSize: '0.85rem' }}>
                    {u.preferred_language || 'fr'}
                  </td>
                  <td style={{ padding: 12 }}>
                    <span
                      style={{
                        padding: '4px 10px',
                        borderRadius: 8,
                        fontSize: '0.75rem',
                        background: u.is_active ? '#ecfdf5' : '#fef2f2',
                        color: u.is_active ? '#065f46' : '#b91c1c',
                        fontWeight: 600,
                      }}
                    >
                      {u.is_active ? 'Actif' : 'Inactif'}
                    </span>
                    {u.is_verified && (
                      <span
                        style={{
                          marginLeft: 6,
                          padding: '4px 10px',
                          borderRadius: 8,
                          fontSize: '0.75rem',
                          background: '#f4e9df',
                          color: '#8b5e45',
                          fontWeight: 600,
                        }}
                      >
                        ✓ Vérifié
                      </span>
                    )}
                  </td>
                  <td style={{ padding: 12 }}>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <SmallBtn
                        color="#a67355"
                        onClick={() => {
                          setEditing(u);
                          setShowForm(true);
                        }}
                      >
                        Modifier
                      </SmallBtn>
                      <SmallBtn
                        color="#f59e0b"
                        onClick={() => setShowPasswordModal(u)}
                      >
                        Mot de passe
                      </SmallBtn>
                      <SmallBtn
                        color="#b91c1c"
                        onClick={() => handleDelete(u)}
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

      {showPasswordModal && (
        <PasswordModal
          user={showPasswordModal}
          onClose={() => setShowPasswordModal(null)}
        />
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Formulaire utilisateur
// ---------------------------------------------------------------------------
function UserForm({ initial, onSaved, onCancel }) {
  const [form, setForm] = useState({
    email: initial?.email || '',
    password: '',
    first_name: initial?.first_name || '',
    last_name: initial?.last_name || '',
    phone: initial?.phone || '',
    preferred_language: initial?.preferred_language || 'fr',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const setField = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      if (initial?.id) {
        // Update : email n'est pas modifiable, password non plus via PATCH
        const payload = {
          first_name: form.first_name,
          last_name: form.last_name,
          phone: form.phone || null,
          preferred_language: form.preferred_language,
        };
        await updateUser(initial.id, payload);
      } else {
        // Create : password obligatoire
        await createUser(form);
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
          ? `Modifier ${initial.full_name || initial.email}`
          : 'Nouvel utilisateur'}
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
          <Field
            label="Prénom"
            value={form.first_name}
            onChange={(v) => setField('first_name', v)}
            required
          />
          <Field
            label="Nom"
            value={form.last_name}
            onChange={(v) => setField('last_name', v)}
            required
          />
          <Field
            label="Email"
            type="email"
            value={form.email}
            onChange={(v) => setField('email', v)}
            required
            disabled={!!initial?.id}
            placeholder={initial?.id ? 'Non modifiable' : ''}
          />
          <Field
            label="Téléphone"
            value={form.phone}
            onChange={(v) => setField('phone', v)}
            placeholder="+216..."
          />
          <Select
            label="Langue préférée"
            value={form.preferred_language}
            onChange={(v) => setField('preferred_language', v)}
            options={LANGUAGES.map((l) => ({
              value: l.code,
              label: l.label,
            }))}
          />
        </div>

        {!initial?.id && (
          <div style={{ marginBottom: 16 }}>
            <Field
              label="Mot de passe"
              type="password"
              value={form.password}
              onChange={(v) => setField('password', v)}
              required
              placeholder="Au moins 8 caractères"
            />
          </div>
        )}

        {initial?.id && (
          <div
            style={{
              padding: 12,
              background: '#fef3c7',
              borderRadius: 10,
              fontSize: '0.82rem',
              color: '#92400e',
              marginBottom: 16,
            }}
          >
            💡 L'email et le mot de passe ne sont pas modifiables ici.
            Utilisez le bouton « Mot de passe » dans la liste pour le
            réinitialiser.
          </div>
        )}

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
// Modal de changement de mot de passe
// ---------------------------------------------------------------------------
function PasswordModal({ user, onClose }) {
  const [form, setForm] = useState({
    old_password: '',
    new_password: '',
    confirm: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.new_password !== form.confirm) {
      setError('Les deux mots de passe ne correspondent pas.');
      return;
    }
    setSaving(true);
    try {
      await changePassword(user.id, {
        old_password: form.old_password || undefined,
        new_password: form.new_password,
      });
      setSuccess(true);
      setTimeout(() => {
        onClose();
      }, 1500);
    } catch (err) {
      const data = err.response?.data;
      if (data && typeof data === 'object') {
        setError(Object.values(data).flat().join(' '));
      } else {
        setError('Erreur lors du changement.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
      }}
      onClick={onClose}
    >
      <div
        className="card"
        style={{ maxWidth: 460, width: '90%' }}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="card-title" style={{ marginBottom: 16 }}>
          🔑 Changer le mot de passe
        </h2>
        <p style={{ fontSize: '0.85rem', color: '#6b7280', marginBottom: 16 }}>
          Utilisateur : <strong>{user.full_name || user.email}</strong>
        </p>

        {success ? (
          <div
            style={{
              padding: 16,
              background: '#ecfdf5',
              color: '#065f46',
              borderRadius: 10,
              textAlign: 'center',
            }}
          >
            ✅ Mot de passe mis à jour.
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <Field
                label="Mot de passe actuel (si vous changez le vôtre)"
                type="password"
                value={form.old_password}
                onChange={(v) =>
                  setForm((f) => ({ ...f, old_password: v }))
                }
              />
              <Field
                label="Nouveau mot de passe"
                type="password"
                value={form.new_password}
                onChange={(v) =>
                  setForm((f) => ({ ...f, new_password: v }))
                }
                required
              />
              <Field
                label="Confirmer le nouveau mot de passe"
                type="password"
                value={form.confirm}
                onChange={(v) => setForm((f) => ({ ...f, confirm: v }))}
                required
              />
            </div>

            {error && (
              <div className="auth-error" style={{ marginTop: 12 }}>
                {error}
              </div>
            )}

            <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
              <button
                className="btn btn-primary"
                type="submit"
                disabled={saving}
              >
                {saving ? 'Enregistrement…' : 'Changer'}
              </button>
              <button
                className="btn btn-secondary"
                type="button"
                onClick={onClose}
              >
                Annuler
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Composants réutilisables
// ---------------------------------------------------------------------------
function Field({
  label,
  value,
  onChange,
  type = 'text',
  required,
  placeholder,
  disabled,
}) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <span style={{ fontSize: '0.75rem', color: '#6b7280' }}>{label}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        placeholder={placeholder}
        disabled={disabled}
        style={{
          padding: '10px 12px',
          border: '1px solid #e5e7eb',
          borderRadius: 10,
          fontSize: '0.88rem',
          fontFamily: 'inherit',
          background: disabled ? '#f9fafb' : '#fff',
          color: disabled ? '#6b7280' : '#1a1a2e',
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