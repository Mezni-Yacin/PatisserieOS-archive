import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { confirmPasswordReset } from '../api/auth';
import apiErrorMessage from '../utils/apiErrorMessage';

export default function ResetPassword() {
  const { uid, token } = useParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (password !== confirm) {
      setError('Les deux mots de passe ne correspondent pas.');
      return;
    }

    setLoading(true);
    try {
      await confirmPasswordReset({ uid, token, new_password: password });
      navigate('/login', {
        replace: true,
        state: { message: 'Mot de passe réinitialisé. Connectez-vous.' },
      });
    } catch (err) {
      setError(apiErrorMessage(err, 'Lien expiré ou invalide. Refaites une demande.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-card">
      <span className="auth-eyebrow">SÉCURITÉ DU COMPTE</span>
      <h1 className="auth-title">Choisissez un nouveau mot de passe.</h1>
      <p className="auth-subtitle">
        Utilisez au moins 8 caractères et évitez les mots de passe courants.
      </p>

      <form className="auth-form" onSubmit={handleSubmit} autoComplete="on">
        <label className="auth-field">
          Nouveau mot de passe
          <div className="input-group">
          <input
            type={showPassword ? 'text' : 'password'}
            name="new-password"
            autoComplete="new-password"
            placeholder="Au moins 8 caractères"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
          />
          </div>
        </label>

        <label className="auth-field">
          Confirmer le mot de passe
          <div className="input-group">
          <input
            type={showPassword ? 'text' : 'password'}
            name="confirm-password"
            autoComplete="new-password"
            placeholder="Saisissez-le à nouveau"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            required
            minLength={8}
          />
          </div>
        </label>
        <button
          className="auth-password-toggle"
          type="button"
          aria-pressed={showPassword}
          onClick={() => setShowPassword((visible) => !visible)}
        >
          {showPassword ? 'Masquer les mots de passe' : 'Afficher les mots de passe'}
        </button>

        {error && <div className="auth-error" role="alert">{error}</div>}

        <button className="auth-btn" type="submit" disabled={loading}>
          {loading ? 'Réinitialisation...' : 'Réinitialiser'}
        </button>
      </form>

      <p className="auth-footer">
        <Link to="/login">Retour à la connexion</Link>
      </p>
    </div>
  );
}