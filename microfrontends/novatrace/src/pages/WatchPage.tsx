import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth, useClerk } from '@clerk/react';
import { Navbar } from '@novatrace/components/Navbar';
import { saveReturnUrl } from '@shared/lib/auth';
import { API_ENDPOINTS, ASSISTANT_NAME } from '@shared/lib/config';
import * as G from '@novatrace/styled_pages/GoldSet.styled';
import * as S from '@novatrace/styled_pages/Watch.styled';

/* Evren watch (/novatrace/watch): a signed-in researcher saves interests; when a matching event
 * arrives they get an email, one per event or a daily digest. The filter is plain fields; typing a
 * sentence only suggests them. API: novatrace_microservice /api/watch/* (rules live in
 * database_microservice watch_rules, migration 041). */

type Filter = { kinds?: string[]; instruments?: string[]; requirePosition?: boolean; maxErrorDeg?: number; hasOptical?: boolean };
type Rule = {
  id: string; name: string; text: string | null; filter: Filter; mode: 'instant' | 'daily'; digest_hour: number;
  active: boolean; description: string; created_at: string;
};
type Draft = { id?: string; name: string; text: string; filter: Filter; mode: 'instant' | 'daily'; utcHour: number };

// Plural, as categories to follow; the same words as the server's description of a watch
// (database_microservice/watch.ts describeWatchFilter).
const KINDS: [string, string][] = [['grb', 'Gamma-ray bursts'], ['gw', 'Gravitational-wave events'], ['neutrino', 'Neutrino alerts'], ['xray', 'X-ray transients'], ['frb', 'Fast radio bursts']];
const kindText = (k: string) => KINDS.find(([key]) => key === k)?.[1] ?? k;
const FALLBACK_INSTRUMENTS = ['Fermi GBM', 'Swift BAT', 'SVOM', 'Einstein Probe WXT', 'IceCube', 'LIGO-Virgo-KAGRA', 'CHIME', 'MAXI', 'Konus-Wind', 'CALET'];
// Position precision choices, in degrees.
const PRECISION: [string, number | null][] = [['Any (or none)', null], ['Has a position', 0], ['Better than 10°', 10], ['Better than 1°', 1], ['Better than 10′', 1 / 6], ['Better than 1′', 1 / 60]];

// Digests go out on the hour in UTC. Each choice is shown as the viewer's local time of that UTC hour, so
// half-hour time zones (IST is UTC+5:30) see the real time, e.g. 8:30, not a rounded 8:00.
const localTimeOfUtcHour = (h: number) => { const d = new Date(); d.setUTCHours(h, 0, 0, 0); return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); };
const UTC_HOURS_BY_LOCAL = Array.from({ length: 24 }, (_, h) => h).sort((a, b) => {
  const t = (h: number) => { const d = new Date(); d.setUTCHours(h, 0, 0, 0); return d.getHours() * 60 + d.getMinutes(); };
  return t(a) - t(b);
});
// Default: the UTC hour that lands nearest 8 in the morning here.
const defaultUtcHour = () => { const d = new Date(); d.setHours(8, 0, 0, 0); return d.getUTCHours(); };
const emptyDraft = (): Draft => ({ name: '', text: '', filter: {}, mode: 'instant', utcHour: defaultUtcHour() });

function precisionValue(f: Filter): number | null {
  if (f.maxErrorDeg != null) return f.maxErrorDeg;
  return f.requirePosition ? 0 : null;
}

function suggestName(f: Filter): string {
  const what = f.kinds?.length ? f.kinds.map(kindText).join(' + ') : 'All events';
  const from = f.instruments?.length ? ` from ${f.instruments.join(', ')}` : '';
  return `${what}${from}`.slice(0, 80);
}

