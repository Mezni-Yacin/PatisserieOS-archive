import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getMyTenants } from '../api/auth';
import { useAuth } from './AuthContext';

const TenantContext = createContext(null);

export function TenantProvider({ children }) {
  const { user, loading: authLoading } = useAuth();
  const [tenantState, setTenantState] = useState({
    user: null,
    tenants: [],
    currentTenant: null,
    error: '',
  });
  const stateMatchesUser = tenantState.user === user;
  const tenants = stateMatchesUser ? tenantState.tenants : [];
  const currentTenant = stateMatchesUser ? tenantState.currentTenant : null;
  const error = stateMatchesUser ? tenantState.error : '';
  const loading = authLoading || Boolean(user && !stateMatchesUser);

  useEffect(() => {
    if (authLoading || !user) return undefined;

    let active = true;
    const savedSlug = localStorage.getItem('tenant_slug');

    getMyTenants()
      .then((availableTenants) => {
        if (!Array.isArray(availableTenants)) {
          throw new Error('La réponse des entreprises est invalide.');
        }
        const savedTenant = availableTenants.find(
          (tenant) => tenant.slug === savedSlug
        );
        if (savedSlug && !savedTenant) {
          localStorage.removeItem('tenant_slug');
        }
        const selectedTenant =
          savedTenant || (availableTenants.length === 1 ? availableTenants[0] : null);
        if (selectedTenant) {
          localStorage.setItem('tenant_slug', selectedTenant.slug);
        }
        if (active) {
          setTenantState({
            user,
            tenants: availableTenants,
            currentTenant: selectedTenant,
            error: '',
          });
        }
      })
      .catch((requestError) => {
        if (active) {
          setTenantState({
            user,
            tenants: [],
            currentTenant: null,
            error: requestError.response?.data?.detail ||
              'Impossible de charger vos entreprises. Vérifiez votre connexion et réessayez.',
          });
        }
      });

    return () => {
      active = false;
    };
  }, [authLoading, user]);

  const selectTenant = useCallback((tenant) => {
    if (
      tenantState.user !== user ||
      !tenantState.tenants.some((available) => available.id === tenant?.id)
    ) {
      throw new Error('Cette entreprise ne fait pas partie de vos accès.');
    }
    localStorage.setItem('tenant_slug', tenant.slug);
    setTenantState((current) => ({ ...current, currentTenant: tenant }));
  }, [tenantState, user]);

  const clearTenant = useCallback(() => {
    localStorage.removeItem('tenant_slug');
    setTenantState((current) => (
      current.user === user ? { ...current, currentTenant: null } : current
    ));
  }, [user]);

  return (
    <TenantContext.Provider
      value={{ tenants, currentTenant, loading, error, selectTenant, clearTenant }}
    >
      {children}
    </TenantContext.Provider>
  );
}

// Le hook partage le contexte du provider; ce module n’est pas une frontière HMR.
// eslint-disable-next-line react-refresh/only-export-components
export const useTenant = () => useContext(TenantContext);
