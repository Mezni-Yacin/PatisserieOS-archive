import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTenant } from '../../context/TenantContext';

export default function Navbar({ onMenuClick }) {
  const { user, signOut } = useAuth();
  const { currentTenant, clearTenant } = useTenant();
  const navigate = useNavigate();
  const tenantRole = user?.roles?.find(
    (role) =>
      !role.tenant_slug || role.tenant_slug === currentTenant?.slug
  );

  const handleLogout = () => {
    clearTenant?.();
    signOut();
    navigate('/login');
  };

  const initials = (user?.full_name || user?.email || '?')
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="navbar">
      <div className="navbar-left">
        <button className="navbar-menu-btn" onClick={onMenuClick} aria-label="Toggle menu">
          ☰
        </button>
        <div className="navbar-title">
          {currentTenant?.name ? (
            <>
              <span className="navbar-tenant-badge">🏪</span>
              <span>{currentTenant.name}</span>
            </>
          ) : user?.is_platform_admin ? (
            <span>Panneau Super Admin</span>
          ) : (
            <span>PatisserieOS</span>
          )}
        </div>
      </div>

      <div className="navbar-right">
        <div className="navbar-user">
          <div className="navbar-avatar">{initials}</div>
          <div className="navbar-user-info">
            <div className="navbar-user-name">{user?.full_name || 'Utilisateur'}</div>
            <div className="navbar-user-role">
              {user?.is_platform_admin
                ? 'Super Admin'
                : tenantRole?.name?.fr || tenantRole?.code || 'Utilisateur'}
            </div>
          </div>
        </div>
        <button className="navbar-logout" onClick={handleLogout}>
          Déconnexion
        </button>
      </div>
    </header>
  );
}