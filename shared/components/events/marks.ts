import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { useAuth } from '@clerk/react';
import { API_ENDPOINTS } from '@shared/lib/config';
import { useWatchApi } from '@shared/components/watch/watch';

/* The signed-in user's followed and saved events, loaded once per session and shared by every button
 * on the page (a feed of 50 posts makes one request, not 50). Follow = a push for every update
 * (event_follows); Save = a bookmark for the Saved page (event_saves). Toggles are optimistic and
 * roll back if the server refuses. */

export type Marks = { following: Set<string>; saved: Set<string>; loaded: boolean };
const EMPTY: Marks = { following: new Set(), saved: new Set(), loaded: false };

let state: Marks = EMPTY;
let loadedFor: string | null = null;
const listeners = new Set<() => void>();
const set = (s: Marks) => { state = s; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
const snapshot = () => state;

export function useEventMarks() {
  const { isSignedIn, userId } = useAuth();
  const api = useWatchApi();
  const marks = useSyncExternalStore(subscribe, snapshot);

  useEffect(() => {
    if (!isSignedIn || !userId) {
      if (loadedFor) { loadedFor = null; set(EMPTY); }
      return;
    }
    if (loadedFor === userId) return;
    loadedFor = userId;
    api(API_ENDPOINTS.meMarks)
      .then((b: { following?: { id: string }[]; saved?: { id: string }[] }) => {
        if (loadedFor !== userId) return;
        set({ following: new Set((b.following ?? []).map((m) => m.id)), saved: new Set((b.saved ?? []).map((m) => m.id)), loaded: true });
      })
      .catch(() => { if (loadedFor === userId) loadedFor = null; }); // try again on the next mount
  }, [isSignedIn, userId, api]);

  /** Flip one mark; resolves to the new state (true = now followed / saved). */
  const toggle = useCallback(async (what: 'follow' | 'save', id: string): Promise<boolean> => {
    const key = what === 'follow' ? 'following' : 'saved';
    const on = !state[key].has(id);
    const flip = (add: boolean) => {
      const next = new Set(state[key]);
      if (add) next.add(id); else next.delete(id);
      set({ ...state, [key]: next });
    };
    flip(on);
    try {
      await api(what === 'follow' ? API_ENDPOINTS.meFollow : API_ENDPOINTS.meSave, {
        method: 'POST', body: JSON.stringify({ canonicalId: id, [what]: on }),
      });
      return on;
    } catch (e) {
      flip(!on);
      throw e;
    }
  }, [api]);

  return {
    ...marks,
    signedIn: !!isSignedIn,
    toggleFollow: (id: string) => toggle('follow', id),
    toggleSave: (id: string) => toggle('save', id),
  };
}
