import { Link } from 'react-router-dom';
import './AuthLayout.css';

export default function AuthLayout({ children }) {
  return (
    <div className="auth-layout">
      <aside className="auth-showcase">
        <Link className="auth-brand" to="/" aria-label="PatisserieOS, accueil">
          <span className="auth-brand-mark" aria-hidden="true">P</span>
          <span>PatisserieOS</span>
        </Link>
        <div className="auth-showcase-copy">
          <span className="auth-showcase-label">L’atelier, en harmonie</span>
          <h1>Votre savoir-faire mérite une gestion à sa hauteur.</h1>
          <p>
            Les commandes, les stocks et vos équipes réunis dans un espace
            pensé pour le quotidien des pâtisseries.
          </p>
          <div className="auth-showcase-note">
            <span aria-hidden="true">✦</span>
            <span>Clair, connecté et prêt à grandir avec vous.</span>
          </div>
        </div>
        <div className="auth-showcase-art" aria-hidden="true">
          <span className="auth-art-orbit auth-art-orbit-one" />
          <span className="auth-art-orbit auth-art-orbit-two" />
          <span className="auth-art-cake">✿</span>
          <span className="auth-art-dot auth-art-dot-one" />
          <span className="auth-art-dot auth-art-dot-two" />
        </div>
        <span className="auth-showcase-footer">© {new Date().getFullYear()} PatisserieOS</span>
      </aside>
      <main className="auth-main">
        <Link className="auth-mobile-brand" to="/" aria-label="PatisserieOS, accueil">
          <span className="auth-brand-mark" aria-hidden="true">P</span>
          <span>PatisserieOS</span>
        </Link>
        {children}
      </main>
    </div>
  );
}
