import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { register } from '../api/auth';
import apiErrorMessage from '../utils/apiErrorMessage';

export default function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    password: '',
    confirm_password: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirm_password) {
      setError('Les deux mots de passe ne correspondent pas.');
      return;
    }
    setLoading(true);
    try {
      const payload = {
        first_name: form.first_name,
        last_name: form.last_name,
        email: form.email.trim(),
        password: form.password,
      };
      await register(payload);
      navigate('/login', {
        replace: true,
        state: {
          email: form.email.trim(),
          message: 'Votre compte est créé. Vérifiez votre boîte mail pour confirmer votre adresse.',
        },
      });
    } catch (err) {
      setError(apiErrorMessage(err, "Échec de l'inscription."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-card">
      <span className="auth-eyebrow">LANCEZ-VOUS</span>
      <h1 className="auth-title">Créons votre compte.</h1>
      <p className="auth-subtitle">
        Après votre inscription, l’accès à une pâtisserie est accordé par son administrateur.
      </p>

      <form className="auth-form" onSubmit={handleSubmit} autoComplete="on">
        <div className="input-row">
          <label className="auth-field">
            Prénom
            <div className="input-group">
            <input
              name="first_name"
              autoComplete="given-name"
              placeholder="Votre prénom"
              value={form.first_name}
              onChange={handleChange}
              required
            />
            </div>
          </label>
          <label className="auth-field">
            Nom
            <div className="input-group">
            <input
              name="last_name"
              autoComplete="family-name"
              placeholder="Votre nom"
              value={form.last_name}
              onChange={handleChange}
              required
            />
            </div>
          </label>
        </div>

        <label className="auth-field">
          Adresse email
          <div className="input-group">
          <input
            name="email"
            type="email"
            autoComplete="email"
            placeholder="nom@exemple.com"
            value={form.email}
            onChange={handleChange}
            required
          />
          </div>
        </label>

        <label className="auth-field">
          Mot de passe
          <div className="input-group">
          <input
            name="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="Au moins 8 caractères"
            value={form.password}
            onChange={handleChange}
            required
            minLength={8}
          />
          </div>
        </label>
        <label className="auth-field">
          Confirmer le mot de passe
          <div className="input-group">
            <input
              name="confirm_password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Saisissez-le à nouveau"
              value={form.confirm_password}
              onChange={handleChange}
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
          {loading ? 'Création...' : "S'inscrire"}
        </button>
      </form>

      <p className="auth-footer">
        Vous avez déjà un compte ? <Link to="/login">Se connecter</Link>
      </p>
    </div>
  );
}