import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useTenant } from '../context/TenantContext';
import './PastryChefPages.css';

const READ_ONLY_MODULES = {
  products: {
    title: 'Produits',
    description: 'Consultez les produits fabriqués par votre pâtisserie.',
    endpoint: '/catalog/products/',
    columns: [
      ['name', 'Produit'],
      ['sku', 'Référence'],
      ['category_name', 'Catégorie'],
      ['base_price', 'Prix'],
      ['is_active', 'Actif'],
    ],
  },
  variants: {
    title: 'Variantes',
    description: 'Consultez les formats et déclinaisons des produits.',
    endpoint: '/catalog/variants/',
    columns: [
      ['name', 'Variante'],
      ['sku', 'Référence'],
      ['product_slug', 'Produit'],
      ['price', 'Prix'],
      ['is_active', 'Active'],
    ],
  },
  ingredients: {
    title: 'Ingrédients',
    description: 'Référentiel des ingrédients disponibles pour les recettes.',
    endpoint: '/catalog/ingredients/',
    columns: [
      ['sku', 'Référence'],
      ['name', 'Ingrédient'],
      ['unit', 'Unité'],
      ['average_unit_cost', 'Coût unitaire'],
      ['is_active', 'Actif'],
    ],
  },
  recipes: {
    title: 'Recettes',
    description: 'Consultez les recettes et les produits associés.',
    endpoint: '/ops/recipes/',
    columns: [
      ['name', 'Recette'],
      ['product_slug', 'Produit'],
      ['variant_sku', 'Variante'],
      ['yield_quantity', 'Rendement'],
      ['is_active', 'Active'],
    ],
  },
  stock: {
    title: 'Stock des ingrédients',
    description: 'Vérifiez les quantités et les seuils de réapprovisionnement.',
    endpoint: '/ops/inventory-items/',
    columns: [
      ['ingredient_sku', 'Référence'],
      ['ingredient_name', 'Ingrédient'],
      ['branch_code', 'Succursale'],
      ['quantity_on_hand', 'Disponible'],
      ['reserved_quantity', 'Réservée'],
      ['reorder_level', 'Seuil d’alerte'],
      ['expiry_date', 'Expiration'],
    ],
  },
};

function unwrap(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

function errorText(error) {
  const data = error?.response?.data;
  if (data?.detail) return data.detail;
  if (data && typeof data === 'object') {
    const messages = Object.values(data).flat().filter(Boolean);
    if (messages.length) return messages.join(' ');
  }
  return error?.message || 'Une erreur est survenue.';
}

function localized(value) {
  if (value && typeof value === 'object') {
    return value.fr || value.en || value.ar || '—';
  }
  return value ?? '—';
}

function getChefBranches(user, tenantSlug) {
  return [...new Map(
    (user?.roles || [])
      .filter(
        (role) =>
          role.code === 'PASTRY_CHEF' &&
          role.branch_id &&
          (!role.tenant_slug || role.tenant_slug === tenantSlug)
      )
      .map((role) => [
        role.branch_id,
        {
          id: role.branch_id,
          label: [
            role.branch_code,
            role.branch_name?.fr || role.branch_name?.en,
          ].filter(Boolean).join(' · ') || `Succursale ${role.branch_id.slice(0, 8)}`,
        },
      ])
  ).values()];
}

function useChefBranch() {
  const { user } = useAuth();
  const { currentTenant } = useTenant();
  const branches = getChefBranches(user, currentTenant?.slug);
  const storageKey = `pastry_chef_branch_${currentTenant?.slug || 'default'}`;
  const [storedBranchId, setStoredBranchId] = useState(
    () => localStorage.getItem(storageKey) || ''
  );
  const branchId = branches.some((branch) => branch.id === storedBranchId)
    ? storedBranchId
    : branches[0]?.id || '';
  const selectBranch = (value) => {
    localStorage.setItem(storageKey, value);
    setStoredBranchId(value);
  };
  return { branches, branchId, selectBranch, currentTenant };
}

function useProductionData(branchId) {
  const [tasks, setTasks] = useState([]);
  const [statuses, setStatuses] = useState([]);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const requestKey = `${branchId || 'all'}:${refreshKey}`;
  const [loadedKey, setLoadedKey] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get('/ops/production-tasks/', {
        params: { page_size: 100, ...(branchId ? { branch: branchId } : {}) },
      }),
      api.get('/ops/production-statuses/', { params: { page_size: 100 } }),
    ])
      .then(([taskResponse, statusResponse]) => {
        if (!active) return;
        setTasks(unwrap(taskResponse.data));
        setStatuses(unwrap(statusResponse.data));
        setError('');
        setLoadedKey(requestKey);
      })
      .catch((requestError) => {
        if (!active) return;
        setError(errorText(requestError));
        setLoadedKey(requestKey);
      });
    return () => {
      active = false;
    };
  }, [branchId, refreshKey, requestKey]);

  return {
    tasks,
    statuses,
    loading: loadedKey !== requestKey,
    error: loadedKey === requestKey ? error : '',
    refresh: () => setRefreshKey((value) => value + 1),
  };
}

