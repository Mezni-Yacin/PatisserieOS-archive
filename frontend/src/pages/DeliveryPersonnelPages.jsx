import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useTenant } from '../context/TenantContext';
import './DeliveryPersonnelPages.css';

const STATUS_LABELS = {
  pending: 'À assigner',
  assigned: 'À récupérer',
  picked_up: 'Récupérée',
  in_transit: 'En route',
  delivered: 'Livrée',
  failed: 'Échec',
};

function unwrap(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

function errorText(error, fallback) {
  const data = error?.response?.data;
  if (typeof data === 'string') return data;
  if (data?.detail) return data.detail;
  if (data?.error) return data.error;
  if (data && typeof data === 'object') {
    return Object.entries(data)
      .map(([key, value]) => `${key} : ${Array.isArray(value) ? value.join(', ') : value}`)
      .join(' · ');
  }
  return fallback;
}

function money(value, currency) {
  return new Intl.NumberFormat('fr-TN', {
    style: 'currency',
    currency,
    minimumFractionDigits: 3,
  }).format(Number(value || 0));
}

function dateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : new Intl.DateTimeFormat('fr-FR', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(date);
}

function getDriverBranches(user, tenantSlug) {
  const assignments = (user?.roles || []).filter(
    (role) =>
      role.code === 'DELIVERY_PERSONNEL' &&
      role.branch_id &&
      (!role.tenant_slug || role.tenant_slug === tenantSlug)
  );
  return [...new Map(assignments.map((role) => [
    role.branch_id,
    {
      id: role.branch_id,
      label: [
        role.branch_code,
        role.branch_name?.fr || role.branch_name?.en,
      ].filter(Boolean).join(' · ') || `Succursale ${role.branch_id.slice(0, 8)}`,
    },
  ])).values()];
}

function useDriverDeliveries() {
  const { user } = useAuth();
  const { currentTenant } = useTenant();
  const branches = getDriverBranches(user, currentTenant?.slug);
  const storageKey = `delivery_branch_${currentTenant?.slug || 'default'}`;
  const [storedBranchId, setStoredBranchId] = useState(
    () => localStorage.getItem(storageKey) || ''
  );
  const [deliveries, setDeliveries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadedKey, setLoadedKey] = useState('');
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const branchId = branches.some((branch) => branch.id === storedBranchId)
    ? storedBranchId
    : branches[0]?.id || '';
  const requestKey = `${currentTenant?.slug || ''}:${branchId}:${refreshKey}`;

  useEffect(() => {
    if (!branchId) return undefined;
    let active = true;
    api.get('/ops/deliveries/', {
      params: { branch: branchId, page_size: 100 },
    })
      .then((response) => {
        if (!active) return;
        setDeliveries(unwrap(response.data));
        setError('');
        setLoadedKey(requestKey);
      })
      .catch((requestError) => {
        if (!active) return;
        setError(errorText(requestError, 'Impossible de charger vos missions.'));
        setLoadedKey(requestKey);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [branchId, currentTenant?.slug, refreshKey, requestKey]);

  const selectBranch = (id) => {
    localStorage.setItem(storageKey, id);
    setStoredBranchId(id);
  };
  const refresh = () => {
    setLoading(true);
    setRefreshKey((value) => value + 1);
  };

  return {
    branches,
    branchId,
    selectBranch,
    deliveries,
    loading: loading || loadedKey !== requestKey,
    error,
    refresh,
    currentTenant,
  };
}

function branchLabel(branches, branchId) {
  return branches.find((branch) => branch.id === branchId)?.label || 'Aucune succursale affectée';
}

function addressOf(delivery) {
  const address = delivery.delivery_address_summary || {};
  const snapshot = delivery.address_snapshot || {};
  return {
    recipient: address.recipient_name || snapshot.recipient_name || snapshot.name || 'Client',
    phone: address.recipient_phone || snapshot.recipient_phone || snapshot.phone || '',
    line: address.address_line || snapshot.address_line || snapshot.address || '',
    city: address.city || snapshot.city || '',
    governorate: address.governorate || snapshot.governorate || '',
    instructions: address.instructions || snapshot.instructions || '',
    latitude: snapshot.latitude,
    longitude: snapshot.longitude,
  };
}

function destinationUrl(address) {
  const query = address.latitude && address.longitude
    ? `${address.latitude},${address.longitude}`
    : [address.line, address.city, address.governorate].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

function DeliveryBranchPicker({ branches, branchId, onChange }) {
  if (!branches.length) return null;
  if (branches.length === 1) {
    return <div className="delivery-branch"><span>Succursale</span><strong>{branches[0].label}</strong></div>;
  }
  return (
    <label className="delivery-branch">
      <span>Succursale</span>
      <select value={branchId} onChange={(event) => onChange(event.target.value)}>
        {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.label}</option>)}
      </select>
    </label>
  );
}

export function DeliveryPersonnelDashboard() {
  const { user } = useAuth();
  const {
    branches, branchId, selectBranch, deliveries, loading, error, refresh, currentTenant,
  } = useDriverDeliveries();
  const active = deliveries.filter((delivery) =>
    ['assigned', 'picked_up', 'in_transit'].includes(delivery.status)
  );
  const delivered = deliveries.filter((delivery) => delivery.status === 'delivered');
  const pending = deliveries.filter((delivery) => delivery.status === 'assigned');
  const currency = currentTenant?.default_currency || 'TND';

  return (
    <main className="delivery-dashboard">
      <section className="delivery-hero">
        <div>
          <span className="delivery-eyebrow">ESPACE LIVREUR</span>
          <h1>Bonjour{user?.first_name ? `, ${user.first_name}` : ''}</h1>
          <p>{currentTenant?.name || 'Votre entreprise'} · {branchLabel(branches, branchId)}</p>
        </div>
        <span className="delivery-hero-icon" aria-hidden="true">➜</span>
      </section>

      <div className="delivery-toolbar">
        <DeliveryBranchPicker branches={branches} branchId={branchId} onChange={selectBranch} />
        <button className="btn btn-secondary" type="button" onClick={refresh} disabled={loading || !branchId}>
          {loading ? 'Actualisation…' : 'Actualiser'}
        </button>
      </div>

      {!branchId ? (
        <div className="delivery-alert" role="alert">
          Aucune succursale n’est associée à votre rôle de livreur. Demandez à un administrateur de vous affecter à une succursale.
        </div>
      ) : (
        <>
          {error && <div className="delivery-alert" role="alert">{error}</div>}
          <div className="delivery-kpis">
            <DeliveryKpi label="Missions actives" value={loading ? '…' : active.length} icon="➜" />
            <DeliveryKpi label="À récupérer" value={loading ? '…' : pending.length} icon="⌂" />
            <DeliveryKpi label="En cours" value={loading ? '…' : active.filter((item) => ['picked_up', 'in_transit'].includes(item.status)).length} icon="◷" />
            <DeliveryKpi label="Livrées" value={loading ? '…' : delivered.length} icon="✓" />
          </div>

          <section className="card delivery-panel">
            <div className="delivery-panel-heading">
              <div><span className="delivery-eyebrow">VOTRE TOURNÉE</span><h2>Missions à traiter</h2></div>
              <Link to="/delivery/missions">Toutes les missions →</Link>
            </div>
            {loading ? (
              <div className="delivery-empty">Chargement de vos livraisons…</div>
            ) : active.length === 0 ? (
              <div className="delivery-empty">Aucune livraison ne vous est actuellement assignée.</div>
            ) : (
              <div className="delivery-mission-list">
                {active.slice(0, 4).map((delivery) => (
                  <DeliveryMissionCard
                    key={delivery.id}
                    delivery={delivery}
                    currency={currency}
                    compact
                  />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}

export function DeliveryPersonnelModulePage() {
  const { module } = useParams();
  const {
    branches, branchId, selectBranch, deliveries, loading, error, refresh, currentTenant,
  } = useDriverDeliveries();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('active');
  const [feedback, setFeedback] = useState('');
  const [actionError, setActionError] = useState('');
  const [busyId, setBusyId] = useState('');
  const [dialog, setDialog] = useState(null);
  const currency = currentTenant?.default_currency || 'TND';

  const filteredDeliveries = useMemo(() => {
    const query = search.trim().toLowerCase();
    return deliveries.filter((delivery) => {
      const address = addressOf(delivery);
      const matchesFilter = filter === 'all'
        || (filter === 'active' && ['assigned', 'picked_up', 'in_transit'].includes(delivery.status))
        || delivery.status === filter;
      const haystack = [
        delivery.order_number,
        address.recipient,
        address.phone,
        address.line,
        address.city,
      ].join(' ').toLowerCase();
      return matchesFilter && (!query || haystack.includes(query));
    });
  }, [deliveries, filter, search]);

  const runAction = async (delivery, action, payload) => {
    setBusyId(delivery.id);
    setActionError('');
    setFeedback('');
    try {
      const isFormData = payload instanceof FormData;
      await api.post(
        `/ops/deliveries/${delivery.id}/${action}/`,
        payload,
        isFormData ? { headers: { 'Content-Type': 'multipart/form-data' } } : undefined
      );
      setDialog(null);
      setFeedback(`La mission ${delivery.order_number || ''} a été mise à jour.`);
      refresh();
    } catch (requestError) {
      setActionError(errorText(requestError, 'Impossible de mettre à jour cette mission.'));
    } finally {
      setBusyId('');
    }
  };

  const submitDialog = async (event) => {
    event.preventDefault();
    const { delivery, type } = dialog;
    if (type === 'fail') {
      const form = new FormData(event.currentTarget);
      await runAction(delivery, 'fail', { failure_reason: form.get('failure_reason') });
      return;
    }
    const form = new FormData(event.currentTarget);
    const amount = form.get('cod_amount_collected');
    const photo = form.get('proof_photo');
    const payload = new FormData();
    if (amount !== '') payload.append('cod_amount_collected', amount);
    if (photo instanceof File && photo.size > 0) payload.append('proof_photo', photo);
    await runAction(delivery, 'deliver', photo instanceof File && photo.size > 0
      ? payload
      : { cod_amount_collected: amount || '0.000' });
  };

  if (module !== 'missions') {
    return <main className="delivery-page"><div className="delivery-alert">Cette interface n’existe pas.</div></main>;
  }

  return (
    <main className="delivery-page">
      <header className="delivery-page-header">
        <div><span className="delivery-eyebrow">TOURNÉE ET SUIVI</span><h1>Mes missions</h1><p>Consultez vos commandes assignées et actualisez leur statut.</p></div>
        <DeliveryBranchPicker branches={branches} branchId={branchId} onChange={selectBranch} />
      </header>
      {error && <div className="delivery-alert" role="alert">{error}</div>}
      {actionError && <div className="delivery-alert" role="alert">{actionError}</div>}
      {feedback && <div className="delivery-success" role="status">{feedback}</div>}
      {!branchId ? (
        <div className="delivery-alert" role="alert">Aucune succursale n’est associée à votre rôle.</div>
      ) : (
        <>
          <div className="delivery-list-toolbar">
            <label className="delivery-search"><span className="sr-only">Rechercher une mission</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Commande, client, adresse…" /></label>
            <select aria-label="Filtrer les missions" value={filter} onChange={(event) => setFilter(event.target.value)}>
              <option value="active">Missions actives</option>
              <option value="all">Toutes les missions</option>
              <option value="assigned">À récupérer</option>
              <option value="picked_up">Récupérées</option>
              <option value="in_transit">En route</option>
              <option value="delivered">Livrées</option>
              <option value="failed">Échec</option>
            </select>
            <button className="btn btn-secondary" type="button" onClick={refresh} disabled={loading}>{loading ? 'Chargement…' : 'Actualiser'}</button>
          </div>
          {loading ? (
            <div className="delivery-empty">Chargement de vos missions…</div>
          ) : filteredDeliveries.length === 0 ? (
            <div className="card delivery-empty">Aucune mission ne correspond à votre recherche.</div>
          ) : (
            <div className="delivery-mission-list">
              {filteredDeliveries.map((delivery) => (
                <DeliveryMissionCard
                  key={delivery.id}
                  delivery={delivery}
                  currency={currency}
                  busy={busyId === delivery.id}
                  onAction={(type) => {
                    setActionError('');
                    setDialog({ delivery, type });
                  }}
                  onTransition={(action) => runAction(delivery, action, {})}
                />
              ))}
            </div>
          )}
        </>
      )}

      {dialog && (
        <div className="delivery-modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setDialog(null);
        }}>
          <section className="card delivery-modal" role="dialog" aria-modal="true">
            <div className="delivery-modal-heading">
              <div><span className="delivery-eyebrow">{dialog.type === 'fail' ? 'INCIDENT' : 'CONFIRMATION'}</span><h2>{dialog.type === 'fail' ? 'Signaler un échec' : 'Confirmer la livraison'}</h2></div>
              <button type="button" aria-label="Fermer" onClick={() => setDialog(null)}>×</button>
            </div>
            <p>Commande {dialog.delivery.order_number}</p>
            <form className="delivery-form" onSubmit={submitDialog}>
              {dialog.type === 'fail' ? (
                <label><span>Raison de l’échec</span><textarea name="failure_reason" required minLength={1} maxLength={1000} rows={4} placeholder="Client absent, adresse introuvable…" /></label>
              ) : (
                <>
                  <label><span>Montant encaissé en espèces (TND)</span><input name="cod_amount_collected" type="number" min="0" max={dialog.delivery.cod_amount_expected} step="0.001" defaultValue={dialog.delivery.cod_amount_expected || '0.000'} required /></label>
                  <label><span>Photo de preuve (facultative)</span><input name="proof_photo" type="file" accept="image/*" /></label>
                  <small>Le montant encaissé ne peut pas dépasser le montant attendu de {money(dialog.delivery.cod_amount_expected, currency)}.</small>
                </>
              )}
              <div className="delivery-form-actions">
                <button className="btn btn-primary" type="submit" disabled={busyId === dialog.delivery.id}>{busyId === dialog.delivery.id ? 'Enregistrement…' : dialog.type === 'fail' ? 'Signaler l’échec' : 'Confirmer la livraison'}</button>
                <button className="btn btn-secondary" type="button" onClick={() => setDialog(null)}>Annuler</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}

function DeliveryMissionCard({
  delivery,
  currency,
  compact = false,
  busy = false,
  onAction,
  onTransition,
}) {
  const address = addressOf(delivery);
  const destination = [address.line, address.city, address.governorate].filter(Boolean).join(', ');
  return (
    <article className={`card delivery-mission ${compact ? 'delivery-mission-compact' : ''}`}>
      <div className="delivery-mission-top">
        <div><span className="delivery-eyebrow">{delivery.branch_code || 'LIVRAISON'} · {dateTime(delivery.created_at)}</span><h2>Commande {delivery.order_number || '—'}</h2></div>
        <span className={`delivery-status delivery-status-${delivery.status}`}>{STATUS_LABELS[delivery.status] || delivery.status}</span>
      </div>
      <div className="delivery-mission-details">
        <div><span>Destinataire</span><strong>{address.recipient}</strong>{address.phone && <a href={`tel:${address.phone}`}>{address.phone}</a>}</div>
        <div><span>Adresse</span><strong>{destination || 'Adresse non renseignée'}</strong>{address.instructions && <small>Consigne : {address.instructions}</small>}{destination && <a href={destinationUrl(address)} target="_blank" rel="noreferrer">Ouvrir l’itinéraire ↗</a>}</div>
        <div><span>À encaisser (max.)</span><strong>{money(delivery.cod_amount_expected, currency)}</strong><small>Encaissé : {money(delivery.cod_amount_collected, currency)}</small></div>
      </div>
      {!compact && (
        <div className="delivery-mission-actions">
          {delivery.status === 'assigned' && <button className="btn btn-primary" type="button" disabled={busy} onClick={() => onTransition('pick-up')}>Récupérer la commande</button>}
          {delivery.status === 'picked_up' && <button className="btn btn-primary" type="button" disabled={busy} onClick={() => onTransition('start')}>Démarrer la livraison</button>}
          {['assigned', 'picked_up', 'in_transit'].includes(delivery.status) && (
            <>
              <button className="btn btn-secondary" type="button" disabled={busy} onClick={() => onAction('fail')}>Signaler un problème</button>
              {delivery.status === 'in_transit' && <button className="btn btn-primary" type="button" disabled={busy} onClick={() => onAction('deliver')}>Confirmer la remise</button>}
            </>
          )}
        </div>
      )}
    </article>
  );
}

function DeliveryKpi({ label, value, icon }) {
  return <section className="card delivery-kpi"><div><span>{label}</span><span aria-hidden="true">{icon}</span></div><strong>{value}</strong></section>;
}
