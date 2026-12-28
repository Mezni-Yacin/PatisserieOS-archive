import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { changePassword, getMyProfile, updateUser } from '../api/users';
import './AccountSettings.css';

const LANGUAGES = [
  { value: 'fr', label: 'Français' },
  { value: 'ar', label: 'العربية' },
  { value: 'en', label: 'English' },
];

const EMPTY_PROFILE = {
  first_name: '',
  last_name: '',
  phone: '',
  preferred_language: 'fr',
};

const EMPTY_PASSWORD = {
  current: '',
  next: '',
  confirm: '',
};

export default function AccountSettings() {
  const { syncUserProfile } = useAuth();
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState(EMPTY_PROFILE);
  const [passwordForm, setPasswordForm] = useState(EMPTY_PASSWORD);
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileSuccess, setProfileSuccess] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');

  useEffect(() => {
    let active = true;
    getMyProfile()
      .then((data) => {
        if (!active) return;
        setProfile(data);
        setForm({
          first_name: data.first_name || '',
          last_name: data.last_name || '',
          phone: data.phone || '',
          preferred_language: data.preferred_language || 'fr',
        });
      })
      .catch((error) => {
        if (active) {
          setProfileError(getErrorMessage(error, 'Impossible de charger votre profil.'));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleProfileChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setProfileError('');
    setProfileSuccess('');
  };

  const handleProfileSubmit = async (event) => {
    event.preventDefault();
    if (!profile) return;

    setProfileError('');
    setProfileSuccess('');
    setSavingProfile(true);
    try {
      const updated = await updateUser(profile.id, form);
      const nextProfile = {
        ...profile,
        ...updated,
        full_name: `${form.first_name} ${form.last_name}`.trim(),
      };
      setProfile(nextProfile);
      syncUserProfile(nextProfile);
      setProfileSuccess('Votre profil a bien été mis à jour.');
    } catch (error) {
      setProfileError(getErrorMessage(error, 'La mise à jour du profil a échoué.'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = (event) => {
    const { name, value } = event.target;
    setPasswordForm((current) => ({ ...current, [name]: value }));
    setPasswordError('');
    setPasswordSuccess('');
  };

  const handlePasswordSubmit = async (event) => {
    event.preventDefault();
    if (!profile) return;
    if (passwordForm.next !== passwordForm.confirm) {
      setPasswordError('Les deux nouveaux mots de passe ne correspondent pas.');
      return;
    }

    setPasswordError('');
    setPasswordSuccess('');
    setSavingPassword(true);
    try {
      await changePassword(profile.id, {
        old_password: passwordForm.current,
        new_password: passwordForm.next,
      });
      setPasswordForm(EMPTY_PASSWORD);
      setPasswordSuccess('Votre mot de passe a bien été modifié.');
    } catch (error) {
      setPasswordError(getErrorMessage(error, 'Le changement de mot de passe a échoué.'));
    } finally {
      setSavingPassword(false);
    }
  };

  if (loading) {
    return (
      <div className="account-loading" role="status">
        <span className="account-spinner" aria-hidden="true" />
        Chargement de votre compte…
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="account-page">
        <PageHeading />
        <div className="account-alert" role="alert">{profileError}</div>
      </div>
    );
  }

  const initials = `${profile.first_name?.[0] || ''}${profile.last_name?.[0] || ''}`
    .toLocaleUpperCase() || profile.email?.[0]?.toLocaleUpperCase() || '?';
  const createdDate = profile.created_at
    ? new Date(profile.created_at).toLocaleDateString('fr-FR')
    : '—';

  return (
    <div className="account-page">
      <PageHeading />

      <section className="account-summary">
        <div className="account-avatar" aria-hidden="true">{initials}</div>
        <div className="account-summary-copy">
          <span className="account-eyebrow">ESPACE PERSONNEL</span>
          <h2>{profile.full_name || profile.email}</h2>
          <p>{profile.email}</p>
        </div>
        <div className={`account-verification ${profile.is_verified ? 'is-verified' : 'is-pending'}`}>
          <span className="account-verification-dot" aria-hidden="true" />
          {profile.is_verified ? 'Email vérifié' : 'Email à vérifier'}
        </div>
      </section>

      <div className="account-content-grid">
        <section className="account-panel">
          <div className="account-panel-heading">
            <div className="account-heading-icon" aria-hidden="true">👤</div>
            <div>
              <h2>Informations personnelles</h2>
              <p>Mettez à jour les coordonnées associées à votre compte.</p>
            </div>
          </div>

          <form className="account-form" onSubmit={handleProfileSubmit}>
            <div className="account-form-grid">
              <AccountField
                label="Prénom"
                name="first_name"
                value={form.first_name}
                onChange={handleProfileChange}
                required
                autoComplete="given-name"
              />
              <AccountField
                label="Nom"
                name="last_name"
                value={form.last_name}
                onChange={handleProfileChange}
                required
                autoComplete="family-name"
              />
              <label className="account-field account-field-readonly">
                <span>Adresse email</span>
                <input type="email" value={profile.email || ''} readOnly />
                <small>L’adresse email sert d’identifiant et ne peut pas être modifiée ici.</small>
              </label>
              <AccountField
                label="Téléphone"
                name="phone"
                value={form.phone}
                onChange={handleProfileChange}
                placeholder="+216…"
                autoComplete="tel"
              />
              <label className="account-field">
                <span>Langue préférée</span>
                <select
                  name="preferred_language"
                  value={form.preferred_language}
                  onChange={handleProfileChange}
                >
                  {LANGUAGES.map((language) => (
                    <option key={language.value} value={language.value}>
                      {language.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {profileError && <div className="account-alert" role="alert">{profileError}</div>}
            {profileSuccess && <div className="account-success" role="status">{profileSuccess}</div>}

            <div className="account-form-actions">
              <button className="btn btn-primary" type="submit" disabled={savingProfile}>
                {savingProfile ? 'Enregistrement…' : 'Enregistrer le profil'}
              </button>
            </div>
          </form>
        </section>

        <div className="account-side-column">
          <section className="account-panel account-security-panel">
            <div className="account-panel-heading">
              <div className="account-heading-icon" aria-hidden="true">⌑</div>
              <div>
                <h2>Sécurité</h2>
                <p>Choisissez un mot de passe unique et difficile à deviner.</p>
              </div>
            </div>

            <form className="account-form" onSubmit={handlePasswordSubmit}>
              <AccountField
                label="Mot de passe actuel"
                name="current"
                type="password"
                value={passwordForm.current}
                onChange={handlePasswordChange}
                autoComplete="current-password"
                required
              />
              <AccountField
                label="Nouveau mot de passe"
                name="next"
                type="password"
                value={passwordForm.next}
                onChange={handlePasswordChange}
                autoComplete="new-password"
                required
              />
              <AccountField
                label="Confirmer le nouveau mot de passe"
                name="confirm"
                type="password"
                value={passwordForm.confirm}
                onChange={handlePasswordChange}
                autoComplete="new-password"
                required
              />

              {passwordError && <div className="account-alert" role="alert">{passwordError}</div>}
              {passwordSuccess && <div className="account-success" role="status">{passwordSuccess}</div>}

              <button className="btn btn-secondary account-password-button" type="submit" disabled={savingPassword}>
                {savingPassword ? 'Mise à jour…' : 'Mettre à jour le mot de passe'}
              </button>
            </form>
          </section>

          <section className="account-panel account-meta-panel">
            <div className="account-panel-heading">
              <div className="account-heading-icon" aria-hidden="true">✓</div>
              <div>
                <h2>État du compte</h2>
                <p>Résumé de votre compte PatisserieOS.</p>
              </div>
            </div>
            <dl className="account-meta-list">
              <div>
                <dt>Statut</dt>
                <dd>{profile.is_active ? 'Actif' : 'Inactif'}</dd>
              </div>
              <div>
                <dt>Créé le</dt>
                <dd>{createdDate}</dd>
              </div>
              <div>
                <dt>Type de compte</dt>
                <dd>{profile.is_platform_admin ? 'Super administrateur' : 'Utilisateur'}</dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}

function PageHeading() {
  return (
    <div className="page-header account-page-header">
      <div>
        <h1 className="page-title">Profil et paramètres</h1>
        <p className="page-subtitle">
          Gérez vos informations personnelles et la sécurité de votre compte.
        </p>
      </div>
    </div>
  );
}

function AccountField({
  label,
  name,
  value,
  onChange,
  type = 'text',
  placeholder,
  autoComplete,
  required = false,
}) {
  return (
    <label className="account-field">
      <span>{label}</span>
      <input
        type={type}
        name={name}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={autoComplete}
        required={required}
      />
    </label>
  );
}

function getErrorMessage(error, fallback) {
  const data = error.response?.data;
  if (typeof data === 'string') return data;
  if (data && typeof data === 'object') {
    const messages = Object.values(data)
      .flatMap((value) => (Array.isArray(value) ? value : [value]))
      .filter((value) => typeof value === 'string');
    if (messages.length) return messages.join(' ');
  }
  return fallback;
}