export function PastryChefDashboard() {
  const { user } = useAuth();
  const { branches, branchId, selectBranch, currentTenant } = useChefBranch();
  const { tasks, statuses, loading, error, refresh } = useProductionData(branchId);
  const [search, setSearch] = useState('');
  const [statusSelection, setStatusSelection] = useState({});
  const [busyId, setBusyId] = useState('');
  const [actionError, setActionError] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [form, setForm] = useState({
    product: '',
    quantity: '1',
    priority: 'normal',
    due_at: '',
    notes: '',
  });

  const visibleTasks = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return tasks.filter((task) => {
      const branchMatches = !branchId || task.branch === branchId;
      const text = [
        localized(task.product_name),
        task.product_slug,
        task.order_number,
        task.status_code,
      ].join(' ').toLocaleLowerCase();
      return branchMatches && (!query || text.includes(query));
    });
  }, [branchId, search, tasks]);

  const openTasks = visibleTasks.filter((task) => !task.completed_at);
  const overdueTasks = openTasks.filter((task) => task.is_overdue);
  const completedTasks = visibleTasks.filter((task) => task.completed_at);

  const changeStatus = async (task) => {
    const nextStatus = statusSelection[task.id] || task.status;
    if (nextStatus === task.status) return;
    setBusyId(task.id);
    setActionError('');
    try {
      await api.post(`/ops/production-tasks/${task.id}/update-status/`, {
        status: nextStatus,
      });
      refresh();
    } catch (requestError) {
      setActionError(errorText(requestError));
    } finally {
      setBusyId('');
    }
  };

  const openCreateForm = async () => {
    setCreateOpen(true);
    setFormError('');
    setProductsLoading(true);
    try {
      const response = await api.get('/catalog/products/', {
        params: { is_active: true, page_size: 100 },
      });
      setProducts(unwrap(response.data));
    } catch (requestError) {
      setFormError(errorText(requestError));
    } finally {
      setProductsLoading(false);
    }
  };

  const createTask = async (event) => {
    event.preventDefault();
    if (!branchId) {
      setFormError('Aucune succursale n’est associée à votre compte.');
      return;
    }
    setSaving(true);
    setFormError('');
    const payload = {
      branch: branchId,
      product: form.product,
      quantity: Number(form.quantity),
      priority: form.priority,
      ...(form.due_at ? { due_at: new Date(form.due_at).toISOString() } : {}),
      ...(form.notes.trim() ? { notes: form.notes.trim() } : {}),
    };
    try {
      await api.post('/ops/production-tasks/', payload);
      setCreateOpen(false);
      setForm({ product: '', quantity: '1', priority: 'normal', due_at: '', notes: '' });
      refresh();
    } catch (requestError) {
      setFormError(errorText(requestError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="chef-page">
      <section className="chef-hero">
        <div>
          <span className="chef-eyebrow">ESPACE CHEF PÂTISSIER</span>
          <h1>Bonjour{user?.first_name ? `, ${user.first_name}` : ''}</h1>
          <p>{currentTenant?.name || 'Votre pâtisserie'} · Pilotez votre atelier et suivez les productions.</p>
        </div>
        <div className="chef-hero-mark" aria-hidden="true">♨</div>
      </section>

      <div className="chef-toolbar">
        <label>
          <span>Succursale</span>
          <select value={branchId} onChange={(event) => selectBranch(event.target.value)}>
            {branches.map((branch) => (
              <option key={branch.id} value={branch.id}>{branch.label}</option>
            ))}
          </select>
        </label>
        <div className="chef-toolbar-actions">
          <button className="chef-button chef-button-primary" type="button" onClick={openCreateForm} disabled={!branchId}>
            + Nouvelle tâche
          </button>
          <button className="chef-button chef-button-light" type="button" onClick={refresh} disabled={loading}>
            {loading ? 'Actualisation…' : 'Actualiser'}
          </button>
        </div>
      </div>

      {!branches.length && (
        <div className="chef-alert" role="alert">
          Aucune succursale n’est associée à votre rôle. Demandez à un administrateur de vérifier votre affectation.
        </div>
      )}
      {(error || actionError) && (
        <div className="chef-alert" role="alert">
          {error || actionError}
        </div>
      )}

      <div className="chef-kpis">
        <ChefKpi label="À produire" value={loading ? '…' : openTasks.length} icon="⚒" />
        <ChefKpi label="En retard" value={loading ? '…' : overdueTasks.length} icon="◷" tone="warning" />
        <ChefKpi label="Terminées" value={loading ? '…' : completedTasks.length} icon="✓" tone="success" />
      </div>

      <section className="card chef-production-panel">
        <div className="chef-section-heading">
          <div>
            <span className="chef-eyebrow">KITCHEN DISPLAY</span>
            <h2>Ordres de production</h2>
          </div>
          <label className="chef-search">
            <span className="sr-only">Rechercher une tâche</span>
            <input
              type="search"
              placeholder="Produit ou commande…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
        </div>

        {loading ? (
          <div className="chef-empty">Chargement des tâches de production…</div>
        ) : visibleTasks.length === 0 ? (
          <div className="chef-empty">
            Aucune tâche pour cette succursale. Créez un ordre pour démarrer la production.
          </div>
        ) : (
          <div className="chef-task-grid">
            {visibleTasks.map((task) => {
              const status = statuses.find((item) => item.id === task.status);
              const selectedStatus = statusSelection[task.id] || task.status;
              const overdue = task.is_overdue;
              return (
                <article className={`chef-task-card ${overdue ? 'is-overdue' : ''}`} key={task.id}>
                  <div className="chef-task-top">
                    <span className="chef-task-branch">{task.branch_code || 'ATELIER'}</span>
                    <span
                      className="chef-status"
                      style={status?.color ? { '--chef-status-color': status.color } : undefined}
                    >
                      {localized(status?.name) || task.status_code}
                    </span>
                  </div>
                  <h3>{localized(task.product_name) || task.product_slug}</h3>
                  <p className="chef-task-reference">
                    {task.order_number ? `Commande ${task.order_number}` : 'Production interne'}
                    {task.variant_sku ? ` · ${task.variant_sku}` : ''}
                  </p>
                  <div className="chef-task-facts">
                    <span><small>Quantité</small><strong>{task.quantity}</strong></span>
                    <span><small>Priorité</small><strong className={`chef-priority chef-priority-${task.priority}`}>{task.priority}</strong></span>
                    <span><small>Échéance</small><strong>{formatDate(task.due_at)}</strong></span>
                  </div>
                  <div className="chef-task-actions">
                    <select
                      aria-label={`Statut de ${localized(task.product_name)}`}
                      value={selectedStatus}
                      onChange={(event) => setStatusSelection((current) => ({
                        ...current,
                        [task.id]: event.target.value,
                      }))}
                    >
                      {statuses.map((item) => (
                        <option key={item.id} value={item.id}>{localized(item.name) || item.code}</option>
                      ))}
                    </select>
                    <button
                      className="chef-button chef-button-primary"
                      type="button"
                      disabled={busyId === task.id || selectedStatus === task.status}
                      onClick={() => changeStatus(task)}
                    >
                      {busyId === task.id ? 'Enregistrement…' : 'Mettre à jour'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="chef-reference-links" aria-label="Référentiels de production">
        {[
          ['recipes', 'Recettes', 'Consulter les fiches de fabrication', '♨'],
          ['ingredients', 'Ingrédients', 'Voir le référentiel atelier', '◌'],
          ['stock', 'Stock', 'Vérifier les quantités disponibles', '▤'],
        ].map(([module, title, description, icon]) => (
          <Link to={`/chef/${module}`} className="card chef-reference-card" key={module}>
            <span className="chef-reference-icon" aria-hidden="true">{icon}</span>
            <span><strong>{title}</strong><small>{description}</small></span>
            <span aria-hidden="true">→</span>
          </Link>
        ))}
      </section>

      {createOpen && (
        <div className="chef-modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setCreateOpen(false);
        }}>
          <section className="chef-modal card" role="dialog" aria-modal="true" aria-labelledby="chef-create-title">
            <div className="chef-section-heading">
              <div>
                <span className="chef-eyebrow">ATELIER</span>
                <h2 id="chef-create-title">Nouvelle tâche</h2>
              </div>
              <button className="chef-close" type="button" onClick={() => setCreateOpen(false)} aria-label="Fermer">×</button>
            </div>
            <form onSubmit={createTask}>
              <label>
                Produit
                <select
                  required
                  value={form.product}
                  onChange={(event) => setForm((current) => ({ ...current, product: event.target.value }))}
                  disabled={productsLoading}
                >
                  <option value="">{productsLoading ? 'Chargement…' : 'Choisir un produit'}</option>
                  {products.map((product) => (
                    <option key={product.id} value={product.id}>{localized(product.name) || product.slug}</option>
                  ))}
                </select>
              </label>
              <div className="chef-form-row">
                <label>
                  Quantité
                  <input
                    type="number"
                    min="1"
                    max="9999"
                    required
                    value={form.quantity}
                    onChange={(event) => setForm((current) => ({ ...current, quantity: event.target.value }))}
                  />
                </label>
                <label>
                  Priorité
                  <select value={form.priority} onChange={(event) => setForm((current) => ({ ...current, priority: event.target.value }))}>
                    <option value="low">Basse</option>
                    <option value="normal">Normale</option>
                    <option value="high">Haute</option>
                    <option value="urgent">Urgente</option>
                  </select>
                </label>
              </div>
              <label>
                Échéance (facultatif)
                <input
                  type="datetime-local"
                  value={form.due_at}
                  onChange={(event) => setForm((current) => ({ ...current, due_at: event.target.value }))}
                />
              </label>
              <label>
                Consignes (facultatif)
                <textarea
                  rows="3"
                  maxLength="2000"
                  value={form.notes}
                  onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
                />
              </label>
              {formError && <div className="chef-alert" role="alert">{formError}</div>}
              <div className="chef-form-actions">
                <button className="chef-button chef-button-light" type="button" onClick={() => setCreateOpen(false)}>Annuler</button>
                <button className="chef-button chef-button-primary" type="submit" disabled={saving || productsLoading || !products.length}>
                  {saving ? 'Création…' : 'Créer la tâche'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}

export function PastryChefModulePage() {
  const { module } = useParams();
  if (module === 'production') return <PastryChefDashboard />;
  const config = READ_ONLY_MODULES[module];
  return config ? <PastryChefReadOnlyModule config={config} module={module} /> : <PastryChefDashboard />;
}

function PastryChefReadOnlyModule({ config, module }) {
  const { branches, branchId, selectBranch, currentTenant } = useChefBranch();
  const [records, setRecords] = useState([]);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const requestKey = `${module}:${branchId}:${refreshKey}`;
  const [loadedKey, setLoadedKey] = useState('');

  useEffect(() => {
    let active = true;
    api.get(config.endpoint, {
      params: {
        page_size: 100,
        ...(module === 'stock' && branchId ? { branch: branchId } : {}),
      },
    })
      .then((response) => {
        if (!active) return;
        setRecords(unwrap(response.data));
        setError('');
        setLoadedKey(requestKey);
      })
      .catch((requestError) => {
        if (active) {
          setError(errorText(requestError));
          setLoadedKey(requestKey);
        }
      });
    return () => {
      active = false;
    };
  }, [branchId, config.endpoint, module, refreshKey, requestKey]);

  const loading = loadedKey !== requestKey;
  const filteredRecords = records.filter((record) => {
    const query = search.trim().toLocaleLowerCase();
    if (!query) return true;
    return config.columns
      .map(([field]) => localized(record[field]))
      .join(' ')
      .toLocaleLowerCase()
      .includes(query);
  });

  return (
    <main className="chef-page chef-module-page">
      <section className="chef-hero chef-hero-compact">
        <div>
          <span className="chef-eyebrow">RÉFÉRENTIELS DE PRODUCTION</span>
          <h1>{config.title}</h1>
          <p>{currentTenant?.name || 'Votre pâtisserie'} · {config.description}</p>
        </div>
        <div className="chef-hero-mark" aria-hidden="true">♨</div>
      </section>
      <div className="chef-toolbar">
        {module === 'stock' ? (
          <label>
            <span>Succursale</span>
            <select value={branchId} onChange={(event) => selectBranch(event.target.value)}>
              {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.label}</option>)}
            </select>
          </label>
        ) : <span />}
        <div className="chef-toolbar-actions">
          <label className="chef-search">
            <span className="sr-only">Rechercher</span>
            <input type="search" placeholder="Rechercher…" value={search} onChange={(event) => setSearch(event.target.value)} />
          </label>
          <button className="chef-button chef-button-light" type="button" onClick={() => setRefreshKey((value) => value + 1)} disabled={loading}>
            Actualiser
          </button>
        </div>
      </div>
      {loadedKey === requestKey && error && <div className="chef-alert" role="alert">{error}</div>}
      <section className="card chef-table-panel">
        {loading ? (
          <div className="chef-empty">Chargement de {config.title.toLocaleLowerCase()}…</div>
        ) : filteredRecords.length === 0 ? (
          <div className="chef-empty">Aucune donnée à afficher.</div>
        ) : (
          <div className="chef-table-wrap">
            <table className="chef-table">
              <thead>
                <tr>{config.columns.map(([, label]) => <th key={label}>{label}</th>)}</tr>
              </thead>
              <tbody>
                {filteredRecords.map((record) => (
                  <tr key={record.id}>
                    {config.columns.map(([field]) => (
                      <td key={field}>{formatCell(record[field], field)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

function ChefKpi({ label, value, icon, tone = '' }) {
  return (
    <article className={`card chef-kpi ${tone ? `chef-kpi-${tone}` : ''}`}>
      <span className="chef-kpi-icon" aria-hidden="true">{icon}</span>
      <span>{label}</span>
      <strong>{value}</strong>
    </article>
  );
}

function formatCell(value, field) {
  if (field === 'is_active') return value ? 'Oui' : 'Non';
  if (field.includes('date') || field.endsWith('_at')) return formatDate(value);
  if (typeof value === 'boolean') return value ? 'Oui' : 'Non';
  return localized(value);
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : new Intl.DateTimeFormat('fr-FR', {
        dateStyle: 'short',
        ...(String(value).includes('T') ? { timeStyle: 'short' } : {}),
      }).format(date);
}
