import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useTenant } from '../context/TenantContext';
import './CustomerPages.css';

function unwrap(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

function requestError(error, fallback) {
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

function localized(value) {
  if (value && typeof value === 'object') {
    return value.fr || value.en || value.ar || '—';
  }
  return value || '—';
}

function money(value, currency = 'TND') {
  if (value === null || value === undefined || value === '') return '—';
  return new Intl.NumberFormat('fr-TN', {
    style: 'currency',
    currency,
    minimumFractionDigits: 3,
  }).format(Number(value));
}

function shortDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat('fr-FR', {
    dateStyle: 'medium',
    timeStyle: value.includes('T') ? 'short' : undefined,
  }).format(date);
}

function useCustomerBranches() {
  const { currentTenant } = useTenant();
  const storageKey = `customer_branch_${currentTenant?.slug || 'default'}`;
  const [branches, setBranches] = useState([]);
  const [loadingBranches, setLoadingBranches] = useState(true);
  const [branchError, setBranchError] = useState('');
  const [storedBranchId, setStoredBranchId] = useState(
    () => localStorage.getItem(storageKey) || ''
  );

  useEffect(() => {
    let active = true;
    api.get('/ops/branches/', { params: { is_active: true, page_size: 100 } })
      .then((response) => {
        if (!active) return;
        setBranches(unwrap(response.data).filter(
          (branch) => branch.is_active && branch.supports_pickup
        ));
        setBranchError('');
      })
      .catch((error) => {
        if (!active) return;
        setBranchError(requestError(error, 'Impossible de charger les succursales.'));
      })
      .finally(() => {
        if (active) setLoadingBranches(false);
      });
    return () => {
      active = false;
    };
  }, [currentTenant?.slug]);

  const branchId = branches.some((branch) => branch.id === storedBranchId)
    ? storedBranchId
    : branches[0]?.id || '';
  const selectBranch = (id) => {
    localStorage.setItem(storageKey, id);
    setStoredBranchId(id);
  };
  const branch = branches.find((item) => item.id === branchId) || null;

  return { branches, branch, branchId, selectBranch, loadingBranches, branchError };
}

function CustomerBranchSelect({ branches, branchId, onChange }) {
  if (branches.length === 0) return null;
  return (
    <label className="customer-branch-select">
      <span>Retrait à</span>
      {branches.length === 1 ? (
        <strong>{branches[0].code} · {localized(branches[0].name)}</strong>
      ) : (
        <select value={branchId} onChange={(event) => onChange(event.target.value)}>
          {branches.map((branch) => (
            <option key={branch.id} value={branch.id}>
              {branch.code} · {localized(branch.name)}
            </option>
          ))}
        </select>
      )}
    </label>
  );
}

export function CustomerDashboard() {
  const { user } = useAuth();
  const { currentTenant } = useTenant();
  const { branches, branch, branchId, selectBranch, loadingBranches, branchError } =
    useCustomerBranches();
  const [summary, setSummary] = useState({
    products: [],
    orders: [],
    loyalty: [],
    cart: null,
  });
  const [loading, setLoading] = useState(true);
  const [loadedBranch, setLoadedBranch] = useState('');
  const [errors, setErrors] = useState([]);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!branchId) return undefined;
    let active = true;
    const results = Promise.allSettled([
      api.get('/catalog/products/', {
        params: { is_active: true, is_available_online: true, page_size: 100 },
      }),
      api.get('/sales/orders/', { params: { page_size: 100 } }),
      api.get('/marketing/loyalty-accounts/', { params: { page_size: 100 } }),
      api.get('/sales/carts/my-cart/', { params: { branch: branchId } }),
    ]);
    results.then((responses) => {
      if (!active) return;
      const nextSummary = {};
      const nextErrors = [];
      const names = ['produits', 'commandes', 'fidélité'];
      responses.slice(0, 3).forEach((result, index) => {
        const key = ['products', 'orders', 'loyalty'][index];
        if (result.status === 'fulfilled') {
          nextSummary[key] = unwrap(result.value.data);
        } else {
          nextSummary[key] = [];
          nextErrors.push(names[index]);
        }
      });
      const cartResult = responses[3];
      if (cartResult.status === 'fulfilled') {
        nextSummary.cart = cartResult.value.data;
      } else if (cartResult.reason?.response?.status === 404) {
        nextSummary.cart = null;
      } else {
        nextSummary.cart = null;
        nextErrors.push('panier');
      }
      setSummary(nextSummary);
      setErrors(nextErrors);
      setLoadedBranch(branchId);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [branchId, currentTenant?.slug, refreshKey]);

  const isLoading = loading || loadedBranch !== branchId;
  const loyaltyAccount = summary.loyalty[0];
  const branchLabel = branch
    ? `${branch.code} · ${localized(branch.name)}`
    : 'Choisissez une succursale';

  return (
    <div className="customer-dashboard">
      <section className="customer-hero">
        <div>
          <span className="customer-eyebrow">VOTRE ESPACE CLIENT</span>
          <h1>Bonjour{user?.first_name ? `, ${user.first_name}` : ''}</h1>
          <p>Vos douceurs préférées, vos commandes et vos points de fidélité au même endroit.</p>
        </div>
        <div className="customer-hero-art" aria-hidden="true">✿</div>
      </section>

      <div className="customer-toolbar">
        <CustomerBranchSelect branches={branches} branchId={branchId} onChange={selectBranch} />
        <button
          className="btn btn-secondary"
          type="button"
          disabled={isLoading || loadingBranches || !branchId}
          onClick={() => {
            setLoading(true);
            setRefreshKey((value) => value + 1);
          }}
        >
          Actualiser
        </button>
      </div>

      {branchError ? (
        <div className="customer-alert" role="alert">{branchError}</div>
      ) : branches.length === 0 && !loadingBranches ? (
        <div className="customer-alert" role="alert">
          Aucune succursale ouverte au retrait n’est disponible pour le moment.
        </div>
      ) : (
        <>
          {loadedBranch === branchId && errors.length > 0 && (
            <div className="customer-alert" role="alert">
              Certaines informations n’ont pas pu être chargées : {errors.join(', ')}.
            </div>
          )}
          <div className="customer-kpis">
            <CustomerKpi label="Produits disponibles" value={isLoading ? '…' : summary.products.length} icon="✦" />
            <CustomerKpi label="Commandes" value={isLoading ? '…' : summary.orders.length} icon="▣" />
            <CustomerKpi label="Articles au panier" value={isLoading ? '…' : summary.cart?.items?.length || 0} icon="▱" />
            <CustomerKpi label="Points fidélité" value={isLoading ? '…' : loyaltyAccount?.points_balance ?? '—'} icon="♡" />
          </div>

          <div className="customer-feature-grid">
            <section className="card customer-feature customer-store-feature">
              <span className="customer-eyebrow">LA BOUTIQUE</span>
              <h2>Une envie de douceur ?</h2>
              <p>Parcourez le catalogue et ajoutez vos favoris au panier pour un retrait à {branchLabel}.</p>
              <Link className="btn btn-primary" to="/customer/catalog">Découvrir le catalogue</Link>
            </section>
            <section className="card customer-feature">
              <span className="customer-eyebrow">SUIVI</span>
              <h2>Vos commandes</h2>
              <p>Retrouvez l’état de préparation et l’historique de vos commandes.</p>
              <Link to="/customer/orders">Consulter mes commandes →</Link>
            </section>
          </div>

          <section className="card customer-recent">
            <div className="customer-section-heading">
              <div>
                <span className="customer-eyebrow">VOTRE ACTIVITÉ</span>
                <h2>Dernières commandes</h2>
              </div>
              <Link to="/customer/orders">Tout voir →</Link>
            </div>
            {isLoading ? (
              <div className="customer-empty">Chargement des commandes…</div>
            ) : summary.orders.length === 0 ? (
              <div className="customer-empty">Vos commandes apparaîtront ici après votre premier achat.</div>
            ) : (
              <div className="customer-order-list">
                {summary.orders.slice(0, 4).map((order) => (
                  <div className="customer-order-row" key={order.id}>
                    <span className="customer-order-icon">#{String(order.order_number || '').slice(-3)}</span>
                    <span><strong>{order.order_number}</strong><small>{shortDate(order.created_at)}</small></span>
                    <span className={`customer-status status-${order.status}`}>{order.status?.replaceAll('_', ' ')}</span>
                    <strong>{money(order.grand_total, currentTenant?.default_currency)}</strong>
                  </div>
                ))}
              </div>
            )}
          </section>

          <nav className="customer-shortcuts" aria-label="Accès rapide">
            {[
              ['Catalogue', '/customer/catalog', '✦'],
              ['Mon panier', '/customer/cart', '▱'],
              ['Fidélité', '/customer/loyalty', '♡'],
              ['Aide et support', '/customer/support', '◌'],
            ].map(([label, to, icon]) => (
              <Link className="card customer-shortcut" to={to} key={to}>
                <span>{icon}</span><strong>{label}</strong><span aria-hidden="true">→</span>
              </Link>
            ))}
          </nav>
        </>
      )}
    </div>
  );
}

export function CustomerModulePage() {
  const { module } = useParams();
  if (module === 'catalog') return <CustomerCatalogPage />;
  if (module === 'cart') return <CustomerCartPage />;
  if (module === 'orders') return <CustomerOrdersPage />;
  if (module === 'loyalty') return <CustomerLoyaltyPage />;
  if (module === 'reviews') return <CustomerReviewsPage />;
  if (module === 'support') return <CustomerSupportPage />;
  return (
    <div className="customer-page">
      <div className="customer-alert" role="alert">Cette interface n’existe pas.</div>
      <Link className="btn btn-secondary" to="/dashboard">Retour à l’accueil</Link>
    </div>
  );
}

function CustomerCatalogPage() {
  const { currentTenant } = useTenant();
  const { branches, branch, branchId, selectBranch, loadingBranches, branchError } =
    useCustomerBranches();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedVariant, setSelectedVariant] = useState('');
  const [customMessage, setCustomMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    api.get('/catalog/products/', {
      params: { is_active: true, is_available_online: true, page_size: 100 },
    })
      .then((response) => {
        if (active) setProducts(unwrap(response.data));
      })
      .catch((requestError) => {
        if (active) setError(requestErrorText(requestError, 'Impossible de charger le catalogue.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [currentTenant?.slug]);

  const filteredProducts = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('fr');
    if (!term) return products;
    return products.filter((product) =>
      `${localized(product.name)} ${product.sku || ''} ${product.slug || ''}`
        .toLocaleLowerCase('fr')
        .includes(term)
    );
  }, [products, search]);

  const openProduct = async (product) => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const response = await api.get(`/catalog/products/${product.id}/`);
      setSelectedProduct(response.data);
      const variants = response.data.variants || [];
      setSelectedVariant(
        variants.find((variant) => variant.is_default)?.id || variants[0]?.id || ''
      );
      setCustomMessage('');
    } catch (requestError) {
      setError(requestErrorText(requestError, 'Impossible de charger cette fiche produit.'));
    } finally {
      setBusy(false);
    }
  };

  const addToCart = async (event) => {
    event.preventDefault();
    if (!selectedProduct || !branchId) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const availability = (selectedProduct.branch_availabilities || []).find(
        (item) => item.branch === branchId
      );
      if (availability && !availability.is_available) {
        throw new Error('Ce produit n’est pas disponible dans la succursale choisie.');
      }
      let cart;
      try {
        const response = await api.get('/sales/carts/my-cart/', {
          params: { branch: branchId },
        });
        cart = response.data;
      } catch (cartError) {
        if (cartError.response?.status !== 404) throw cartError;
        const response = await api.post('/sales/carts/my-cart/', { branch: branchId });
        cart = response.data;
      }
      await api.post('/sales/cart-items/', {
        cart: cart.id,
        product: selectedProduct.id,
        variant: selectedVariant || null,
        quantity: 1,
        custom_message: customMessage.trim(),
      });
      setSelectedProduct(null);
      setNotice('Produit ajouté au panier.');
    } catch (requestError) {
      setError(requestErrorText(requestError, 'Impossible d’ajouter ce produit au panier.'));
    } finally {
      setBusy(false);
    }
  };

  const variants = selectedProduct?.variants || [];
  const activeVariant = variants.find((variant) => variant.id === selectedVariant);
  const productPrice = activeVariant?.price ?? selectedProduct?.base_price;

  return (
    <div className="customer-page">
      <CustomerPageHeader
        eyebrow="LA BOUTIQUE"
        title="Catalogue"
        description="Choisissez vos produits et préparez votre retrait en succursale."
        branches={branches}
        branchId={branchId}
        onBranchChange={selectBranch}
        loadingBranches={loadingBranches}
      />
      <div className="customer-list-toolbar">
        <label className="customer-search">
          <span aria-hidden="true">⌕</span>
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Rechercher un produit" />
        </label>
        <Link className="btn btn-secondary" to="/customer/cart">Mon panier →</Link>
      </div>
      {(branchError || error) && <div className="customer-alert" role="alert">{branchError || error}</div>}
      {notice && <div className="customer-success" role="status">{notice}</div>}
      {loading || loadingBranches ? (
        <div className="customer-empty">Chargement du catalogue…</div>
      ) : filteredProducts.length === 0 ? (
        <div className="card customer-empty">Aucun produit disponible dans le catalogue pour le moment.</div>
      ) : (
        <div className="customer-product-grid">
          {filteredProducts.map((product) => (
            <article className="card customer-product-card" key={product.id}>
              <div className="customer-product-art" aria-hidden="true">✿</div>
              <div className="customer-product-info">
                {product.is_featured && <span className="customer-featured">Populaire</span>}
                <h2>{localized(product.name)}</h2>
                <p>{product.sku || product.product_type?.replaceAll('_', ' ')}</p>
                <div>
                  <strong>{money(product.base_price, currentTenant?.default_currency)}</strong>
                  <button className="btn btn-primary" type="button" disabled={!branchId || busy} onClick={() => openProduct(product)}>
                    Choisir
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
      {!loadingBranches && branches.length === 0 && (
        <div className="customer-alert" role="alert">Aucune succursale ouverte au retrait n’est disponible.</div>
      )}

      {selectedProduct && (
        <CustomerModal title={localized(selectedProduct.name)} onClose={() => setSelectedProduct(null)}>
          <form className="customer-form" onSubmit={addToCart}>
            <p className="customer-product-description">
              {localized(selectedProduct.short_description) || localized(selectedProduct.description)}
            </p>
            {variants.length > 0 && (
              <label className="customer-form-field">
                <span>Format</span>
                <select value={selectedVariant} onChange={(event) => setSelectedVariant(event.target.value)}>
                  {variants.filter((variant) => variant.is_active).map((variant) => (
                    <option value={variant.id} key={variant.id}>
                      {localized(variant.name)} · {money(variant.price, currentTenant?.default_currency)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className="customer-product-modal-price">
              <span>Prix</span><strong>{money(productPrice, currentTenant?.default_currency)}</strong>
            </div>
            {selectedProduct.is_customizable && (
              <label className="customer-form-field">
                <span>Votre demande de personnalisation</span>
                <textarea
                  rows={3}
                  value={customMessage}
                  onChange={(event) => setCustomMessage(event.target.value)}
                  maxLength={1000}
                />
              </label>
            )}
            {error && <div className="customer-alert" role="alert">{error}</div>}
            <div className="customer-form-actions">
              <button className="btn btn-primary" type="submit" disabled={busy || !branchId}>
                {busy ? 'Ajout…' : 'Ajouter au panier'}
              </button>
              <button className="btn btn-secondary" type="button" onClick={() => setSelectedProduct(null)}>Continuer mes achats</button>
            </div>
            {branch && <small className="customer-muted">Retrait : {branch.code} · {localized(branch.name)}</small>}
          </form>
        </CustomerModal>
      )}
    </div>
  );
}

function CustomerCartPage() {
  const navigate = useNavigate();
  const { currentTenant } = useTenant();
  const { branches, branch, branchId, selectBranch, loadingBranches, branchError } =
    useCustomerBranches();
  const [cart, setCart] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [customerNotes, setCustomerNotes] = useState('');
  const [scheduledFor, setScheduledFor] = useState('');

  useEffect(() => {
    if (!branchId) return undefined;
    let active = true;
    api.get('/sales/carts/my-cart/', { params: { branch: branchId } })
      .then((response) => {
        if (!active) return;
        setCart(response.data);
        setError('');
      })
      .catch((requestError) => {
        if (!active) return;
        if (requestError.response?.status === 404) {
          setCart(null);
          setError('');
        } else {
          setError(requestErrorText(requestError, 'Impossible de charger votre panier.'));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [branchId, currentTenant?.slug]);

  const reloadCart = async () => {
    if (!branchId) return;
    setLoading(true);
    try {
      const response = await api.get('/sales/carts/my-cart/', { params: { branch: branchId } });
      setCart(response.data);
      setError('');
    } catch (requestError) {
      if (requestError.response?.status === 404) {
        setCart(null);
        setError('');
      } else {
        setError(requestErrorText(requestError, 'Impossible d’actualiser votre panier.'));
      }
    } finally {
      setLoading(false);
    }
  };

  const updateQuantity = async (item, quantity) => {
    setBusyId(item.id);
    setError('');
    try {
      if (quantity < 1) {
        await api.delete(`/sales/cart-items/${item.id}/`);
      } else {
        await api.patch(`/sales/cart-items/${item.id}/`, { quantity });
      }
      await reloadCart();
    } catch (requestError) {
      setError(requestErrorText(requestError, 'Impossible de modifier cet article.'));
    } finally {
      setBusyId('');
    }
  };

  const checkout = async (event) => {
    event.preventDefault();
    if (!cart) return;
    setBusyId('checkout');
    setError('');
    try {
      const keyName = `customer_checkout_${cart.id}`;
      let idempotencyKey = sessionStorage.getItem(keyName);
      if (!idempotencyKey) {
        idempotencyKey = crypto.randomUUID();
        sessionStorage.setItem(keyName, idempotencyKey);
      }
      const payload = {
        cart_id: cart.id,
        source: 'web',
        order_type: 'pickup',
        customer_notes: customerNotes,
        idempotency_key: idempotencyKey,
      };
      if (scheduledFor) payload.scheduled_for = new Date(scheduledFor).toISOString();
      const response = await api.post('/sales/orders/from-cart/', payload);
      sessionStorage.removeItem(keyName);
      navigate('/customer/orders', { state: { createdOrder: response.data } });
    } catch (requestError) {
      setError(requestErrorText(requestError, 'Impossible de transmettre votre commande.'));
    } finally {
      setBusyId('');
    }
  };

  const items = cart?.items || [];
  const subtotal = items.reduce(
    (sum, item) => sum + Number(item.unit_price_snapshot || 0) * Number(item.quantity || 0),
    0
  );

  return (
    <div className="customer-page">
      <CustomerPageHeader
        eyebrow="VOTRE SÉLECTION"
        title="Mon panier"
        description="Vérifiez vos produits avant de confirmer votre commande à retirer."
        branches={branches}
        branchId={branchId}
        onBranchChange={selectBranch}
        loadingBranches={loadingBranches}
      />
      {(branchError || error) && <div className="customer-alert" role="alert">{branchError || error}</div>}
      {loading || loadingBranches ? (
        <div className="customer-empty">Chargement de votre panier…</div>
      ) : items.length === 0 ? (
        <div className="card customer-empty customer-empty-cart">
          <span aria-hidden="true">▱</span>
          <h2>Votre panier est encore vide</h2>
          <p>Découvrez les produits disponibles et composez votre sélection.</p>
          <Link className="btn btn-primary" to="/customer/catalog">Voir le catalogue</Link>
        </div>
      ) : (
        <div className="customer-cart-layout">
          <section className="card customer-cart-items">
            {items.map((item) => (
              <article className="customer-cart-item" key={item.id}>
                <span className="customer-cart-art" aria-hidden="true">✿</span>
                <div className="customer-cart-item-info">
                  <strong>{localized(item.product_name) || item.product_slug}</strong>
                  <small>{item.variant_sku || item.product_slug}</small>
                  <span>{money(item.unit_price_snapshot, currentTenant?.default_currency)} / unité</span>
                </div>
                <div className="customer-quantity-control">
                  <button type="button" aria-label="Diminuer la quantité" disabled={Boolean(busyId)} onClick={() => updateQuantity(item, Number(item.quantity) - 1)}>−</button>
                  <span>{item.quantity}</span>
                  <button type="button" aria-label="Augmenter la quantité" disabled={Boolean(busyId)} onClick={() => updateQuantity(item, Number(item.quantity) + 1)}>+</button>
                </div>
                <strong className="customer-line-total">{money(Number(item.unit_price_snapshot) * Number(item.quantity), currentTenant?.default_currency)}</strong>
                <button className="customer-remove-item" type="button" disabled={Boolean(busyId)} onClick={() => updateQuantity(item, 0)}>Retirer</button>
              </article>
            ))}
            <Link className="customer-continue-link" to="/customer/catalog">← Continuer mes achats</Link>
          </section>
          <aside className="card customer-summary">
            <span className="customer-eyebrow">RÉCAPITULATIF</span>
            <h2>Votre commande</h2>
            <div className="customer-summary-row"><span>{items.length} article(s)</span><strong>{money(subtotal, currentTenant?.default_currency)}</strong></div>
            <div className="customer-summary-row"><span>Retrait</span><strong>{branch ? `${branch.code} · ${localized(branch.name)}` : '—'}</strong></div>
            <p>Le montant définitif sera calculé lors de la confirmation. Le paiement s’effectuera au retrait.</p>
            <button className="btn btn-primary" type="button" onClick={() => setCheckoutOpen(true)} disabled={!branchId || Boolean(busyId)}>
              Confirmer la commande
            </button>
          </aside>
        </div>
      )}

      {checkoutOpen && (
        <CustomerModal title="Confirmer ma commande" onClose={() => setCheckoutOpen(false)}>
          <form className="customer-form" onSubmit={checkout}>
            <p className="customer-muted">
              Votre commande sera préparée pour un retrait à {branch?.code} · {localized(branch?.name)}.
            </p>
            <label className="customer-form-field">
              <span>Heure de retrait souhaitée (facultatif)</span>
              <input type="datetime-local" value={scheduledFor} onChange={(event) => setScheduledFor(event.target.value)} />
            </label>
            <label className="customer-form-field">
              <span>Note pour la pâtisserie</span>
              <textarea rows={3} maxLength={2000} value={customerNotes} onChange={(event) => setCustomerNotes(event.target.value)} />
            </label>
            {error && <div className="customer-alert" role="alert">{error}</div>}
            <div className="customer-form-actions">
              <button className="btn btn-primary" type="submit" disabled={Boolean(busyId)}>
                {busyId ? 'Envoi…' : 'Envoyer ma commande'}
              </button>
              <button className="btn btn-secondary" type="button" onClick={() => setCheckoutOpen(false)} disabled={Boolean(busyId)}>Retour au panier</button>
            </div>
          </form>
        </CustomerModal>
      )}
    </div>
  );
}

function CustomerOrdersPage() {
  const { currentTenant } = useTenant();
  const { branch, branches, branchId, selectBranch, loadingBranches, branchError } =
    useCustomerBranches();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [busyId, setBusyId] = useState('');

  useEffect(() => {
    let active = true;
    api.get('/sales/orders/', { params: { page_size: 100 } })
      .then((response) => {
        if (active) setOrders(unwrap(response.data));
      })
      .catch((requestError) => {
        if (active) setError(requestErrorText(requestError, 'Impossible de charger vos commandes.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [currentTenant?.slug, refreshKey]);

  const cancelOrder = async (order) => {
    if (!window.confirm(`Annuler la commande ${order.order_number} ?`)) return;
    setBusyId(order.id);
    setError('');
    try {
      await api.post(`/sales/orders/${order.id}/cancel/`, {
        reason: 'Annulation demandée par le client',
      });
      setSelected(null);
      setRefreshKey((value) => value + 1);
    } catch (requestError) {
      setError(requestErrorText(requestError, 'Impossible d’annuler cette commande.'));
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="customer-page">
      <CustomerPageHeader
        eyebrow="SUIVI"
        title="Mes commandes"
        description="Consultez le statut, les détails et le suivi de vos commandes."
        branches={branches}
        branchId={branchId}
        onBranchChange={selectBranch}
        loadingBranches={loadingBranches}
      />
      {branchError && <div className="customer-alert" role="alert">{branchError}</div>}
      {error && <div className="customer-alert" role="alert">{error}</div>}
      {loading ? (
        <div className="customer-empty">Chargement de vos commandes…</div>
      ) : orders.length === 0 ? (
        <div className="card customer-empty customer-empty-cart">
          <h2>Aucune commande pour le moment</h2>
          <p>Vos commandes passées apparaîtront dans cet espace.</p>
          <Link className="btn btn-primary" to="/customer/catalog">Découvrir la boutique</Link>
        </div>
      ) : (
        <div className="customer-order-cards">
          {orders.map((order) => (
            <article className="card customer-order-card" key={order.id}>
              <div className="customer-order-card-heading">
                <div><span className="customer-eyebrow">{order.order_number}</span><small>{shortDate(order.created_at)}</small></div>
                <span className={`customer-status status-${order.status}`}>{order.status?.replaceAll('_', ' ')}</span>
              </div>
              <div className="customer-order-card-body">
                <span>Retrait · {order.branch_code || branch?.code || 'Succursale'}</span>
                <strong>{money(order.grand_total, currentTenant?.default_currency)}</strong>
              </div>
              <div className="customer-order-card-actions">
                <button className="customer-link-button" type="button" onClick={() => setSelected(order)}>Détails</button>
                {['pending', 'confirmed'].includes(order.status) && (
                  <button className="customer-link-button customer-cancel-link" type="button" disabled={busyId === order.id} onClick={() => cancelOrder(order)}>
                    {busyId === order.id ? 'Annulation…' : 'Annuler'}
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
      {selected && (
        <CustomerModal title={`Commande ${selected.order_number}`} onClose={() => setSelected(null)}>
          <dl className="customer-detail-list">
            {Object.entries(selected).map(([key, value]) => (
              <div key={key}><dt>{key.replaceAll('_', ' ')}</dt><dd>{typeof value === 'object' && value !== null ? JSON.stringify(value) : String(value ?? '—')}</dd></div>
            ))}
          </dl>
        </CustomerModal>
      )}
    </div>
  );
}

function CustomerLoyaltyPage() {
  const { currentTenant } = useTenant();
  const [account, setAccount] = useState(null);
  const [program, setProgram] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState([]);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      api.get('/marketing/loyalty-accounts/', { params: { page_size: 100 } }),
      api.get('/marketing/loyalty-programs/', { params: { is_active: true } }),
      api.get('/marketing/loyalty-transactions/', { params: { page_size: 100 } }),
    ]).then((results) => {
      if (!active) return;
      const [accountResult, programResult, transactionResult] = results;
      const nextErrors = [];
      if (accountResult.status === 'fulfilled') setAccount(unwrap(accountResult.value.data)[0] || null);
      else nextErrors.push('compte fidélité');
      if (programResult.status === 'fulfilled') setProgram(unwrap(programResult.value.data)[0] || null);
      else nextErrors.push('programme');
      if (transactionResult.status === 'fulfilled') setTransactions(unwrap(transactionResult.value.data));
      else nextErrors.push('historique');
      setErrors(nextErrors);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [currentTenant?.slug]);

  return (
    <div className="customer-page">
      <CustomerPageHeader eyebrow="AVANTAGES" title="Ma fidélité" description="Suivez vos points et l’historique de vos récompenses." />
      {errors.length > 0 && <div className="customer-alert" role="alert">Certaines données ne sont pas disponibles : {errors.join(', ')}.</div>}
      <section className="customer-loyalty-hero">
        <div>
          <span className="customer-eyebrow">VOTRE SOLDE</span>
          <strong>{loading ? '…' : account?.points_balance ?? '0'}</strong>
          <span>points disponibles</span>
        </div>
        <div className="customer-loyalty-tier">
          <small>Niveau</small>
          <strong>{loading ? '…' : account?.tier || 'Membre'}</strong>
          <span>{account?.lifetime_points || 0} points cumulés</span>
        </div>
      </section>
      {program && (
        <section className="card customer-feature customer-loyalty-program">
          <span className="customer-eyebrow">LE PROGRAMME</span>
          <h2>{localized(program.name)}</h2>
          <p>Gagnez {program.points_per_tnd} point(s) par TND dépensé. Utilisation à partir de {program.min_redeem_points} points.</p>
          <small>Valeur indicative : {money(program.tnd_per_point, currentTenant?.default_currency)} par point.</small>
        </section>
      )}
      <section className="card customer-recent">
        <div className="customer-section-heading"><div><span className="customer-eyebrow">VOTRE COMPTE</span><h2>Historique des points</h2></div></div>
        {loading ? <div className="customer-empty">Chargement de l’historique…</div> : transactions.length === 0 ? (
          <div className="customer-empty">Aucun mouvement de points pour le moment.</div>
        ) : (
          <div className="customer-transaction-list">
            {transactions.map((transaction) => (
              <div className="customer-transaction-row" key={transaction.id}>
                <span className={`customer-points ${Number(transaction.points_delta) < 0 ? 'negative' : ''}`}>
                  {Number(transaction.points_delta) > 0 ? '+' : ''}{transaction.points_delta}
                </span>
                <span><strong>{transaction.transaction_type?.replaceAll('_', ' ')}</strong><small>{transaction.description || transaction.order_number || shortDate(transaction.created_at)}</small></span>
                <strong>{transaction.balance_after} pts</strong>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function CustomerReviewsPage() {
  const { currentTenant } = useTenant();
  const [reviews, setReviews] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState({ product: '', rating: 5, comment: '' });
  const [busy, setBusy] = useState(false);

  const load = () => {
    Promise.all([
      api.get('/support/reviews/', { params: { page_size: 100 } }),
      api.get('/catalog/products/', { params: { is_active: true, is_available_online: true, page_size: 100 } }),
    ])
      .then(([reviewResponse, productResponse]) => {
        setReviews(unwrap(reviewResponse.data));
        setProducts(unwrap(productResponse.data));
        setError('');
      })
      .catch((requestError) => setError(requestErrorText(requestError, 'Impossible de charger vos avis.')))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [currentTenant?.slug]);

  const submitReview = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.post('/support/reviews/', {
        product: form.product,
        rating: Number(form.rating),
        comment: form.comment,
      });
      setFormOpen(false);
      setForm({ product: '', rating: 5, comment: '' });
      load();
    } catch (requestError) {
      setError(requestErrorText(requestError, 'Impossible de transmettre votre avis.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="customer-page">
      <CustomerPageHeader eyebrow="VOTRE OPINION" title="Mes avis" description="Partagez votre expérience avec nos produits." />
      <div className="customer-action-toolbar">
        <span>Vos avis sont soumis à validation avant publication.</span>
        <button className="btn btn-primary" type="button" onClick={() => setFormOpen(true)}>+ Écrire un avis</button>
      </div>
      {error && <div className="customer-alert" role="alert">{error}</div>}
      {loading ? <div className="customer-empty">Chargement de vos avis…</div> : reviews.length === 0 ? (
        <div className="card customer-empty">Vous n’avez pas encore publié d’avis.</div>
      ) : (
        <div className="customer-review-grid">
          {reviews.map((review) => (
            <article className="card customer-review-card" key={review.id}>
              <span className="customer-review-stars">{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}</span>
              <h2>{localized(review.product_name || review.product_slug) || 'Votre avis'}</h2>
              <p>{review.comment || 'Aucun commentaire ajouté.'}</p>
              <small>{shortDate(review.created_at)} · {review.is_approved ? 'Publié' : 'En attente de validation'}</small>
            </article>
          ))}
        </div>
      )}
      {formOpen && (
        <CustomerModal title="Écrire un avis" onClose={() => setFormOpen(false)}>
          <form className="customer-form" onSubmit={submitReview}>
            <label className="customer-form-field">
              <span>Produit</span>
              <select required value={form.product} onChange={(event) => setForm((value) => ({ ...value, product: event.target.value }))}>
                <option value="">Choisir un produit…</option>
                {products.map((product) => <option key={product.id} value={product.id}>{localized(product.name)}</option>)}
              </select>
            </label>
            <label className="customer-form-field">
              <span>Votre note</span>
              <select value={form.rating} onChange={(event) => setForm((value) => ({ ...value, rating: event.target.value }))}>
                {[5, 4, 3, 2, 1].map((rating) => <option key={rating} value={rating}>{rating} étoile{rating > 1 ? 's' : ''}</option>)}
              </select>
            </label>
            <label className="customer-form-field">
              <span>Votre commentaire</span>
              <textarea rows={4} maxLength={5000} value={form.comment} onChange={(event) => setForm((value) => ({ ...value, comment: event.target.value }))} />
            </label>
            {error && <div className="customer-alert" role="alert">{error}</div>}
            <div className="customer-form-actions">
              <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Envoi…' : 'Envoyer mon avis'}</button>
              <button className="btn btn-secondary" type="button" onClick={() => setFormOpen(false)}>Annuler</button>
            </div>
          </form>
        </CustomerModal>
      )}
    </div>
  );
}

function CustomerSupportPage() {
  const { currentTenant } = useTenant();
  const [tickets, setTickets] = useState([]);
  const [messages, setMessages] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ticketFormOpen, setTicketFormOpen] = useState(false);
  const [ticketForm, setTicketForm] = useState({ subject: '', category: 'technical', priority: 'medium' });
  const [messageText, setMessageText] = useState('');

  const loadTickets = () => {
    api.get('/support/tickets/', { params: { page_size: 100 } })
      .then((response) => setTickets(unwrap(response.data)))
      .catch((requestError) => setError(requestErrorText(requestError, 'Impossible de charger vos demandes.')))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadTickets();
  }, [currentTenant?.slug]);

  const openTicket = async (ticket) => {
    setSelected(ticket);
    setError('');
    try {
      const response = await api.get('/support/ticket-messages/', {
        params: { ticket: ticket.id, page_size: 100 },
      });
      setMessages(unwrap(response.data));
    } catch (requestError) {
      setMessages([]);
      setError(requestErrorText(requestError, 'Impossible de charger les messages.'));
    }
  };

  const createTicket = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const response = await api.post('/support/tickets/', ticketForm);
      setTicketFormOpen(false);
      setTicketForm({ subject: '', category: 'technical', priority: 'medium' });
      await loadTickets();
      setSelected(response.data);
      setMessages([]);
    } catch (requestError) {
      setError(requestErrorText(requestError, 'Impossible de créer votre demande.'));
    } finally {
      setBusy(false);
    }
  };

  const sendMessage = async (event) => {
    event.preventDefault();
    if (!selected || !messageText.trim()) return;
    setBusy(true);
    setError('');
    try {
      await api.post('/support/ticket-messages/', {
        ticket: selected.id,
        body: messageText.trim(),
      });
      setMessageText('');
      await openTicket(selected);
      loadTickets();
    } catch (requestError) {
      setError(requestErrorText(requestError, 'Impossible d’envoyer votre message.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="customer-page">
      <CustomerPageHeader eyebrow="À VOTRE ÉCOUTE" title="Aide et support" description="Notre équipe est là pour vous aider concernant vos commandes." />
      <div className="customer-action-toolbar">
        <span>Vous pouvez retrouver ici vos demandes et les réponses de notre équipe.</span>
        <button className="btn btn-primary" type="button" onClick={() => setTicketFormOpen(true)}>+ Nouvelle demande</button>
      </div>
      {error && !selected && <div className="customer-alert" role="alert">{error}</div>}
      {loading ? <div className="customer-empty">Chargement de vos demandes…</div> : tickets.length === 0 ? (
        <div className="card customer-empty">Aucune demande de support pour le moment.</div>
      ) : (
        <div className="customer-ticket-list">
          {tickets.map((ticket) => (
            <button className="card customer-ticket-row" type="button" key={ticket.id} onClick={() => openTicket(ticket)}>
              <span><strong>{ticket.ticket_number}</strong><small>{ticket.subject}</small></span>
              <span className={`customer-status status-${ticket.status}`}>{ticket.status?.replaceAll('_', ' ')}</span>
              <small>{shortDate(ticket.last_message_at || ticket.created_at)}</small>
            </button>
          ))}
        </div>
      )}

      {ticketFormOpen && (
        <CustomerModal title="Nouvelle demande" onClose={() => setTicketFormOpen(false)}>
          <form className="customer-form" onSubmit={createTicket}>
            <label className="customer-form-field"><span>Sujet</span><input required maxLength={200} value={ticketForm.subject} onChange={(event) => setTicketForm((value) => ({ ...value, subject: event.target.value }))} /></label>
            <label className="customer-form-field">
              <span>Catégorie</span>
              <select value={ticketForm.category} onChange={(event) => setTicketForm((value) => ({ ...value, category: event.target.value }))}>
                <option value="technical">Technique</option><option value="billing">Facturation</option><option value="onboarding">Accompagnement</option><option value="feature">Suggestion</option>
              </select>
            </label>
            <label className="customer-form-field">
              <span>Priorité</span>
              <select value={ticketForm.priority} onChange={(event) => setTicketForm((value) => ({ ...value, priority: event.target.value }))}>
                <option value="low">Basse</option><option value="medium">Normale</option><option value="high">Haute</option>
              </select>
            </label>
            {error && <div className="customer-alert" role="alert">{error}</div>}
            <div className="customer-form-actions"><button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Création…' : 'Créer la demande'}</button></div>
          </form>
        </CustomerModal>
      )}

      {selected && (
        <CustomerModal title={`${selected.ticket_number} · ${selected.subject}`} onClose={() => setSelected(null)}>
          {error && <div className="customer-alert" role="alert">{error}</div>}
          <div className="customer-message-list">
            {messages.length === 0 ? <div className="customer-empty">Aucun message. Vous pouvez préciser votre demande ci-dessous.</div> : messages.map((message) => (
              <article className={`customer-message ${message.sender === selected.created_by ? 'customer-message-own' : ''}`} key={message.id}>
                <p>{message.body}</p><small>{shortDate(message.created_at)}</small>
              </article>
            ))}
          </div>
          {selected.is_open && (
            <form className="customer-form customer-message-form" onSubmit={sendMessage}>
              <label className="customer-form-field"><span>Votre message</span><textarea required rows={3} maxLength={5000} value={messageText} onChange={(event) => setMessageText(event.target.value)} /></label>
              <button className="btn btn-primary" type="submit" disabled={busy || !messageText.trim()}>{busy ? 'Envoi…' : 'Envoyer'}</button>
            </form>
          )}
        </CustomerModal>
      )}
    </div>
  );
}

function CustomerPageHeader({
  eyebrow,
  title,
  description,
  branches,
  branchId,
  onBranchChange,
}) {
  return (
    <header className="customer-page-header">
      <div><span className="customer-eyebrow">{eyebrow}</span><h1>{title}</h1><p>{description}</p></div>
      {branches && (
        <CustomerBranchSelect branches={branches} branchId={branchId} onChange={onBranchChange} />
      )}
    </header>
  );
}

function CustomerModal({ title, onClose, children }) {
  return (
    <div className="customer-modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="card customer-modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="customer-modal-heading"><h2>{title}</h2><button type="button" onClick={onClose} aria-label="Fermer">×</button></div>
        {children}
      </section>
    </div>
  );
}

function CustomerKpi({ label, value, icon }) {
  return (
    <section className="card customer-kpi">
      <div><span>{label}</span><span aria-hidden="true">{icon}</span></div>
      <strong>{value}</strong>
    </section>
  );
}

function requestErrorText(error, fallback) {
  if (error instanceof Error && !error.response) return error.message;
  return requestError(error, fallback);
}
