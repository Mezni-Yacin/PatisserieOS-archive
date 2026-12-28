import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { verifyEmail, resendVerification } from '../api/auth';
import apiErrorMessage from '../utils/apiErrorMessage';

export default function VerifyEmail() {
  const { token } = useParams();
  const [verification, setVerification] = useState({
    token: '',
    status: '',
    error: '',
  });
  const [email, setEmail] = useState('');
  const [resendStatus, setResendStatus] = useState('idle');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const status = token
    ? verification.token === token ? verification.status : 'verifying'
    : resendStatus;
  const visibleError = token
    ? verification.token === token ? verification.error : ''
    : error;

  useEffect(() => {
    if (!token) return;
    let active = true;
    verifyEmail(token)
      .then(() => {
        if (active) setVerification({ token, status: 'success', error: '' });
      })
      .catch((requestError) => {
        if (active) {
          setVerification({
            token,
            status: 'error',
            error: apiErrorMessage(requestError, 'Lien invalide ou expiré.'),
          });
        }
      });
    return () => {
      active = false;
    };
  }, [token]);

  const handleResend = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const result = await resendVerification(email.trim());
      setResendStatus(
        result.status === 'already_verified' ? 'already_verified' : 'resent'
      );
    } catch (requestError) {
      setError(apiErrorMessage(requestError, 'Envoi impossible.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-card">
      {status === 'verifying' && (
        <>
          <span className="auth-eyebrow">SÉCURITÉ DU COMPTE</span>
          <h1 className="auth-title">Vérification en cours…</h1>
          <p className="auth-subtitle">Nous confirmons votre adresse email.</p>
        </>
      )}

      {status === 'success' && (
        <>
          <span className="auth-eyebrow">C’EST CONFIRMÉ</span>
          <h1 className="auth-title">Adresse vérifiée.</h1>
          <p className="auth-subtitle">
            Votre adresse email est confirmée. Vous pouvez maintenant vous connecter.
          </p>
          <p className="auth-footer">
            <Link to="/login">Se connecter</Link>
          </p>
        </>
      )}

      {status === 'error' && (
        <>
          <span className="auth-eyebrow">LIEN DE VÉRIFICATION</span>
          <h1 className="auth-title">Ce lien n’est plus valide.</h1>
          <div className="auth-error" role="alert">{visibleError}</div>
          <p className="auth-footer">
            <Link to="/verify-email">Renvoyer un email</Link>
          </p>
        </>
      )}

      {status === 'already_verified' && (
        <>
          <span className="auth-eyebrow">COMPTE DÉJÀ CONFIRMÉ</span>
          <h1 className="auth-title">Votre adresse est vérifiée.</h1>
          <p className="auth-subtitle">Vous pouvez accéder à votre espace.</p>
          <p className="auth-footer"><Link to="/login">Se connecter</Link></p>
        </>
      )}

      {(status === 'idle' || status === 'resent') && (
        <>
          <span className="auth-eyebrow">ACTIVATION DU COMPTE</span>
          <h1 className="auth-title">Vérifiez votre adresse email.</h1>
          <p className="auth-subtitle">
            {status === 'resent'
              ? 'Si un compte non vérifié existe pour cette adresse, un nouveau lien a été envoyé.'
              : 'Saisissez votre adresse pour recevoir un nouveau lien de confirmation.'}
          </p>

          {status === 'idle' ? (
            <form className="auth-form" onSubmit={handleResend} autoComplete="on">
              <label className="auth-field">
                Adresse email
                <div className="input-group">
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  placeholder="nom@exemple.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
                </div>
              </label>
              {visibleError && <div className="auth-error" role="alert">{visibleError}</div>}
              <button className="auth-btn" type="submit" disabled={loading}>
                {loading ? 'Envoi en cours…' : 'Recevoir un nouveau lien'}
              </button>
            </form>
          ) : (
            <button
              className="auth-button-link"
              type="button"
              onClick={() => {
                setResendStatus('idle');
                setEmail('');
              }}
            >
              Utiliser une autre adresse
            </button>
          )}

          <p className="auth-footer">
            <Link to="/login">Retour à la connexion</Link>
          </p>
        </>
      )}
    </div>
  );
}