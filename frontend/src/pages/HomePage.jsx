import { Link } from 'react-router-dom';
import './HomePage.css';

const CAPABILITIES = [
  {
    icon: '▣',
    title: 'Une vente sans friction',
    description: 'Centralisez vos commandes, vos ventes en caisse et leur suivi.',
  },
  {
    icon: '▤',
    title: 'Un stock sous contrôle',
    description: 'Suivez les ingrédients, les mouvements et les besoins d’achat.',
  },
  {
    icon: '♟',
    title: 'Une équipe bien coordonnée',
    description: 'Donnez à chaque personne un espace adapté à son rôle.',
  },
];

const WORKSPACES = [
  'Super administrateur',
  'Propriétaire',
  'Administrateur',
  'Gérant de succursale',
  'Caissier',
  'Chef pâtissier',
  'Gestionnaire de stock',
  'Livreur',
  'Client',
];

function Brand() {
  return (
    <Link className="home-brand" to="/" aria-label="PatisserieOS, accueil">
      <span className="home-brand-mark" aria-hidden="true">P</span>
      <span>PatisserieOS</span>
    </Link>
  );
}

export default function HomePage() {
  return (
    <div className="home-page">
      <header className="home-header">
        <Brand />
        <nav className="home-nav-links" aria-label="Navigation principale">
          <a href="#solutions">La solution</a>
          <a href="#metiers">Vos métiers</a>
        </nav>
        <div className="home-nav-actions">
          <Link className="home-login-link" to="/login">Se connecter</Link>
          <Link className="home-button home-button-small" to="/register">Créer un compte</Link>
        </div>
      </header>

      <main>
        <section className="home-hero">
          <div className="home-hero-copy">
            <span className="home-eyebrow"><span /> L’outil de gestion des pâtisseries</span>
            <h1>Votre passion au cœur. <em>Votre gestion, simplifiée.</em></h1>
            <p>
              Commandes, caisse, stocks et équipe : rassemblez les essentiels
              de votre pâtisserie dans un seul espace, clair et connecté.
            </p>
            <div className="home-hero-actions">
              <Link className="home-button" to="/register">
                Créer un compte <span aria-hidden="true">→</span>
              </Link>
              <Link className="home-secondary-link" to="/login">
                J’ai déjà un compte
              </Link>
            </div>
            <div className="home-trust-note">
              <span className="home-trust-icon" aria-hidden="true">✓</span>
              L’accès à une pâtisserie est accordé par son administrateur
            </div>
          </div>

          <div className="home-preview-wrap" aria-label="Aperçu du tableau de bord">
            <div className="home-preview-glow" />
            <div className="home-preview-card">
              <div className="home-preview-top">
                <div>
                  <span className="home-preview-caption">APERÇU ILLUSTRATIF</span>
                  <strong>Bonjour, Amira</strong>
                </div>
                <span className="home-preview-avatar">A</span>
              </div>
              <div className="home-preview-period">Votre activité · 30 derniers jours</div>
              <div className="home-preview-metrics">
                <div>
                  <span>Chiffre d’affaires</span>
                  <strong>12 840 <small>TND</small></strong>
                  <em>+ 12,8 %</em>
                </div>
                <div>
                  <span>Commandes</span>
                  <strong>284</strong>
                  <em>Cette période</em>
                </div>
              </div>
              <div className="home-preview-chart" aria-hidden="true">
                {[34, 48, 40, 69, 56, 82, 63, 91, 74, 100, 78, 88].map((height, index) => (
                  <span key={index} style={{ height: `${height}%` }} />
                ))}
              </div>
              <div className="home-preview-chart-labels">
                <span>Début</span><span>Mi-période</span><span>Fin</span>
              </div>
              <div className="home-preview-orders">
                <span className="home-preview-order-icon">✦</span>
                <span><strong>Nouvelle commande</strong><small>Gâteau anniversaire · À préparer</small></span>
                <span className="home-preview-order-state">En cours</span>
              </div>
            </div>
            <div className="home-float-card home-float-stock">
              <span className="home-float-icon">▤</span>
              <span><strong>Stock suivi</strong><small>Mis à jour en direct</small></span>
              <span className="home-float-check">✓</span>
            </div>
            <div className="home-float-card home-float-branches">
              <span className="home-float-branch-icon">⌂</span>
              <span><strong>Une activité</strong><small>plusieurs succursales</small></span>
            </div>
          </div>
        </section>

        <section className="home-capabilities" id="solutions">
          <div className="home-section-heading">
            <span className="home-eyebrow">L’ESSENTIEL, AU MÊME ENDROIT</span>
            <h2>Plus de temps pour ce qui sort du four.</h2>
            <p>Des opérations quotidiennes plus lisibles, sans perdre le goût du métier.</p>
          </div>
          <div className="home-capability-grid">
            {CAPABILITIES.map((item, index) => (
              <article className="home-capability" key={item.title}>
                <span className={`home-capability-icon home-capability-icon-${index}`} aria-hidden="true">
                  {item.icon}
                </span>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="home-roles" id="metiers">
          <div className="home-roles-copy">
            <span className="home-eyebrow">UN ESPACE POUR CHACUN</span>
            <h2>La bonne vue, pour le bon métier.</h2>
            <p>
              Chaque rôle retrouve ses outils et ses priorités, tandis que
              l’administration garde une vision cohérente de l’activité.
            </p>
            <Link className="home-text-link" to="/register">Démarrer avec PatisserieOS →</Link>
          </div>
          <div className="home-role-list">
            {WORKSPACES.map((workspace, index) => (
              <span className="home-role-chip" key={workspace}>
                <span aria-hidden="true">{['✦', '◈', '⌂'][index % 3]}</span>
                {workspace}
              </span>
            ))}
          </div>
        </section>

        <section className="home-final-cta">
          <span className="home-eyebrow">VOTRE PROCHAINE ÉTAPE</span>
          <h2>Faites grandir votre atelier avec sérénité.</h2>
          <p>Retrouvez vos opérations dans un espace conçu pour votre quotidien.</p>
          <Link className="home-button home-button-light" to="/register">
            Créer mon compte <span aria-hidden="true">→</span>
          </Link>
        </section>
      </main>

      <footer className="home-footer">
        <Brand />
        <span>© {new Date().getFullYear()} PatisserieOS · L’art de mieux gérer.</span>
        <Link to="/login">Accéder à mon espace</Link>
      </footer>
    </div>
  );
}