export default function WatchPage() {
  const { isSignedIn, isLoaded, getToken } = useAuth();
  const { openSignIn } = useClerk();
  const [rules, setRules] = useState<Rule[] | null>(null);
  const [instruments, setInstruments] = useState<string[]>(FALLBACK_INSTRUMENTS);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const api = useCallback(async (url: string, init?: RequestInit) => {
    const token = isSignedIn ? await getToken() : null;
    const res = await fetch(url, { ...init, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(init?.headers ?? {}) } });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error || `Request failed (${res.status})`);
    return body;
  }, [isSignedIn, getToken]);

  const load = useCallback(() => api(API_ENDPOINTS.watch).then((b) => setRules(b.rules ?? [])).catch((e) => setError((e as Error).message)), [api]);

  useEffect(() => {
    fetch(API_ENDPOINTS.eventFilters).then((r) => r.json()).then((b) => {
      const names = (b?.sourceNames ?? []).filter((n: string) => n !== 'Fermi');   // "Fermi" is a prefix of GBM / LAT
      if (names.length) setInstruments(names);
    }).catch(() => {});
  }, []);
  useEffect(() => { if (isLoaded && isSignedIn) load(); }, [isLoaded, isSignedIn]); // eslint-disable-line react-hooks/exhaustive-deps

  const signIn = () => { saveReturnUrl(); openSignIn({ forceRedirectUrl: window.location.href }); };

  const setFilter = (patch: Partial<Filter>) => setDraft((d) => (d ? { ...d, filter: { ...d.filter, ...patch } } : d));
  const toggle = (key: 'kinds' | 'instruments', v: string) => setDraft((d) => {
    if (!d) return d;
    const cur = d.filter[key] ?? [];
    const next = cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v];
    return { ...d, filter: { ...d.filter, [key]: next.length ? next : undefined } };
  });
  const setPrecision = (v: number | null) => setDraft((d) => (d ? {
    ...d, filter: { ...d.filter, requirePosition: v === 0 ? true : undefined, maxErrorDeg: v && v > 0 ? v : undefined },
  } : d));

  const suggest = async () => {
    if (!draft?.text.trim()) return;
    setBusy(true); setHint(null); setError(null);
    try {
      const b = await api(API_ENDPOINTS.watchParse, { method: 'POST', body: JSON.stringify({ text: draft.text }) });
      if (b.filter) { setDraft((d) => (d ? { ...d, filter: { ...d.filter, ...b.filter } } : d)); setHint('Filled in from your words: check the choices below before saving.'); }
      else setHint(b.error ?? 'Could not read that; pick the choices below instead.');
    } catch (e) { setHint((e as Error).message); }
    finally { setBusy(false); }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    const clean: Filter = Object.fromEntries(Object.entries(draft.filter).filter(([, v]) => v !== undefined)) as Filter;
    const rule = {
      name: (draft.name.trim() || suggestName(clean)).slice(0, 80),
      text: draft.text.trim() || null,
      filter: clean,
      mode: draft.mode,
      digestHour: draft.utcHour,
    };
    setBusy(true); setError(null);
    try {
      await api(draft.id ? API_ENDPOINTS.watchRule(draft.id) : API_ENDPOINTS.watch, { method: 'POST', body: JSON.stringify({ rule }) });
      setDraft(null); setHint(null); await load();
    } catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  };

  const setActive = async (r: Rule, active: boolean) => {
    try { await api(API_ENDPOINTS.watchRule(r.id), { method: 'POST', body: JSON.stringify({ rule: { active } }) }); await load(); }
    catch (e) { setError((e as Error).message); }
  };
  const remove = async (r: Rule) => {
    try { await api(API_ENDPOINTS.watchRule(r.id), { method: 'DELETE' }); await load(); }
    catch (e) { setError((e as Error).message); }
  };
  const edit = (r: Rule) => {
    setDraft({ id: r.id, name: r.name, text: r.text ?? '', filter: r.filter ?? {}, mode: r.mode, utcHour: r.digest_hour });
    setHint(null); window.scrollTo({ top: 0 });
  };

  const preview = useMemo(() => (draft ? suggestName(draft.filter) : ''), [draft]);
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;

  return (
    <G.Root>
      <Navbar />
      <G.Main>
        <G.Head>
          <div>
            <G.H1>Watch</G.H1>
            <G.Lead>
              Tell {ASSISTANT_NAME} what you follow, and get an email when a matching event arrives: what happened,
              where, what is known so far, and a link to the full record. One email per event, or one digest a day.
            </G.Lead>
          </div>
          {isSignedIn && !draft && <G.Primary type="button" onClick={() => { setDraft(emptyDraft()); setHint(null); }}>New watch</G.Primary>}
        </G.Head>

        {isLoaded && !isSignedIn && (
          <G.Panel>
            <p>Sign in to save watches. Emails go to the address on your account, and every email has a link to stop it.</p>
            <G.Primary type="button" onClick={signIn}>Sign in</G.Primary>
          </G.Panel>
        )}

        {error && <G.Error role="alert">{error}</G.Error>}

        {draft && (
          <G.Panel as="form" onSubmit={save} aria-label={draft.id ? 'Edit watch' : 'New watch'}>
            <S.Fields>
              <S.Field>
                <S.FieldName>Describe it (optional)</S.FieldName>
                <S.Inline>
                  <G.Input value={draft.text} maxLength={300} placeholder="e.g. Swift gamma-ray bursts with a position"
                    onChange={(e) => setDraft({ ...draft, text: e.target.value })}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); suggest(); } }} />
                  <G.Secondary type="button" onClick={suggest} disabled={busy || !draft.text.trim()}>Suggest</G.Secondary>
                </S.Inline>
                {hint && <G.Muted>{hint}</G.Muted>}
              </S.Field>

              <S.Field>
                <S.FieldName>Kind of event <G.Muted>(none = all)</G.Muted></S.FieldName>
                <G.Choices>
                  {KINDS.map(([k, label]) => (
                    <G.Choice key={k} type="button" $on={!!draft.filter.kinds?.includes(k)} aria-pressed={!!draft.filter.kinds?.includes(k)} onClick={() => toggle('kinds', k)}>{label}</G.Choice>
                  ))}
                </G.Choices>
              </S.Field>

              <S.Field>
                <S.FieldName>Instrument <G.Muted>(none = any)</G.Muted></S.FieldName>
                <G.Choices>
                  {instruments.map((n) => (
                    <G.Choice key={n} type="button" $on={!!draft.filter.instruments?.includes(n)} aria-pressed={!!draft.filter.instruments?.includes(n)} onClick={() => toggle('instruments', n)}>{n}</G.Choice>
                  ))}
                </G.Choices>
              </S.Field>

              <S.Field>
                <S.FieldName>Sky position</S.FieldName>
                <G.Choices>
                  {PRECISION.map(([label, v]) => (
                    <G.Choice key={label} type="button" $on={precisionValue(draft.filter) === v} aria-pressed={precisionValue(draft.filter) === v} onClick={() => setPrecision(v)}>{label}</G.Choice>
                  ))}
                </G.Choices>
              </S.Field>

              <G.CheckRow>
                <input type="checkbox" checked={!!draft.filter.hasOptical} onChange={(e) => setFilter({ hasOptical: e.target.checked || undefined })} />
                <span>Only events with optical counterpart candidates (Lasair, TNS, BOOM)</span>
              </G.CheckRow>

              <S.Field>
                <S.FieldName>Email me</S.FieldName>
                <G.Choices>
                  <G.Choice type="button" $on={draft.mode === 'instant'} aria-pressed={draft.mode === 'instant'} onClick={() => setDraft({ ...draft, mode: 'instant' })}>For each event</G.Choice>
                  <G.Choice type="button" $on={draft.mode === 'daily'} aria-pressed={draft.mode === 'daily'} onClick={() => setDraft({ ...draft, mode: 'daily' })}>Once a day</G.Choice>
                  {draft.mode === 'daily' && (
                    <S.Inline>
                      <span>at</span>
                      <G.Select value={draft.utcHour} onChange={(e) => setDraft({ ...draft, utcHour: Number(e.target.value) })} aria-label="Digest time">
                        {UTC_HOURS_BY_LOCAL.map((h) => <option key={h} value={h}>{localTimeOfUtcHour(h)}</option>)}
                      </G.Select>
                      <G.Muted>{tz}</G.Muted>
                    </S.Inline>
                  )}
                </G.Choices>
              </S.Field>

              <S.Field>
                <S.FieldName>Name</S.FieldName>
                <G.Input value={draft.name} maxLength={80} placeholder={preview} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
              </S.Field>
            </S.Fields>
            <G.Actions>
              <G.Primary type="submit" disabled={busy}>{draft.id ? 'Save changes' : 'Save watch'}</G.Primary>
              <G.QuietButton type="button" onClick={() => { setDraft(null); setHint(null); }}>Cancel</G.QuietButton>
            </G.Actions>
          </G.Panel>
        )}

        {isSignedIn && rules && (
          rules.length === 0 && !draft
            ? <G.Panel><p>No watches yet. Start with one, for example every neutrino alert, or gamma-ray bursts with a position better than 1′.</p></G.Panel>
            : (
              <S.List>
                {rules.map((r) => (
                  <S.RuleCard key={r.id} $paused={!r.active}>
                    <S.RuleMain>
                      <S.RuleName>{r.name}{!r.active && <S.Badge>Paused</S.Badge>}</S.RuleName>
                      {r.description.toLowerCase() !== r.name.toLowerCase() && <S.RuleDesc>{r.description}</S.RuleDesc>}
                      <G.Muted>{r.mode === 'daily' ? `Daily digest at ${localTimeOfUtcHour(r.digest_hour)}` : 'An email for each event'}</G.Muted>
                    </S.RuleMain>
                    <S.RuleActions>
                      <G.QuietButton type="button" onClick={() => setActive(r, !r.active)}>{r.active ? 'Pause' : 'Resume'}</G.QuietButton>
                      <G.QuietButton type="button" onClick={() => edit(r)}>Edit</G.QuietButton>
                      <G.QuietButton type="button" onClick={() => remove(r)}>Delete</G.QuietButton>
                    </S.RuleActions>
                  </S.RuleCard>
                ))}
              </S.List>
            )
        )}

        <G.Muted>
          Notes are machine-written from GCN notices and circulars; check the cited circulars before relying on a value.
          Up to 10 watches per account. Events from before a watch was created are never sent.
        </G.Muted>
      </G.Main>
    </G.Root>
  );
}
