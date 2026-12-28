import { useCallback, useEffect, useState } from 'react';
import { useTenant } from '../context/TenantContext';
import { listUsers } from '../api/users';
import { listBranches } from '../api/branches';
import {
  listEmployees,
  createEmployee,
  updateEmployee,
  deleteEmployee,
  setPosPin,
} from '../api/employees';

const STATUSES = [
  { value: 'active', label: 'Actif', color: '#065f46', bg: '#ecfdf5' },
  { value: 'on_leave', label: 'En congé', color: '#92400e', bg: '#fef3c7' },
  { value: 'suspended', label: 'Suspendu', color: '#b91c1c', bg: '#fef2f2' },
  { value: 'terminated', label: 'Fin de contrat', color: '#6b7280', bg: '#f3f4f6' },
];

export default function EmployeesManagement() {
  const { currentTenant } = useTenant();
  const [employees, setEmployees] = useState([]);
  const [users, setUsers] = useState([]);
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadedTenant, setLoadedTenant] = useState(null);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [showPinModal, setShowPinModal] = useState(null);
  const [filterStatus, setFilterStatus] = useState('');

  const tenantSlug = currentTenant?.slug || '';
  const isLoading = loading || loadedTenant !== tenantSlug;
  const fetchAll = useCallback(() => Promise.all([
      listEmployees({ page_size: 100 }),
      listUsers({ page_size: 100 }),
      listBranches({ page_size: 100 }),
    ]), []);
  const applyData = useCallback(([empRes, usersRes, branchesRes]) => {
    setEmployees(empRes.results || empRes || []);
    setUsers(usersRes.results || usersRes || []);
    setBranches(branchesRes.results || branchesRes || []);
  }, []);
  const loadAll = () => {
    setLoading(true);
    setError('');
    fetchAll()
      .then((results) => {
        applyData(results);
      })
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

  const handleDelete = async (emp) => {
    if (
      !window.confirm(
        `Supprimer l'employé « ${emp.employee_code} - ${emp.user_email} » ?`
      )
    )
      return;
    try {
      await deleteEmployee(emp.id);
      loadAll();
    } catch (err) {
      alert(err.response?.data?.error || 'Suppression impossible.');
    }
  };

  const filteredEmployees = filterStatus
    ? employees.filter((e) => e.status === filterStatus)
    : employees;

  if (isLoading) return <p style={{ textAlign: 'center', padding: 40 }}>Chargement…</p>;
  if (error) return <div className="auth-error">{error}</div>;

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Employés</h1>
          <p className="page-subtitle">
            Gérez les profils RH de votre entreprise
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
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
          <button
            className="btn btn-primary"
            onClick={() => {
              setEditing(null);
              setShowForm(true);
            }}
            disabled={users.length === 0}
          >
            + Nouvel employé
          </button>
        </div>
      </div>

      {users.length === 0 && (
        <div className="card" style={{ padding: 20, marginBottom: 20 }}>
          <p style={{ color: '#b91c1c', fontSize: '0.9rem' }}>
            ⚠️ Vous devez d'abord créer au moins un utilisateur avant de
            pouvoir ajouter des employés. Allez sur « Utilisateurs » pour en
            créer un.
          </p>
        </div>
      )}

      {showForm && (
        <EmployeeForm
          users={users}
          branches={branches}
          initial={editing}
          onSaved={handleSaved}
          onCancel={() => {
            setShowForm(false);
            setEditing(null);
          }}
        />
      )}

      {filteredEmployees.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 40 }}>
          <p style={{ color: '#6b7280', marginBottom: 16 }}>
            {filterStatus
              ? 'Aucun employé avec ce statut.'
              : 'Aucun employé configuré.'}
          </p>
        </div>
      ) : (
        <div className="card" style={{ overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ textAlign: 'left', color: '#6b7280', fontSize: '0.82rem' }}>
                <th style={{ padding: 12 }}>Matricule</th>
                <th style={{ padding: 12 }}>Employé</th>
                <th style={{ padding: 12 }}>Poste</th>
                <th style={{ padding: 12 }}>Succursale</th>
                <th style={{ padding: 12 }}>Statut</th>
                <th style={{ padding: 12 }}>Salaire</th>
                <th style={{ padding: 12 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredEmployees.map((e) => {
                const statusInfo = STATUSES.find((s) => s.value === e.status) || STATUSES[0];
                return (
                  <tr key={e.id} style={{ borderTop: '1px solid #f3f4f6' }}>
                    <td style={{ padding: 12, fontWeight: 600 }}>
                      {e.employee_code}
                    </td>
                    <td style={{ padding: 12 }}>
                      <div style={{ fontWeight: 600 }}>
                        {e.user_email || '—'}
                      </div>
                    </td>
                    <td style={{ padding: 12, fontSize: '0.88rem' }}>
                      {e.job_title}
                    </td>
                    <td style={{ padding: 12, fontSize: '0.85rem' }}>
                      {e.branch_code || '—'}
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
                      {e.monthly_salary} TND
                    </td>
                    <td style={{ padding: 12 }}>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <SmallBtn
                          color="#a67355"
                          onClick={() => {
                            setEditing(e);
                            setShowForm(true);
                          }}
                        >
                          Modifier
                        </SmallBtn>
                        <SmallBtn
                          color="#f59e0b"
                          onClick={() => setShowPinModal(e)}
                        >
                          PIN POS
                        </SmallBtn>
                        <SmallBtn
                          color="#b91c1c"
                          onClick={() => handleDelete(e)}
                        >
                          Supprimer
                        </SmallBtn>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {showPinModal && (
        <PinModal
          employee={showPinModal}
          onClose={() => setShowPinModal(null)}
        />
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Formulaire employé
// ---------------------------------------------------------------------------
function EmployeeForm({ users, branches, initial, onSaved, onCancel }) {
  const [form, setForm] = useState({
    user: initial?.user || '',
    employee_code: initial?.employee_code || '',
    job_title: initial?.job_title || '',
    branch: initial?.branch || '',
    hire_date: initial?.hire_date || '',
    monthly_salary: initial?.monthly_salary || '0.000',
    status: initial?.status || 'active',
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
      const payload = {
        ...form,
        branch: form.branch || null,
        hire_date: form.hire_date || null,
      };
      if (initial?.id) {
        await updateEmployee(initial.id, payload);
      } else {
        await createEmployee(payload);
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
          ? `Modifier ${initial.employee_code}`
          : 'Nouvel employé'}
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
            disabled={!!initial?.id}
          />
          <Field
            label="Matricule"
            value={form.employee_code}
            onChange={(v) => setField('employee_code', v.toUpperCase())}
            required
            placeholder="EMP-001"
          />
          <Field
            label="Poste"
            value={form.job_title}
            onChange={(v) => setField('job_title', v)}
            required
            placeholder="Pâtissier"
          />
          <Select
            label="Succursale (optionnel)"
            value={form.branch}
            onChange={(v) => setField('branch', v)}
            options={[
              { value: '', label: '— Aucune —' },
              ...branches.map((b) => ({
                value: b.id,
                label: `${b.code} — ${b.name?.fr || ''}`,
              })),
            ]}
          />
          <Field
            label="Date d'embauche"
            type="date"
            value={form.hire_date}
            onChange={(v) => setField('hire_date', v)}
          />
          <Field
            label="Salaire mensuel (TND)"
            type="number"
            step="0.001"
            value={form.monthly_salary}
            onChange={(v) => setField('monthly_salary', v)}
          />
          <Select
            label="Statut"
            value={form.status}
            onChange={(v) => setField('status', v)}
            options={STATUSES.map((s) => ({
              value: s.value,
              label: s.label,
            }))}
          />
        </div>

        <div style={{ marginBottom: 16 }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span style={{ fontSize: '0.75rem', color: '#6b7280' }}>
              Notes (optionnel)
            </span>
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

// ---------------------------------------------------------------------------
// Modal PIN POS
// ---------------------------------------------------------------------------
function PinModal({ employee, onClose }) {
  const [pin, setPin] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (pin !== confirm) {
      setError('Les deux PIN ne correspondent pas.');
      return;
    }
    if (!/^\d{4,6}$/.test(pin)) {
      setError('Le PIN doit être 4 à 6 chiffres.');
      return;
    }
    setSaving(true);
    try {
      await setPosPin(employee.id, pin);
      setSuccess(true);
      setTimeout(() => onClose(), 1500);
    } catch (err) {
      const data = err.response?.data;
      if (data && typeof data === 'object') {
        setError(Object.values(data).flat().join(' '));
      } else {
        setError('Erreur lors de la définition du PIN.');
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
        style={{ maxWidth: 420, width: '90%' }}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="card-title" style={{ marginBottom: 16 }}>
          🔐 PIN Caisse POS
        </h2>
        <p style={{ fontSize: '0.85rem', color: '#6b7280', marginBottom: 16 }}>
          Employé : <strong>{employee.employee_code} — {employee.user_email}</strong>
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
            ✅ PIN POS défini avec succès.
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <Field
                label="Nouveau PIN (4-6 chiffres)"
                type="password"
                value={pin}
                onChange={setPin}
                required
                placeholder="••••"
              />
              <Field
                label="Confirmer le PIN"
                type="password"
                value={confirm}
                onChange={setConfirm}
                required
                placeholder="••••"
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
                {saving ? 'Définition…' : 'Définir le PIN'}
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

function Select({ label, value, onChange, options, required, disabled }) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <span style={{ fontSize: '0.75rem', color: '#6b7280' }}>{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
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