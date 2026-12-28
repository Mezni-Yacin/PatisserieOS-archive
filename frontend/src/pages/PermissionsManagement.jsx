import { useEffect, useState } from 'react';
import { useTenant } from '../context/TenantContext';
import { listPermissions } from '../api/roles';

export default function PermissionsManagement() {
  const { currentTenant } = useTenant();
  const [permissions, setPermissions] = useState([]);
  const [loadedTenant, setLoadedTenant] = useState(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [filterModule, setFilterModule] = useState('');

  const tenantSlug = currentTenant?.slug || '';
  const loading = loadedTenant !== tenantSlug;

  useEffect(() => {
    let active = true;
    listPermissions({ page_size: 500 })
      .then((res) => {
        if (active) {
          setPermissions(res.results || res || []);
          setError('');
        }
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.detail || 'Erreur de chargement.');
      })
      .finally(() => {
        if (active) setLoadedTenant(tenantSlug);
      });
    return () => {
      active = false;
    };
  }, [tenantSlug]);

  const modules = [...new Set(permissions.map((p) => p.module))].sort();

  const filtered = permissions.filter((p) => {
    const matchSearch =
      !search ||
      p.code.toLowerCase().includes(search.toLowerCase()) ||
      (p.name?.fr || '').toLowerCase().includes(search.toLowerCase());
    const matchModule = !filterModule || p.module === filterModule;
    return matchSearch && matchModule;
  });

  const grouped = filtered.reduce((acc, p) => {
    if (!acc[p.module]) acc[p.module] = [];
    acc[p.module].push(p);
    return acc;
  }, {});

  if (loading) return <p style={{ textAlign: 'center', padding: 40 }}>Chargement…</p>;
  if (error) return <div className="auth-error">{error}</div>;

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Permissions</h1>
          <p className="page-subtitle">
            Catalogue complet des permissions atomiques
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <input
            type="text"
            placeholder="Rechercher..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{
              padding: '10px 14px',
              border: '1px solid #e5e7eb',
              borderRadius: 10,
              fontSize: '0.85rem',
              fontFamily: 'inherit',
              minWidth: 200,
            }}
          />
          <select
            value={filterModule}
            onChange={(e) => setFilterModule(e.target.value)}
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
            <option value="">Tous les modules</option>
            {modules.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: 12,
          marginBottom: 20,
        }}
      >
        <StatCard label="Total permissions" value={permissions.length} color="#8b5e45" />
        <StatCard label="Modules" value={modules.length} color="#10b981" />
        <StatCard label="Permissions affichées" value={filtered.length} color="#f59e0b" />
      </div>

      {filtered.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 40 }}>
          <p style={{ color: '#6b7280' }}>Aucune permission trouvée.</p>
        </div>
      ) : (
        Object.entries(grouped).map(([module, perms]) => (
          <div key={module} className="card" style={{ marginBottom: 16 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                marginBottom: 12,
                paddingBottom: 10,
                borderBottom: '1px solid #f3f4f6',
              }}
            >
              <span style={{ fontSize: '1rem', fontWeight: 700, color: '#8b5e45' }}>
                {module}
              </span>
              <span
                style={{
                  fontSize: '0.75rem',
                  color: '#6b7280',
                  background: '#f3f4f6',
                  padding: '2px 8px',
                  borderRadius: 6,
                }}
              >
                {perms.length} permission(s)
              </span>
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
                gap: 8,
              }}
            >
              {perms.map((p) => (
                <div
                  key={p.id}
                  style={{
                    padding: 10,
                    border: '1px solid #e5e7eb',
                    borderRadius: 10,
                    background: '#fff',
                  }}
                >
                  <div
                    style={{
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      fontFamily: 'monospace',
                      color: '#8b5e45',
                    }}
                  >
                    {p.code}
                  </div>
                  <div style={{ fontSize: '0.82rem', color: '#6b7280', marginTop: 2 }}>
                    {p.name?.fr || p.name?.en || '—'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))
      )}
    </>
  );
}

function StatCard({ label, value, color }) {
  return (
    <div
      className="stat-card"
      style={{ borderLeftColor: color }}
    >
      <div className="stat-label">{label}</div>
      <div className="stat-value" style={{ color }}>
        {value}
      </div>
    </div>
  );
}