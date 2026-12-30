import React, { useEffect } from 'react';
import { useLocation, useNavigate, Navigate } from 'react-router-dom';
import InfraStatus from '../../microfrontends/novatrace/src/pages/InfraStatus';
import EventLevel from '../../microfrontends/novatrace/src/pages/EventLevelDashboard';
import EventRecordPage from '../../microfrontends/novatrace/src/pages/EventRecordPage';
import AskPage from '../../microfrontends/novatrace/src/pages/AskPage';
import CircularEventPage from '../../microfrontends/novatrace/src/pages/CircularEventPage';
import CircularArchive from '../../microfrontends/novatrace/src/pages/CircularArchive';
import NotFound from '../../microfrontends/novatrace/src/pages/NotFound';
import GoldSetPage from '../../microfrontends/novatrace/src/pages/GoldSetPage';
import WatchPage from '../../microfrontends/novatrace/src/pages/WatchPage';
import SavedPage from '../../microfrontends/novatrace/src/pages/SavedPage';
import WatchUnsubscribePage from '../../microfrontends/novatrace/src/pages/WatchUnsubscribePage';
import PositionPage from '../../microfrontends/novatrace/src/pages/PositionPage';

const NovaTraceMicrofrontend: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (location.pathname === '/novatrace' || location.pathname === '/novatrace/') {
      navigate('/novatrace/events', { replace: true });
    }
  }, [location.pathname]);

  const renderContent = () => {
    const eventsMatch = location.pathname.match(/^\/novatrace\/events\/(.+)$/);
    if (eventsMatch) return <EventRecordPage canonicalId={eventsMatch[1]} />;

    const circularsMatch = location.pathname.match(/^\/novatrace\/circulars\/(.+)$/);
    if (circularsMatch) return <CircularEventPage eventName={decodeURIComponent(circularsMatch[1])} />;

    switch (location.pathname) {
      case '/novatrace/infra/status':
      case '/novatrace/status': // old status page was unused — repointed to infra monitoring
        return <InfraStatus />;
      case '/novatrace/events':
        return <EventLevel />;
      case '/novatrace/circular-archive':
        return <CircularArchive />;
      case '/novatrace/gold-set':
        return <GoldSetPage />;
      // Evren watch: saved interests, emailed when matching events arrive.
      case '/novatrace/watch':
        return <WatchPage />;
      // Saved and followed events, like saved posts (account menu → Saved events).
      case '/novatrace/saved':
        return <SavedPage />;
      case '/novatrace/watch/unsubscribe':
        return <WatchUnsubscribePage />;
      // What Starithm holds at a sky position + time; ALeRCE's object explorer links here (?src=alerce&oid=…).
      case '/novatrace/position':
        return <PositionPage />;
      // /alerts was never an alerts page — it is an archive of GCN circulars. Redirect so
      // existing links and indexed URLs keep working.
      // The legacy alerts dashboard (removed 2026-11-25) lived at /alerts-legacy.
      case '/novatrace/alerts':
      case '/novatrace/alerts-legacy':
        return <Navigate to="/novatrace/circular-archive" replace />;
      // Ask Evren replaced the old keyword event search here (the question is in ?q=).
      case '/novatrace/search':
        return <AskPage />;
      // The name people guess for Ask Evren, and a link that went out in outreach (2026-11-05).
      // Redirect, keeping ?q=, so the page keeps one address.
      case '/novatrace/ask':
        return <Navigate to={`/novatrace/search${location.search}`} replace />;
      default:
        return <NotFound />;
    }
  };

  const isEventPage = /^\/novatrace\/events\/.+$/.test(location.pathname);

  return (
    <div className="microfrontend-container" style={isEventPage ? { padding: 0 } : undefined}>
      {renderContent()}
    </div>
  );
};

export default NovaTraceMicrofrontend;
