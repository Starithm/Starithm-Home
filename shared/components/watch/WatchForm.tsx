import React, { useEffect, useRef, useState } from 'react';
import { API_ENDPOINTS } from '@shared/lib/config';
import * as C from '@shared/components/ui/controls';
import * as S from './Watch.styled';
import {
  PRECISION, UTC_HOURS_BY_LOCAL, WATCH_KINDS, localTimeOfUtcHour, precisionValue, ruleBody, suggestName,
  useInstruments, useWatchApi, type WatchDraft, type WatchFilter,
} from './watch';

/* The alert form. The filter is plain fields; a sentence only suggests them (same parser as search).
 * `autoSuggest` runs that once on open, for a nudge that brings the visitor's own words (Ask Evren). */
export function WatchForm({ initial, autoSuggest, onSaved, onCancel }: {
  initial: WatchDraft; autoSuggest?: boolean; onSaved: () => void; onCancel: () => void;
}) {
  const api = useWatchApi();
  const instruments = useInstruments();
  const [draft, setDraft] = useState<WatchDraft>(initial);
  const [hint, setHint] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const suggested = useRef(false);
  // The words box is a fallback: the choices below are the form. Open when the alert came with words.
  const [describeOpen, setDescribeOpen] = useState(!!initial.text.trim());

  const setFilter = (patch: Partial<WatchFilter>) => setDraft((d) => ({ ...d, filter: { ...d.filter, ...patch } }));
  const toggle = (key: 'kinds' | 'instruments', v: string) => setDraft((d) => {
    const cur = d.filter[key] ?? [];
    const next = cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v];
    return { ...d, filter: { ...d.filter, [key]: next.length ? next : undefined } };
  });
  const setPrecision = (v: number | null) => setFilter({ requirePosition: v === 0 ? true : undefined, maxErrorDeg: v && v > 0 ? v : undefined });

  const suggest = async (text = draft.text) => {
    if (!text.trim()) return;
    setBusy(true); setError(null); setHint('Reading your words, a few seconds…');
    try {
      const b = await api(API_ENDPOINTS.watchParse, { method: 'POST', body: JSON.stringify({ text }) });
      if (b.filter) { setDraft((d) => ({ ...d, filter: { ...d.filter, ...b.filter } })); setHint('Filled in from your words: check the choices below before saving.'); }
      else setHint(b.error ?? 'Could not read that; pick the choices below instead.');
    } catch (e) { setHint((e as Error).message); }
    finally { setBusy(false); }
  };
  useEffect(() => {
    if (autoSuggest && !suggested.current && initial.text.trim()) { suggested.current = true; suggest(initial.text); }
  }, [autoSuggest]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      await api(draft.id ? API_ENDPOINTS.watchRule(draft.id) : API_ENDPOINTS.watch, { method: 'POST', body: JSON.stringify({ rule: ruleBody(draft) }) });
      onSaved();
    } catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  };

  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return (
    <form onSubmit={save} aria-label={draft.id ? 'Edit alert' : 'New alert'}>
      <S.Fields>
        {describeOpen ? (
          <S.Field>
            <S.FieldName>Describe it in words <C.Muted>(we'll fill in the choices below)</C.Muted></S.FieldName>
            <S.Inline>
              <C.Input value={draft.text} maxLength={300} placeholder="e.g. Swift gamma-ray bursts with a position" aria-label="Describe the alert in words"
                onChange={(e) => setDraft({ ...draft, text: e.target.value })}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); suggest(); } }} />
              <C.Secondary type="button" onClick={() => suggest()} disabled={busy || !draft.text.trim()}>{busy ? 'Filling in…' : 'Fill in choices'}</C.Secondary>
            </S.Inline>
            {hint && <C.Muted role="status">{hint}</C.Muted>}
          </S.Field>
        ) : (
          <div><C.LinkButton type="button" onClick={() => setDescribeOpen(true)}>Or describe it in words</C.LinkButton></div>
        )}

        <S.Field>
          <S.FieldName>Kind of event <C.Muted>(none = all)</C.Muted></S.FieldName>
          <C.Choices>
            {WATCH_KINDS.map(([k, label]) => (
              <C.Choice key={k} type="button" $on={!!draft.filter.kinds?.includes(k)} aria-pressed={!!draft.filter.kinds?.includes(k)} onClick={() => toggle('kinds', k)}>{label}</C.Choice>
            ))}
          </C.Choices>
        </S.Field>

        <S.Field>
          <S.FieldName>Instrument <C.Muted>(none = any)</C.Muted></S.FieldName>
          <C.Choices>
            {instruments.map((n) => (
              <C.Choice key={n} type="button" $on={!!draft.filter.instruments?.includes(n)} aria-pressed={!!draft.filter.instruments?.includes(n)} onClick={() => toggle('instruments', n)}>{n}</C.Choice>
            ))}
          </C.Choices>
        </S.Field>

        <S.Field>
          <S.FieldName>Sky position</S.FieldName>
          <C.Choices>
            {PRECISION.map(([label, v]) => (
              <C.Choice key={label} type="button" $on={precisionValue(draft.filter) === v} aria-pressed={precisionValue(draft.filter) === v} onClick={() => setPrecision(v)}>{label}</C.Choice>
            ))}
          </C.Choices>
        </S.Field>

        <C.CheckRow>
          <input type="checkbox" checked={!!draft.filter.hasOptical} onChange={(e) => setFilter({ hasOptical: e.target.checked || undefined })} />
          <span>Only events with optical counterpart candidates (Lasair, TNS, BOOM)</span>
        </C.CheckRow>

        <S.Field>
          <S.FieldName>Email me</S.FieldName>
          <C.Choices>
            <C.Choice type="button" $on={draft.mode === 'instant'} aria-pressed={draft.mode === 'instant'} onClick={() => setDraft({ ...draft, mode: 'instant' })}>For each event</C.Choice>
            <C.Choice type="button" $on={draft.mode === 'daily'} aria-pressed={draft.mode === 'daily'} onClick={() => setDraft({ ...draft, mode: 'daily' })}>Once a day</C.Choice>
            {draft.mode === 'daily' && (
              <S.Inline>
                <span>at</span>
                <C.Select value={draft.utcHour} onChange={(e) => setDraft({ ...draft, utcHour: Number(e.target.value) })} aria-label="Digest time">
                  {UTC_HOURS_BY_LOCAL.map((h) => <option key={h} value={h}>{localTimeOfUtcHour(h)}</option>)}
                </C.Select>
                <C.Muted>{tz}</C.Muted>
              </S.Inline>
            )}
          </C.Choices>
        </S.Field>

        <S.Field>
          <S.FieldName>Name</S.FieldName>
          <C.Input value={draft.name} maxLength={80} placeholder={suggestName(draft.filter)} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
        </S.Field>

        {error && <C.Error role="alert">{error}</C.Error>}
        <C.Actions>
          <C.Primary type="submit" disabled={busy}>{draft.id ? 'Save changes' : 'Save alert'}</C.Primary>
          <C.QuietButton type="button" onClick={onCancel}>Cancel</C.QuietButton>
        </C.Actions>
      </S.Fields>
    </form>
  );
}
