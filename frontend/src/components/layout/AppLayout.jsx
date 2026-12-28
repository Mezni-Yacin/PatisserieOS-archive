import { useEffect, useState } from 'react';
import { listPublishedAnnouncements } from '../../api/platform';
import { useAuth } from '../../context/AuthContext';
import { useTenant } from '../../context/TenantContext';
import Sidebar from './Sidebar';
import Navbar from './Navbar';
import './layout.css';

export default function AppLayout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(() => window.innerWidth > 768);
  const [announcementState, setAnnouncementState] = useState({
    key: null,
    results: [],
    error: false,
  });
  const { user } = useAuth();
  const { currentTenant } = useTenant();
  const userId = user?.id;
  const isPlatformAdmin = user?.is_platform_admin;
  const tenantId = currentTenant?.id;
  const announcementKey =
    userId && !isPlatformAdmin && tenantId ? `${userId}:${tenantId}` : null;

  useEffect(() => {
    if (!announcementKey) {
      return undefined;
    }

    let active = true;
    listPublishedAnnouncements()
      .then((results) => {
        if (active) {
          setAnnouncementState({ key: announcementKey, results, error: false });
        }
      })
      .catch(() => {
        if (active) {
          setAnnouncementState({ key: announcementKey, results: [], error: true });
        }
      });
    return () => {
      active = false;
    };
  }, [announcementKey]);

  const announcements =
    announcementState.key === announcementKey ? announcementState.results : [];
  const announcementError =
    announcementState.key === announcementKey && announcementState.error;

  return (
    <div className="app-layout">
      <Sidebar open={sidebarOpen} onToggle={() => setSidebarOpen(!sidebarOpen)} />
      {sidebarOpen && (
        <button
          className="app-sidebar-backdrop"
          type="button"
          aria-label="Fermer le menu"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <div className={`app-main ${sidebarOpen ? '' : 'collapsed'}`}>
        <Navbar onMenuClick={() => setSidebarOpen(!sidebarOpen)} />
        {announcementError && (
          <div className="platform-announcements-error" role="alert">
            Les annonces de la plateforme n’ont pas pu être chargées.
          </div>
        )}
        {announcements.length > 0 && (
          <section className="platform-announcements" aria-label="Annonces de la plateforme">
            {announcements.map((announcement) => (
              <article
                className={`platform-announcement platform-announcement-${announcement.severity}`}
                key={announcement.id}
              >
                <strong>{announcement.title}</strong>
                <p>{announcement.body}</p>
              </article>
            ))}
          </section>
        )}
        <main className="app-content">{children}</main>
      </div>
    </div>
  );
}