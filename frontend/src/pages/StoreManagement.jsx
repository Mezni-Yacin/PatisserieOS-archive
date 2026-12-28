import { useEffect, useState } from 'react';
import { useTenant } from '../context/TenantContext';
import {
  listStores,
  createStore,
  updateStore,
  publishStore,
  unpublishStore,
} from '../api/stores';
import './StoreManagement.css';

const LANGUAGES = [
  { code: 'fr', label: 'Français' },
  { code: 'ar', label: 'العربية' },
  { code: 'en', label: 'English' },
];

export default function StoreManagement() {
  const { currentTenant } = useTenant();
  const [store, setStore] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadedTenant, setLoadedTenant] = useState(undefined);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const loadStore = () => {
    setLoading(true);
    setError('');
    return listStores({ page_size: 1 })
      .then((res) => {
        const list = res.results || res;
        setStore(list.length > 0 ? list[0] : null);
      })
      .catch((err) =>
        setError(err.response?.data?.detail || 'Erreur de chargement.')
      )
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    let active = true;
    const tenantSlug = currentTenant?.slug;

    listStores({ page_size: 1 })
      .then((res) => {
        if (!active) return;
        const list = res.results || res;
        setStore(list.length > 0 ? list[0] : null);
        setError('');
      })
      .catch((err) => {
        if (active) {
          setError(err.response?.data?.detail || 'Erreur de chargement.');
        }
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
  }, [currentTenant?.slug]);

  const handleTogglePublish = async () => {
    if (!store || publishing) return;
    const action = store.is_published ? unpublishStore : publishStore;
    setPublishing(true);
    try {
      await action(store.id);
      await loadStore();
    } catch (err) {
      setError(err.response?.data?.error || 'Action impossible.');
    } finally {
      setPublishing(false);
    }
  };

  if (loading || loadedTenant !== currentTenant?.slug) {
    return (
      <div className="store-page-state" role="status">
        <span className="store-spinner" aria-hidden="true" />
        Chargement des paramètres de la boutique…
      </div>
    );
  }

  if (error && !store) {
    return (
      <div className="store-page">
        <PageHeading />
        <div className="store-alert" role="alert">{error}</div>
        <button className="btn btn-secondary" onClick={loadStore}>
          Réessayer
        </button>
      </div>
    );
  }

  if (!store) {
    return (
      <div className="store-page">
        <PageHeading />
        <section className="store-empty-card">
          <div className="store-empty-icon" aria-hidden="true">✦</div>
          <h2>Votre boutique commence ici</h2>
          <p>
            Présentez votre pâtisserie, partagez vos coordonnées et choisissez
            les services que vous souhaitez proposer à vos clients.
          </p>
          <button
            className="btn btn-primary"
            onClick={() => setEditing(true)}
          >
            Créer ma boutique
          </button>
        </section>
        {editing && (
          <StoreForm
            initial={null}
            onSaved={() => {
              setEditing(false);
              loadStore();
            }}
            onCancel={() => setEditing(false)}
          />
        )}
      </div>
    );
  }

  const storeName =
    store.name?.fr || store.name?.en || store.name?.ar || 'Boutique sans nom';
  const tagline = store.tagline?.fr || store.tagline?.en || store.tagline?.ar;

  return (
    <div className="store-page">
      <PageHeading />
      {error && <div className="store-alert" role="alert">{error}</div>}

      <section className="store-hero">
        <div className="store-brand-mark" aria-hidden="true">
          {storeName.trim().charAt(0).toLocaleUpperCase() || 'P'}
        </div>
        <div className="store-hero-copy">
          <div className="store-eyebrow">IDENTITÉ DE LA BOUTIQUE</div>
          <h2>{storeName}</h2>
          <p>{tagline || 'Ajoutez un slogan pour présenter votre maison.'}</p>
        </div>
        <div className="store-hero-actions">
          <span
            className={`store-status ${store.is_published ? 'is-published' : 'is-draft'}`}
          >
            <span className="store-status-dot" aria-hidden="true" />
            {store.is_published ? 'En ligne' : 'Brouillon'}
          </span>
          <button
            className={`btn ${store.is_published ? 'btn-secondary' : 'btn-primary'}`}
            onClick={handleTogglePublish}
            disabled={publishing}
          >
            {publishing
              ? 'Mise à jour…'
              : store.is_published
                ? 'Dépublier'
                : 'Publier la boutique'}
          </button>
          <button
            className="btn btn-secondary"
            onClick={() => setEditing((value) => !value)}
          >
            {editing ? 'Fermer le formulaire' : 'Modifier'}
          </button>
        </div>
      </section>

      <div className="store-section-heading">
        <div>
          <h2>Informations de la boutique</h2>
          <p>Les informations visibles par vos clients.</p>
        </div>
      </div>

      <div className="store-overview-grid">
        <section className="store-panel">
          <div className="store-panel-heading">
            <span className="store-panel-icon" aria-hidden="true">@</span>
            <div>
              <h3>Contact et réseaux</h3>
              <p>Comment vos clients peuvent vous joindre.</p>
            </div>
          </div>
          <div className="store-contact-list">
            <InfoRow label="Email" value={store.contact_email} />
            <InfoRow label="Téléphone" value={store.contact_phone} />
            <InfoRow label="WhatsApp" value={store.whatsapp_number} />
            <InfoRow label="Facebook" value={store.facebook_url} />
            <InfoRow label="Instagram" value={store.instagram_url} />
          </div>
        </section>

        <section className="store-panel">
          <div className="store-panel-heading">
            <span className="store-panel-icon" aria-hidden="true">✓</span>
            <div>
              <h3>Services proposés</h3>
              <p>Les options disponibles pour votre clientèle.</p>
            </div>
          </div>
          <div className="store-service-list">
            <ServiceRow
              label="Commandes en ligne"
              enabled={store.accepts_online_orders}
              detail="Les clients peuvent commander sur votre boutique."
            />
            <ServiceRow
              label="Gâteaux personnalisés"
              enabled={store.accepts_custom_cakes}
              detail={
                store.accepts_custom_cakes
                  ? `À commander au moins ${store.min_custom_cake_lead_hours} h à l’avance.`
                  : 'Cette option est actuellement désactivée.'
              }
            />
          </div>
        </section>
      </div>

      <section className="store-panel store-brand-panel">
        <div className="store-panel-heading">
          <span className="store-panel-icon" aria-hidden="true">Aa</span>
          <div>
            <h3>Identité visuelle</h3>
            <p>Les couleurs utilisées pour représenter votre boutique.</p>
          </div>
        </div>
        <div className="store-color-list">
          <ColorSwatch label="Couleur principale" color={store.primary_color} />
          <ColorSwatch label="Couleur secondaire" color={store.secondary_color} />
        </div>
      </section>

      {editing && (
        <StoreForm
          initial={store}
          onSaved={() => {
            setEditing(false);
            loadStore();
          }}
          onCancel={() => setEditing(false)}
        />
      )}
    </div>
  );
}

