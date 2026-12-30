import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@clerk/react';
import { API_ENDPOINTS } from '@shared/lib/config';

/* Email alerts ("watches"): a signed-in researcher saves interests; matching events are emailed, one
 * per event or a daily digest. Shared by the nudge dialog (Ask, event page, events list), the
 * "Email alerts" tab in Clerk's Manage account, and /novatrace/watch (the emails' manage link).
 * API: novatrace_microservice /api/watch/* (rules in database_microservice watch_rules, migration 041). */

export type WatchFilter = { kinds?: string[]; instruments?: string[]; requirePosition?: boolean; maxErrorDeg?: number; hasOptical?: boolean };
export type WatchRule = {
  id: string; name: string; text: string | null; filter: WatchFilter; mode: 'instant' | 'daily'; digest_hour: number;
  active: boolean; description: string; created_at: string;
  /** Update pushes for an event after its first alert (NovaTrace notification service). Absent before the API has it. */
  push_updates?: boolean;
};
export type WatchDraft = { id?: string; name: string; text: string; filter: WatchFilter; mode: 'instant' | 'daily'; utcHour: number };

// Plural, as categories to follow; the same words as the server's description of a watch
// (database_microservice/watch.ts describeWatchFilter).
export const WATCH_KINDS: [string, string][] = [['grb', 'Gamma-ray bursts'], ['gw', 'Gravitational-wave events'], ['neutrino', 'Neutrino alerts'], ['xray', 'X-ray transients'], ['frb', 'Fast radio bursts']];
export const kindText = (k: string) => WATCH_KINDS.find(([key]) => key === k)?.[1] ?? k;
const SINGULAR: Record<string, string> = { grb: 'gamma-ray burst', gw: 'gravitational-wave event', neutrino: 'neutrino alert', xray: 'X-ray transient', frb: 'fast radio burst' };
export const kindSingular = (k: string) => SINGULAR[k.toLowerCase()] ?? 'event';
export const isWatchKind = (k: string | null | undefined): k is string => !!k && WATCH_KINDS.some(([key]) => key === k.toLowerCase());

export const FALLBACK_INSTRUMENTS = ['Fermi GBM', 'Swift BAT', 'SVOM', 'Einstein Probe WXT', 'IceCube', 'LIGO-Virgo-KAGRA', 'CHIME', 'MAXI', 'Konus-Wind', 'CALET'];

// Position precision choices, in degrees (0 = has a position, null = any).
export const PRECISION: [string, number | null][] = [['Any (or none)', null], ['Has a position', 0], ['Better than 10°', 10], ['Better than 1°', 1], ['Better than 10′', 1 / 6], ['Better than 1′', 1 / 60]];
export const precisionValue = (f: WatchFilter): number | null => (f.maxErrorDeg != null ? f.maxErrorDeg : f.requirePosition ? 0 : null);

// Digests go out on the hour in UTC. Each choice is shown as the viewer's local time of that UTC hour, so
// half-hour time zones (IST is UTC+5:30) see the real time, e.g. 8:30, not a rounded 8:00.
const localMinutes = (h: number) => { const d = new Date(); d.setUTCHours(h, 0, 0, 0); return d.getHours() * 60 + d.getMinutes(); };
export const localTimeOfUtcHour = (h: number) => { const d = new Date(); d.setUTCHours(h, 0, 0, 0); return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); };
export const UTC_HOURS_BY_LOCAL = Array.from({ length: 24 }, (_, h) => h).sort((a, b) => localMinutes(a) - localMinutes(b));
const defaultUtcHour = () => { const d = new Date(); d.setHours(8, 0, 0, 0); return d.getUTCHours(); };

export function suggestName(f: WatchFilter): string {
  const what = f.kinds?.length ? f.kinds.map(kindText).join(' + ') : 'All events';
  const from = f.instruments?.length ? ` from ${f.instruments.join(', ')}` : '';
  return `${what}${from}`.slice(0, 80);
}

export const emptyDraft = (prefill: Partial<WatchDraft> = {}): WatchDraft =>
  ({ name: '', text: '', filter: {}, mode: 'instant', utcHour: defaultUtcHour(), ...prefill });

export const draftFromRule = (r: WatchRule): WatchDraft =>
  ({ id: r.id, name: r.name, text: r.text ?? '', filter: r.filter ?? {}, mode: r.mode, utcHour: r.digest_hour });

/** fetch() with the Clerk session token; throws the server's error message. */
export function useWatchApi() {
  const { isSignedIn, getToken } = useAuth();
  return useCallback(async (url: string, init?: RequestInit) => {
    const token = isSignedIn ? await getToken() : null;
    const res = await fetch(url, { ...init, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(init?.headers ?? {}) } });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error || `Request failed (${res.status})`);
    return body;
  }, [isSignedIn, getToken]);
}

/** Instrument names the events API knows ("Fermi" alone is dropped: it is a prefix of GBM / LAT). */
export function useInstruments() {
  const [list, setList] = useState<string[]>(FALLBACK_INSTRUMENTS);
  useEffect(() => {
    fetch(API_ENDPOINTS.eventFilters).then((r) => r.json()).then((b) => {
      const names = (b?.sourceNames ?? []).filter((n: string) => n !== 'Fermi');
      if (names.length) setList(names);
    }).catch(() => {});
  }, []);
  return list;
}

/** Turn a draft into the body the API expects (drops undefined filter keys, fills a default name). */
export function ruleBody(d: WatchDraft) {
  const filter = Object.fromEntries(Object.entries(d.filter).filter(([, v]) => v !== undefined)) as WatchFilter;
  return { name: (d.name.trim() || suggestName(filter)).slice(0, 80), text: d.text.trim() || null, filter, mode: d.mode, digestHour: d.utcHour };
}
