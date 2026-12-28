import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import apiErrorMessage from '../utils/apiErrorMessage';

export default function Login() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState(location.state?.email || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Message de succès transmis après réinitialisation du mot de passe
  const successMessage = location.state?.message;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await signIn(email.trim(), password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(apiErrorMessage(err, 'Vérifiez votre adresse email et votre mot de passe.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-card">
      <span className="auth-eyebrow">VOTRE ESPACE, EN UN INSTANT</span>
      <h1 className="auth-title">Ravi de vous revoir.</h1>
      <p className="auth-subtitle">Connectez-vous pour retrouver votre activité.</p>

      {successMessage && (
        <div className="auth-message" role="status">{successMessage}</div>
      )}

      <form className="auth-form" onSubmit={handleSubmit} autoComplete="on">
        <label className="auth-field">
          Adresse email
          <div className="input-group">
            <span className="input-icon" aria-hidden="true">✉</span>
          <input
            type="email"
            name="email"
            autoComplete="username"
            placeholder="nom@exemple.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          </div>
        </label>

        <label className="auth-field">
          Mot de passe
          <div className="input-group">
            <span className="input-icon" aria-hidden="true">⌑</span>
          <input
            type={showPassword ? 'text' : 'password'}
            name="password"
            autoComplete="current-password"
            placeholder="Votre mot de passe"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          </div>
        </label>
        <button
          className="auth-password-toggle"
          type="button"
          aria-pressed={showPassword}
          onClick={() => setShowPassword((visible) => !visible)}
        >
          {showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
        </button>

        <div className="auth-links-row">
          <Link
            to="/verify-email"
            className="auth-inline-link"
          >
            Vérifier mon email
          </Link>
          <Link
            to="/forgot-password"
            className="auth-inline-link"
          >
            Mot de passe oublié ?
          </Link>
        </div>

        {error && <div className="auth-error" role="alert">{error}</div>}

        <button className="auth-btn" type="submit" disabled={loading}>
          {loading ? 'Connexion en cours...' : 'Se connecter'}
        </button>
      </form>

      <p className="auth-footer">
        Vous découvrez PatisserieOS ? <Link to="/register">Créer un compte</Link>
      </p>
    </div>
  );
}