function PageHeading() {
  return (
    <div className="page-header store-page-header">
      <div>
        <h1 className="page-title">Ma boutique</h1>
        <p className="page-subtitle">
          Gérez votre identité, vos coordonnées et les services proposés.
        </p>
      </div>
    </div>
  );
}

function InfoRow({ label, value }) {
  const href = value
    ? label === 'Email'
      ? `mailto:${value}`
      : label === 'Téléphone' || label === 'WhatsApp'
        ? `tel:${value.replace(/[^\d+]/g, '')}`
        : /^https?:\/\//i.test(value)
          ? value
          : undefined
    : undefined;

  return (
    <div className="store-info-row">
      <span>{label}</span>
      {value ? (
        href ? (
          <a
            href={href}
            className="store-info-value"
            target={href.startsWith('http') ? '_blank' : undefined}
            rel={href.startsWith('http') ? 'noreferrer' : undefined}
          >
            {value}
          </a>
        ) : (
          <span className="store-info-value">{value}</span>
        )
      ) : (
        <span className="store-info-missing">Non renseigné</span>
      )}
    </div>
  );
}

function ServiceRow({ label, enabled, detail }) {
  return (
    <div className="store-service-row">
      <span className={`store-service-indicator ${enabled ? 'is-enabled' : ''}`} aria-hidden="true">
        {enabled ? '✓' : '–'}
      </span>
      <div className="store-service-copy">
        <strong>{label}</strong>
        <span>{detail}</span>
      </div>
      <span className={`store-service-state ${enabled ? 'is-enabled' : ''}`}>
        {enabled ? 'Activé' : 'Désactivé'}
      </span>
    </div>
  );
}

