import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useTenant } from '../context/TenantContext';
import './InventoryManagerPages.css';

function unwrap(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

function errorText(error) {
  const data = error?.response?.data;
  if (data?.detail) return data.detail;
  if (data?.error) return data.error;
  return error?.message || 'Erreur de chargement.';
}

function localized(value) {
  if (value && typeof value === 'object') {
    return value.fr || value.en || value.ar || '—';
  }
  return value || '—';
}

function money(value, currency) {
  return new Intl.NumberFormat('fr-TN', {
    style: 'currency',
    currency,
    minimumFractionDigits: 3,
  }).format(Number(value || 0));
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : new Intl.DateTimeFormat('fr-FR', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(date);
}

export function InventoryManagerDashboard() {
  const { user } = useAuth();
  const { currentTenant } = useTenant();
  const [branches, setBranches] = useState([]);
  const [branchId, setBranchId] = useState('');
  const [stock, setStock] = useState([]);
  const [movements, setMovements] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [errors, setErrors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadedKey, setLoadedKey] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const requestKey = `${currentTenant?.slug || ''}:${branchId}:${refreshKey}`;
  const currency = currentTenant?.default_currency || 'TND';

  useEffect(() => {
    let active = true;
    const branchParams = branchId ? { branch: branchId } : {};
    Promise.allSettled([
      api.get('/ops/branches/', { params: { is_active: true, page_size: 100 } }),
      api.get('/ops/inventory-items/', { params: { ...branchParams, page_size: 100 } }),
      api.get('/ops/stock-movements/', { params: { page_size: 8 } }),
      api.get('/ops/purchases/', { params: { ...branchParams, page_size: 100 } }),
    ]).then((results) => {
      if (!active) return;
      const labels = ['succursales', 'stock', 'mouvements', 'achats'];
      const setters = [setBranches, setStock, setMovements, setPurchases];
      const nextErrors = [];
      results.forEach((result, index) => {
        if (result.status === 'fulfilled') {
          const records = unwrap(result.value.data);
          setters[index](records);
        } else {
          setters[index]([]);
          nextErrors.push(`${labels[index]} : ${errorText(result.reason)}`);
        }
      });
      setErrors(nextErrors);
      setLoadedKey(requestKey);
    });
    return () => {
      active = false;
    };
  }, [branchId, currentTenant?.slug, refreshKey, requestKey]);

  const lowStock = stock.filter((item) =>
    Number(item.quantity_on_hand) - Number(item.reserved_quantity) <= Number(item.reorder_level)
  );
  const expiring = stock.filter((item) => {
    if (!item.expiry_date) return false;
    const daysLeft = (new Date(`${item.expiry_date}T00:00:00`) - new Date()) / 86400000;
    return daysLeft >= 0 && daysLeft <= 30;
  });
  const openPurchases = purchases.filter((purchase) =>
    ['draft', 'ordered', 'partially_received'].includes(purchase.status)
  );
  const stockIds = useMemo(() => new Set(stock.map((item) => item.id)), [stock]);
  const visibleMovements = movements.filter((movement) =>
    !branchId || stockIds.has(movement.inventory_item)
  );
  const branchLabel = branches.find((branch) => branch.id === branchId)?.code;
  const isLoading = loading || loadedKey !== requestKey;

  const refresh = () => {
    setLoading(true);
    setRefreshKey((value) => value + 1);
  };

  return (
    <main className="inventory-dashboard">
      <section className="inventory-hero">
        <div>
          <span className="inventory-eyebrow">ESPACE GESTIONNAIRE DE STOCK</span>
          <h1>Bonjour{user?.first_name ? `, ${user.first_name}` : ''}</h1>
          <p>{currentTenant?.name || 'Votre entreprise'}{branchLabel ? ` · ${branchLabel}` : ''}</p>
        </div>
        <span className="inventory-hero-icon" aria-hidden="true">▤</span>
      </section>

      <div className="inventory-toolbar">
        <label className="inventory-branch">
          <span>Succursale suivie</span>
          <select value={branchId} onChange={(event) => setBranchId(event.target.value)}>
            <option value="">Toutes les succursales</option>
            {branches.map((branch) => (
              <option key={branch.id} value={branch.id}>{branch.code} · {localized(branch.name)}</option>
            ))}
          </select>
        </label>
        <button className="btn btn-secondary" type="button" onClick={refresh} disabled={isLoading}>
          {isLoading ? 'Actualisation…' : 'Actualiser'}
        </button>
      </div>

      {errors.length > 0 && (
        <div className="inventory-alert" role="alert">
          Certaines données sont indisponibles : {errors.join(' · ')}
        </div>
      )}

      <div className="inventory-kpis">
        <InventoryKpi label="Références en stock" value={isLoading ? '…' : stock.length} icon="▤" />
        <InventoryKpi label="Sous le seuil d’alerte" value={isLoading ? '…' : lowStock.length} icon="!" tone="warning" />
        <InventoryKpi label="À péremption sous 30 jours" value={isLoading ? '…' : expiring.length} icon="◷" tone="warning" />
        <InventoryKpi label="Achats à suivre" value={isLoading ? '…' : openPurchases.length} icon="▧" />
      </div>

      <div className="inventory-dashboard-grid">
        <section className="card inventory-panel">
          <div className="inventory-panel-heading">
            <div><span className="inventory-eyebrow">À SURVEILLER</span><h2>Alertes de stock</h2></div>
            <Link to="/inventory/items">Gérer le stock →</Link>
          </div>
          {isLoading ? (
            <div className="inventory-empty">Chargement des articles…</div>
          ) : lowStock.length === 0 ? (
            <div className="inventory-empty">Aucun article sous son seuil de réapprovisionnement.</div>
          ) : (
            <div className="inventory-alert-list">
              {lowStock.slice(0, 6).map((item) => (
                <div className="inventory-alert-row" key={item.id}>
                  <span className="inventory-alert-mark">!</span>
                  <span><strong>{localized(item.ingredient_name)}</strong><small>{item.ingredient_sku} · {item.branch_code}</small></span>
                  <strong>{item.quantity_on_hand} / {item.reorder_level}</strong>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card inventory-panel">
          <div className="inventory-panel-heading">
            <div><span className="inventory-eyebrow">APPROVISIONNEMENT</span><h2>Achats en cours</h2></div>
            <Link to="/inventory/purchases">Voir les achats →</Link>
          </div>
          {isLoading ? (
            <div className="inventory-empty">Chargement des achats…</div>
          ) : openPurchases.length === 0 ? (
            <div className="inventory-empty">Aucun achat en attente de suivi.</div>
          ) : (
            <div className="inventory-purchase-list">
              {openPurchases.slice(0, 5).map((purchase) => (
                <div className="inventory-purchase-row" key={purchase.id}>
                  <span><strong>{purchase.purchase_number}</strong><small>{purchase.supplier_name} · {purchase.branch_code}</small></span>
                  <span className={`inventory-status inventory-status-${purchase.status}`}>{purchase.status.replaceAll('_', ' ')}</span>
                  <strong>{money(purchase.total_amount, currency)}</strong>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="card inventory-panel inventory-recent-panel">
        <div className="inventory-panel-heading">
          <div><span className="inventory-eyebrow">TRAÇABILITÉ</span><h2>Mouvements récents</h2></div>
          <Link to="/inventory/movements">Historique complet →</Link>
        </div>
        {isLoading ? (
          <div className="inventory-empty">Chargement des mouvements…</div>
        ) : visibleMovements.length === 0 ? (
          <div className="inventory-empty">Aucun mouvement récent.</div>
        ) : (
          <div className="inventory-movement-list">
            {visibleMovements.slice(0, 6).map((movement) => (
              <div className="inventory-movement-row" key={movement.id}>
                <span className={`inventory-movement-delta ${Number(movement.quantity_delta) < 0 ? 'negative' : ''}`}>
                  {Number(movement.quantity_delta) > 0 ? '+' : ''}{movement.quantity_delta}
                </span>
                <span><strong>{movement.inventory_item_sku}</strong><small>{movement.movement_type.replaceAll('_', ' ')} · {formatDate(movement.created_at)}</small></span>
                <strong>Solde : {movement.balance_after}</strong>
              </div>
            ))}
          </div>
        )}
      </section>

      <nav className="inventory-shortcuts" aria-label="Accès rapide gestion du stock">
        {[
          ['Stock par succursale', '/inventory/items', '▤'],
          ['Ingrédients', '/inventory/ingredients', '✦'],
          ['Fournisseurs', '/inventory/suppliers', '♧'],
          ['Créer un achat', '/inventory/purchases', '＋'],
        ].map(([label, to, icon]) => (
          <Link className="card inventory-shortcut" to={to} key={to}>
            <span>{icon}</span><strong>{label}</strong><span aria-hidden="true">→</span>
          </Link>
        ))}
      </nav>
    </main>
  );
}

function InventoryKpi({ label, value, icon, tone = 'default' }) {
  return (
    <section className={`card inventory-kpi inventory-kpi-${tone}`}>
      <div><span>{label}</span><span aria-hidden="true">{icon}</span></div>
      <strong>{value}</strong>
    </section>
  );
}
