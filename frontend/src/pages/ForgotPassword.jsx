import { useState } from 'react';
import { Link } from 'react-router-dom';
import { requestPasswordReset } from '../api/auth';
import apiErrorMessage from '../utils/apiErrorMessage';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await requestPasswordReset(email);
      setSent(true);
    } catch (err) {
      setError(apiErrorMessage(err, "Impossible d'envoyer l'email."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-card">
      <span className="auth-eyebrow">RÉCUPÉRATION DE COMPTE</span>
      <h1 className="auth-title">Réinitialiser le mot de passe</h1>
      <p className="auth-subtitle">
        Recevez un lien sécurisé pour choisir un nouveau mot de passe.
      </p>

      {sent ? (
        <div className="auth-message" role="status">
          Si un compte existe pour <strong>{email}</strong>, un email
          contenant le lien de réinitialisation vient d'être envoyé.
          <br />
          <br />
          Vérifiez votre boîte de réception (et les spams).
        </div>
      ) : (
        <form className="auth-form" onSubmit={handleSubmit} autoComplete="on">
          <label className="auth-field">
            Adresse email
            <div className="input-group">
            <input
              type="email"
              name="email"
              autoComplete="email"
              placeholder="nom@exemple.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
            </div>
          </label>

          {error && <div className="auth-error" role="alert">{error}</div>}

          <button className="auth-btn" type="submit" disabled={loading}>
            {loading ? 'Envoi en cours...' : 'Recevoir le lien'}
          </button>
        </form>
      )}

      <p className="auth-footer">
        <Link to="/login">Retour à la connexion</Link>
      </p>
    </div>
  );
}