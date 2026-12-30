import { useEffect, useState } from 'react';
import { useAuth, useClerk } from '@clerk/react';
import { Event } from '@shared/types';
import { API_ENDPOINTS } from '@shared/lib/config';
import { saveReturnUrl } from '@shared/lib/auth';
import { TabRow, Tab } from '@shared/components/ui/primitives';
import * as C from '@shared/components/ui/controls';
import { useWatchApi } from '@shared/components/watch/watch';
import { useEventMarks } from '@shared/components/events/marks';
import { Navbar } from '@novatrace/components/Navbar';
import { EventFeed } from '@novatrace/components/EventFeed';
import * as G from '@novatrace/styled_pages/GoldSet.styled';
import styled from 'styled-components';

/* On a phone the posts run edge to edge, as on the events page: the page's own side padding on top of
   each post's made a narrow column that cut the byline (user's screenshot, 30 Dec). */
const FullBleed = styled.div`
  @media (max-width: 720px) { margin: 0 -16px; }
`;

/* /novatrace/saved: the events a person saved (bookmark icon) or follows (Follow pill), newest first,
 * like saved posts. Reached from the account menu. Same feed posts as the events list. */
type List = 'saved' | 'following';
const EMPTY: Record<List, string> = {
  saved: 'Nothing saved yet. Tap the bookmark on any event to keep it here.',
  following: 'You follow no events yet. Tap Follow on an event to get a notification for every update.',
};

export default function SavedPage() {
  const { isSignedIn, isLoaded } = useAuth();
  const { openSignIn } = useClerk();
  const api = useWatchApi();
  const marks = useEventMarks();
  const [list, setList] = useState<List>(() => (new URLSearchParams(window.location.search).get('list') === 'following' ? 'following' : 'saved'));
  const [events, setEvents] = useState<Event[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const signIn = () => { saveReturnUrl(); openSignIn({ forceRedirectUrl: window.location.href }); };

  useEffect(() => {
    if (!isSignedIn) return;
    let live = true;
    setEvents(null); setError(null);
    api(API_ENDPOINTS.meSaved(list))
      .then((b: { events?: Event[] }) => { if (live) setEvents(b.events ?? []); })
      .catch((e: Error) => { if (live) setError(e.message); });
    return () => { live = false; };
  }, [isSignedIn, list, api]);

  const pick = (l: List) => {
    setList(l);
    const url = new URL(window.location.href);
    if (l === 'following') url.searchParams.set('list', 'following'); else url.searchParams.delete('list');
    window.history.replaceState(null, '', url);
  };

  // An event unsaved (or unfollowed) here leaves the list at once; one saved elsewhere shows on the next visit.
  const mark = list === 'saved' ? marks.saved : marks.following;
  const shown = events && marks.loaded ? events.filter((e) => mark.has(e.canonicalId || e.id)) : events;

  return (
    <G.Root>
      <Navbar />
      <G.Main style={{ maxWidth: 640 }}>
        <G.H1>Saved events</G.H1>
        {isLoaded && !isSignedIn ? (
          <C.Panel>
            <p>Sign in to see the events you saved and follow.</p>
            <C.Actions><C.Primary type="button" onClick={signIn}>Sign in</C.Primary></C.Actions>
          </C.Panel>
        ) : (
          <>
            <TabRow role="tablist">
              <Tab role="tab" $active={list === 'saved'} aria-selected={list === 'saved'} onClick={() => pick('saved')}>
                Saved{marks.loaded ? ` · ${marks.saved.size}` : ''}
              </Tab>
              <Tab role="tab" $active={list === 'following'} aria-selected={list === 'following'} onClick={() => pick('following')}>
                Following{marks.loaded ? ` · ${marks.following.size}` : ''}
              </Tab>
            </TabRow>
            {error ? <C.Muted role="alert">{error}</C.Muted> : (
              <FullBleed><EventFeed plain events={shown ?? []} loading={!shown} empty={EMPTY[list]}
                hrefFor={(e) => `/novatrace/events/${e.canonicalId || e.id}`} /></FullBleed>
            )}
          </>
        )}
      </G.Main>
    </G.Root>
  );
}