function ColorSwatch({ label, color }) {
  return (
    <div className="store-color-item">
      <span
        className="store-color-preview"
        style={{ backgroundColor: color || '#f3f4f6' }}
        aria-hidden="true"
      />
      <span className="store-color-copy">
        <strong>{label}</strong>
        <span>{color || 'Non définie'}</span>
      </span>
    </div>
  );
}

function StoreForm({ initial, onSaved, onCancel }) {
  const [form, setForm] = useState({
    name: initial?.name || { fr: '', ar: '', en: '' },
    tagline: initial?.tagline || { fr: '', ar: '', en: '' },
    description: initial?.description || { fr: '', ar: '', en: '' },
    primary_color: initial?.primary_color || '#8B4513',
    secondary_color: initial?.secondary_color || '#F5E6D3',
    contact_email: initial?.contact_email || '',
    contact_phone: initial?.contact_phone || '',
    whatsapp_number: initial?.whatsapp_number || '',
    facebook_url: initial?.facebook_url || '',
    instagram_url: initial?.instagram_url || '',
    accepts_online_orders: initial?.accepts_online_orders ?? true,
    accepts_custom_cakes: initial?.accepts_custom_cakes ?? true,
    min_custom_cake_lead_hours: initial?.min_custom_cake_lead_hours ?? 48,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const setField = (key, value) =>
    setForm((current) => ({ ...current, [key]: value }));
  const setTranslation = (field, language, value) =>
    setForm((current) => ({
      ...current,
      [field]: { ...current[field], [language]: value },
    }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      if (initial?.id) {
        await updateStore(initial.id, form);
      } else {
        await createStore(form);
      }
      onSaved();
    } catch (err) {
      const data = err.response?.data;
      setError(
        data && typeof data === 'object'
          ? Object.values(data).flat().join(' ')
          : "Erreur lors de l'enregistrement."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="store-panel store-form-panel">
      <div className="store-form-heading">
        <div>
          <div className="store-eyebrow">PARAMÈTRES</div>
          <h2>{initial?.id ? 'Modifier la boutique' : 'Créer ma boutique'}</h2>
          <p>Complétez les informations pour présenter votre activité.</p>
        </div>
        <button className="btn btn-secondary" type="button" onClick={onCancel}>
          Fermer
        </button>
      </div>

      <form className="store-form" onSubmit={handleSubmit}>
        <FormSection
          title="Nom de la boutique"
          description="Ajoutez le nom dans les langues que vous utilisez."
        >
          <TranslationFields
            field="name"
            values={form.name}
            setTranslation={setTranslation}
            requiredLanguage="fr"
          />
        </FormSection>

        <FormSection
          title="Slogan et description"
          description="Présentez en quelques mots l’univers de votre pâtisserie."
        >
          <div className="store-form-subsection">
            <h4>Slogan</h4>
            <TranslationFields
              field="tagline"
              values={form.tagline}
              setTranslation={setTranslation}
            />
          </div>
          <div className="store-form-subsection">
            <h4>Description</h4>
            <TranslationFields
              field="description"
              values={form.description}
              setTranslation={setTranslation}
              textarea
            />
          </div>
        </FormSection>

        <FormSection
          title="Coordonnées et réseaux"
          description="Permettez à vos clients de vous contacter."
        >
          <div className="store-form-grid">
            <Field
              label="Email de contact"
              type="email"
              value={form.contact_email}
              onChange={(value) => setField('contact_email', value)}
            />
            <Field
              label="Téléphone"
              value={form.contact_phone}
              onChange={(value) => setField('contact_phone', value)}
              placeholder="+216…"
            />
            <Field
              label="WhatsApp"
              value={form.whatsapp_number}
              onChange={(value) => setField('whatsapp_number', value)}
              placeholder="+216…"
            />
            <Field
              label="Facebook"
              value={form.facebook_url}
              onChange={(value) => setField('facebook_url', value)}
              placeholder="https://facebook.com/…"
            />
            <Field
              label="Instagram"
              value={form.instagram_url}
              onChange={(value) => setField('instagram_url', value)}
              placeholder="https://instagram.com/…"
            />
          </div>
        </FormSection>

        <FormSection
          title="Couleurs de la boutique"
          description="Définissez vos couleurs principales."
        >
          <div className="store-form-grid store-color-fields">
            <Field
              label="Couleur principale"
              type="color"
              value={form.primary_color}
              onChange={(value) => setField('primary_color', value)}
            />
            <Field
              label="Couleur secondaire"
              type="color"
              value={form.secondary_color}
              onChange={(value) => setField('secondary_color', value)}
            />
          </div>
        </FormSection>

        <FormSection
          title="Préférences de commande"
          description="Choisissez les services disponibles pour vos clients."
        >
          <div className="store-options-grid">
            <Checkbox
              label="Commandes en ligne"
              description="Accepter les commandes passées sur internet."
              checked={form.accepts_online_orders}
              onChange={(value) => setField('accepts_online_orders', value)}
            />
            <Checkbox
              label="Gâteaux personnalisés"
              description="Proposer des créations sur commande."
              checked={form.accepts_custom_cakes}
              onChange={(value) => setField('accepts_custom_cakes', value)}
            />
          </div>
          <div className="store-lead-time">
            <Field
              label="Délai minimum de commande (heures)"
              type="number"
              value={form.min_custom_cake_lead_hours}
              onChange={(value) =>
                setField('min_custom_cake_lead_hours', Number(value))
              }
            />
          </div>
        </FormSection>

        {error && <div className="store-alert" role="alert">{error}</div>}

        <div className="store-form-actions">
          <button className="btn btn-primary" type="submit" disabled={saving}>
            {saving ? 'Enregistrement…' : 'Enregistrer les modifications'}
          </button>
          <button className="btn btn-secondary" type="button" onClick={onCancel}>
            Annuler
          </button>
        </div>
      </form>
    </section>
  );
}

function TranslationFields({
  field,
  values,
  setTranslation,
  requiredLanguage,
  textarea = false,
}) {
  return (
    <div className="store-language-grid">
      {LANGUAGES.map((language) => (
        <Field
          key={language.code}
          label={language.label}
          value={values[language.code] || ''}
          onChange={(value) => setTranslation(field, language.code, value)}
          required={language.code === requiredLanguage}
          textarea={textarea}
          dir={language.code === 'ar' ? 'rtl' : 'auto'}
          rows={3}
        />
      ))}
    </div>
  );
}

function FormSection({ title, description, children }) {
  return (
    <section className="store-form-section">
      <div className="store-form-section-heading">
        <h3>{title}</h3>
        <p>{description}</p>
      </div>
      {children}
    </section>
  );
}

function Field({
  label,
  value,
  onChange,
  type = 'text',
  required,
  placeholder,
  textarea,
  dir,
  rows,
}) {
  return (
    <label className="store-field">
      <span>{label}</span>
      {textarea ? (
        <textarea
          value={value}
          onChange={(event) => onChange(event.target.value)}
          required={required}
          placeholder={placeholder}
          rows={rows || 3}
          dir={dir}
        />
      ) : (
        <input
          type={type}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          required={required}
          placeholder={placeholder}
          dir={dir}
        />
      )}
    </label>
  );
}

function Checkbox({ label, description, checked, onChange }) {
  return (
    <label className={`store-checkbox ${checked ? 'is-checked' : ''}`}>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="store-checkbox-copy">
        <strong>{label}</strong>
        <span>{description}</span>
      </span>
    </label>
  );
}
