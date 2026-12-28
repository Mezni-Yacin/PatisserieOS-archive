import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTenant } from '../context/TenantContext';

export default function SelectTenant() {
  const { tenants, selectTenant, loading, error } = useTenant();
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const handleSelect = (tenant) => {
    selectTenant(tenant);
    navigate('/dashboard', { replace: true });
  };

  if (loading) {
    return (
      <section className="auth-card tenant-picker">
        <span className="auth-eyebrow">ESPACE DE TRAVAIL</span>
        <h1 className="auth-title">Préparation de vos accès…</h1>
        <p className="auth-subtitle" role="status">
          Nous recherchons les entreprises associées à votre compte.
        </p>
        <div className="tenant-loading-bar" aria-hidden="true"><span /></div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="auth-card tenant-picker">
        <span className="auth-eyebrow">ESPACE DE TRAVAIL</span>
        <h1 className="auth-title">Impossible de charger vos accès.</h1>
        <p className="auth-subtitle">
          Réessayez dans un instant ou reconnectez-vous à votre compte.
        </p>
        <div className="auth-error" role="alert">{error}</div>
        <p className="auth-footer">
          <button className="auth-button-link" type="button" onClick={signOut}>
            Se déconnecter
          </button>
        </p>
      </section>
    );
  }

  if (tenants.length === 0) {
    return (
      <section className="auth-card tenant-picker">
        <span className="auth-eyebrow">ESPACE DE TRAVAIL</span>
        <h1 className="auth-title">Aucune entreprise accessible.</h1>
        <p className="auth-subtitle">
          Votre compte n’est associé à aucune entreprise active. Contactez
          l’administrateur de votre pâtisserie pour recevoir un accès.
        </p>
        <button className="auth-button-link" type="button" onClick={signOut}>
          Se déconnecter
        </button>
      </section>
    );
  }

  return (
    <section className="auth-card tenant-picker">
      <span className="auth-eyebrow">ESPACE DE TRAVAIL</span>
      <h1 className="auth-title">Choisissez votre entreprise.</h1>
      <p className="auth-subtitle">
        Bonjour {user?.first_name || user?.email}, sélectionnez l’espace sur
        lequel vous souhaitez travailler.
      </p>

      <div className="tenant-choice-list">
        {tenants.map((tenant) => (
          <button
            className="tenant-choice"
            key={tenant.id}
            type="button"
            onClick={() => handleSelect(tenant)}
          >
            <span className="tenant-choice-mark" aria-hidden="true">
              {tenant.name?.[0]?.toUpperCase() || 'P'}
            </span>
            <span className="tenant-choice-copy">
              <strong>{tenant.name}</strong>
              <small>{tenant.slug} · {tenant.default_currency}</small>
            </span>
            <span className="tenant-choice-arrow" aria-hidden="true">→</span>
          </button>
        ))}
      </div>

      <p className="auth-footer">
        <button className="auth-button-link" type="button" onClick={signOut}>
          Utiliser un autre compte
        </button>
      </p>
    </section>
  );
}
