import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { WatchNudge } from '@shared/components/watch/WatchNudge';
import { isWatchKind, kindSingular } from '@shared/components/watch/watch';
import { useAuth, useClerk } from '@clerk/react';
import { ThumbsDown, ThumbsUp } from 'lucide-react';
import { Navbar } from '@novatrace/components/Navbar';
import AskSummary from '@novatrace/components/AskSummary';
import AskSources from '@novatrace/components/AskSources';
import { EventsInvolved, FactSheet } from '@novatrace/components/AskContext';
import { AskAfterglow } from '@novatrace/components/AskAfterglow';
import { CircularDetailModal } from '@novatrace/components/CircularDetailModal';
import { saveReturnUrl } from '@shared/lib/auth';
import { ASK_ASSISTANT, ASSISTANT_NAME } from '@shared/lib/config';
import {
  type AnswerSentence, type AskEvent, type AskEventFacts, type AskKind, type AskSource, type AskStep, type PhotometryPoint,
  EXAMPLE_QUESTIONS, anonAskedCount, eventLabel, fetchCircular, opensInPopup, anonId, noteAnonAsked, sendFeedback, streamAsk,
} from '@novatrace/lib/askCosmos';
import * as S from '@novatrace/styled_pages/AskPage.styled';
import { CONTACT_EMAIL } from '@shared/lib/contact';

/* Ask Evren: the question box and its answer page. Replaces the old keyword event search at
 * /novatrace/search (the question lives in ?q=). Requirements: NovaTrace
 * docs/search/ask-cosmos-requirements.md; design: Claude Design direction 1a. */

const STEPS: { step: AskStep; label: string }[] = [
  { step: 'understanding', label: 'Understanding your question…' },
  { step: 'searching', label: 'Searching circulars…' },
  { step: 'found', label: 'Ranking sources…' },
  { step: 'writing', label: 'Writing summary…' },
  { step: 'checking', label: 'Checking citations…' },
];

interface State {
  phase: 'idle' | 'working' | 'done' | 'limited' | 'error';
  steps: Partial<Record<AskStep, string>>;
  sources: AskSource[] | null;
  degraded: boolean;
  // Degraded answers: the backend keeps retrying semantic search. `upgrade` = it came back (ask
  // again for the full answer); `ended` = the stream closed, so the retry is over either way.
  upgrade: boolean;
  ended: boolean;
  event: AskEventFacts | null;
  photometry: PhotometryPoint[] | null;
  events: (AskEventFacts & { sources: number })[] | null;
  draft: { text: string; cites: string[] }[];
  answer: AnswerSentence[] | null;
  kind: AskKind | null;
  message: string | null;
  tip: { text: string; href: string; label: string } | null;
  searchId: string | null;
  check: { sentences: number; circulars: number } | null;
  ms: number | null;
  // The answer on screen before this question, restored if the server refuses it (limits).
  prev?: State;
}

const EMPTY: State = {
  phase: 'idle', steps: {}, sources: null, degraded: false, upgrade: false, ended: false, event: null, photometry: null, events: null, draft: [],
  answer: null, kind: null, message: null, tip: null, searchId: null, check: null, ms: null,
};

type Action = { type: 'start' } | { type: 'ended' } | { type: 'event'; e: AskEvent };

function reduce(s: State, a: Action): State {
  if (a.type === 'start') return { ...EMPTY, phase: 'working', prev: s.phase === 'done' ? { ...s, prev: undefined } : undefined };
  if (a.type === 'ended') return { ...s, ended: true };
  const e = a.e;
  switch (e.type) {
    case 'status': return { ...s, steps: { ...s.steps, [e.step]: e.text } };
    case 'sources': return { ...s, sources: e.sources, degraded: e.degraded };
    case 'context': return e.mode === 'event' ? { ...s, event: e.event, photometry: e.photometry ?? null } : { ...s, events: e.events };
    case 'text': {
      const draft = [...s.draft];
      draft[e.block] = { text: (draft[e.block]?.text ?? '') + e.text, cites: draft[e.block]?.cites ?? [] };
      return { ...s, draft };
    }
    case 'citation': {
      const draft = [...s.draft];
      const b = draft[e.block] ?? { text: '', cites: [] };
      draft[e.block] = { ...b, cites: b.cites.includes(e.key) ? b.cites : [...b.cites, e.key] };
      return { ...s, draft };
    }
    case 'done': return {
      ...s, phase: 'done', kind: e.kind, message: e.message ?? null, tip: e.tip ?? null, searchId: e.searchId,
      answer: e.answer, check: e.check, ms: e.ms,
    };
    // Refused before answering: put the previous answer back (the gate says it stays).
    case 'limited': return s.prev ? { ...s.prev, prev: undefined } : { ...s, phase: 'limited', kind: 'limited', message: e.message };
    case 'error': return { ...s, phase: 'error', kind: 'error', message: e.message };
    case 'upgrade': return { ...s, upgrade: true };
  }
}

function readQuery(): { q: string; mock: string | null } {
  const p = new URLSearchParams(window.location.search);
  return { q: p.get('q') ?? '', mock: import.meta.env.DEV ? p.get('mock') : null };
}

export default function AskPage() {
  const { getToken, isSignedIn, isLoaded } = useAuth();
  const { openSignIn } = useClerk();
  const initial = useMemo(readQuery, []);
  const [input, setInput] = useState(initial.q);
  const [asked, setAsked] = useState(initial.q);
  const [state, dispatch] = useReducer(reduce, EMPTY);
  const [hoverKey, setHoverKey] = useState<string | null>(null);
  const [gate, setGate] = useState<string | null>(null);
  const [tab, setTab] = useState<'answer' | 'sources' | 'events'>('answer');
  const abort = useRef<AbortController | null>(null);
  // The circular popup (same component as the circular archive). ↑/↓ step through the sources.
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [openAlert, setOpenAlert] = useState<any | null>(null);
  const [popupView, setPopupView] = useState<'parsed' | 'raw'>('raw');

  const run = useCallback(async (question: string) => {
    const q = question.trim();
    if (!q) return;
    // One free question per browser; the backend enforces it too, this just avoids a round trip.
    if (!isSignedIn && !initial.mock && anonAskedCount() >= 1 && state.phase !== 'idle') {
      setGate(q);
      // The URL is where sign-in returns to: put the held question in it, or the page comes back
      // with the previous question, asks that again, and what the visitor typed is lost.
      const url = new URL(window.location.href);
      url.searchParams.set('q', q);
      window.history.replaceState(null, '', url);
      return;
    }
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setAsked(q);
    setTab('answer');
    const url = new URL(window.location.href);
    url.searchParams.set('q', q);
    window.history.replaceState(null, '', url);
    dispatch({ type: 'start' });
    const token = isSignedIn ? await getToken() : null;
    // Only an answered question uses the free one, as on the backend: a search that found nothing
    // is our gap, not the visitor's question.
    let answered = false;
    try {
      await streamAsk(q, { token, anonId: isSignedIn ? null : anonId(), signal: controller.signal, mock: initial.mock },
        (e) => {
          if (e.type === 'limited' && e.reason === 'sign_in') setGate(q);
          // A degraded answer isn't the visitor's question either: they're offered the full one.
          if (e.type === 'done' && e.answer.length > 0 && e.kind !== 'degraded') answered = true;
          dispatch({ type: 'event', e });
        });
      if (!controller.signal.aborted) dispatch({ type: 'ended' });
      if (!isSignedIn && !initial.mock && answered) noteAnonAsked();
    } catch (err) {
      if (!controller.signal.aborted) dispatch({ type: 'event', e: { type: 'error', message: `${ASSISTANT_NAME} could not answer right now. Please try again.` } });
    }
  }, [getToken, isSignedIn, initial.mock, state.phase]);

  // The question in the URL is asked once Clerk has restored the session. On a reload the
  // first render has no session yet, so asking at mount went out anonymous and a signed-in
  // user whose browser had used its free question got the sign-in gate.
  const askedInitial = useRef(false);
  useEffect(() => {
    if (!isLoaded || askedInitial.current) return;
    askedInitial.current = true;
    if (initial.q) run(initial.q);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded]);
  useEffect(() => () => abort.current?.abort(), []);

  // Signed in while the gate was open (e.g. in another tab): close it and ask.
  useEffect(() => {
    if (isSignedIn && gate) { const q = gate; setGate(null); run(q); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSignedIn]);

  const popupKeys = useMemo(() => (state.sources ?? []).map((s) => s.key).filter(opensInPopup), [state.sources]);
  const openIndex = openKey ? popupKeys.indexOf(openKey) : -1;
  const stepPopup = useCallback((dir: -1 | 1) => {
    const next = popupKeys[openIndex + dir];
    if (next) setOpenKey(next);
  }, [popupKeys, openIndex]);

  useEffect(() => {
    if (!openKey) { setOpenAlert(null); return; }
    let live = true;
    // Seed the popup with what the source card already knows, so it never shows an empty date.
    const src = (state.sources ?? []).find((x) => x.key === openKey);
    const seed = { alertKey: openKey, date: src?.date, event: src?.eventName ?? undefined, data: { subject: src?.subject } };
    setOpenAlert({ ...seed, data: { ...seed.data, raw: 'Loading…' } });
    setPopupView('raw');
    fetchCircular(openKey).then((a) => {
      if (!live) return;
      if (!a) { setOpenAlert({ ...seed, data: { ...seed.data, raw: 'This circular could not be loaded. Please try again shortly.' } }); return; }
      setOpenAlert(a);
      // Measurements first when the circular has been extracted; archive circulars are text only.
      const m = a?.data?.measurements;
      setPopupView(!a.archive && m && Object.keys(m).length ? 'parsed' : 'raw');
    });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openKey]);

  useEffect(() => {
    if (!openKey) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenKey(null);
      else if (e.key === 'ArrowUp') { e.preventDefault(); stepPopup(-1); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); stepPopup(1); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openKey, stepPopup]);

  // Events involved = the events behind what the answer actually cites, once it is checked. While
  // streaming, the backend's list (events of all sources) is shown; it can include events that
  // merely share words with the question (e.g. 2025 GW candidates for a 2017 BNS question).
  // An answer that found nothing: it opens by saying what the documents don't contain ("No document
  // mentions S230612cc …"), or nothing in it is cited. It still shows, with the help-build invitation
  // in place of the thumbs.
  const foundNothing = !!state.answer && state.answer.length > 0
    && (state.answer[0].absence || state.answer.every((a) => a.cites.length === 0));
  const citedEvents = useMemo(() => {
    if (!state.answer || !state.events) return state.events;
    const cited = new Set(state.answer.flatMap((a) => a.cites));
    // A cited time-window list ("GRBs in the last 2 days") is about all of its events.
    if ([...cited].some((k) => k.startsWith('EVENTS-'))) return state.events;
    const ids = new Set((state.sources ?? []).filter((s) => cited.has(s.key) && s.event).map((s) => s.event as string));
    return state.events.filter((e) => ids.has(e.canonicalId));
  }, [state.answer, state.events, state.sources]);

  const sourcesByKey = useMemo(
    () => Object.fromEntries((state.sources ?? []).map((s) => [s.key, s])), [state.sources]);
  const eventCount = new Set((state.sources ?? []).map((s) => s.event).filter(Boolean)).size;
  const countText = state.sources ? `${state.sources.length} circulars · ${eventCount} event${eventCount === 1 ? '' : 's'}` : '';

  const submit = (e: React.FormEvent) => { e.preventDefault(); run(input); };
  const signIn = () => { saveReturnUrl(); openSignIn({ forceRedirectUrl: window.location.href }); };

  if (state.phase === 'idle' && !asked) {
    return (
      <S.AskPageRoot>
        <Navbar />
        <S.Idle>
          <S.IdleTitle>{ASK_ASSISTANT}</S.IdleTitle>
          <S.IdleNote>Gamma-ray bursts, gravitational-wave events, neutrino alerts and X-ray transients.</S.IdleNote>
          <AskBar value={input} onChange={setInput} onSubmit={submit} large autoFocus />
          <S.SectionLabel>Try asking</S.SectionLabel>
          <S.Chips>
            {EXAMPLE_QUESTIONS.map((x) => (
              <S.ExampleChip key={x.q} onClick={() => { setInput(x.q); run(x.q); }}>
                {x.q}<S.KindTag>{x.kind}</S.KindTag>
              </S.ExampleChip>
            ))}
          </S.Chips>
          <S.IdleNote>Covers 45,000 GCN Circulars (1997 to today) and recent ATels. Answers cite every circular they use.</S.IdleNote>
        </S.Idle>
      </S.AskPageRoot>
    );
  }

  const working = state.phase === 'working';
  const outOfScope = state.phase === 'done' && (state.kind === 'out_of_scope' || (state.sources?.length ?? 0) === 0);
  const badge = state.event ? `Event question → ${eventLabel(state.event, true)}`
    : state.phase === 'done' && !outOfScope ? 'Topic question' : null;

  return (
    <S.AskPageRoot>
      <Navbar />
      <S.QuestionHeader>
        <S.PageTitle>{ASK_ASSISTANT}</S.PageTitle>
        <AskBar value={input} onChange={setInput} onSubmit={submit} disabled={working} />
        <S.MetaRow>
          {badge && <S.Badge>{badge}</S.Badge>}
          {state.check && state.ms != null && (state.sources?.length ?? 0) > 0 && (
            <span>{countText} · {state.check.circulars} cited · {(state.ms / 1000).toFixed(1)} s</span>
          )}
        </S.MetaRow>
      </S.QuestionHeader>

      {!outOfScope && state.phase !== 'limited' && (
        <S.MobileTabs role="tablist">
          <S.MobileTab $active={tab === 'answer'} onClick={() => setTab('answer')}>Answer</S.MobileTab>
          <S.MobileTab $active={tab === 'sources'} onClick={() => setTab('sources')}>Sources {state.sources?.length ?? ''}</S.MobileTab>
          {(!!state.event || !!citedEvents?.length) && (
            <S.MobileTab $active={tab === 'events'} onClick={() => setTab('events')}>Events {state.event ? 1 : citedEvents?.length}</S.MobileTab>
          )}
        </S.MobileTabs>
      )}

      <S.Body>
        <S.AnswerColumn>
          {(state.degraded || state.kind === 'degraded') && (state.upgrade ? (
            <S.Notice $tone="info">
              Semantic search is back. The full answer can now include circulars that use different words.
              <S.SmallButton $primary onClick={() => run(asked)} style={{ marginLeft: 'auto', whiteSpace: 'nowrap', flexShrink: 0 }}>Get the full answer</S.SmallButton>
            </S.Notice>
          ) : (
            <S.Notice $tone="warn">
              {state.phase !== 'done'
                ? 'Semantic search is unavailable right now. Showing keyword and exact-name matches only, so circulars that use different words may be missing.'
                : state.ended
                  ? 'Semantic search is still unavailable, so this answer uses keyword and exact-name matches only. Please try again in a few minutes.'
                  : "Semantic search is unavailable right now, so this answer uses keyword and exact-name matches only. We're retrying in the background and will tell you here when the full answer is ready."}
              {state.ended && <S.SmallButton onClick={() => run(asked)} style={{ marginLeft: 'auto' }}>Retry</S.SmallButton>}
            </S.Notice>
          ))}

          {(state.phase === 'error' || (state.phase === 'limited' && !gate)) && (
            <S.Notice $tone="warn">{state.message}</S.Notice>
          )}

          {outOfScope ? (
            <NoAnswer message={state.message} searchId={state.searchId} signedIn={!!isSignedIn} onSignIn={signIn}
              getToken={() => (isSignedIn ? getToken() : Promise.resolve(null))}
              onAsk={(q) => { setInput(q); run(q); }} />
          ) : state.phase !== 'error' && state.phase !== 'limited' && (
            <S.MobileOnly $show={tab === 'answer'}>
              <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <S.SectionHead>
                  <S.SectionLabel>Summary</S.SectionLabel>
                  {state.check ? (
                    <S.CheckedLine>Citations checked · {state.check.sentences} sentences · {state.check.circulars} circulars</S.CheckedLine>
                  ) : state.steps.writing ? <S.CheckedLine>Writing…</S.CheckedLine> : null}
                </S.SectionHead>
                <S.AiNote>
                  AI-generated summary, written by a language model from the circulars cited below. Check the
                  sources before relying on it: it can miss a later correction or retraction.
                </S.AiNote>
                {state.draft.length === 0 && !state.answer ? (
                  <WorkingSteps steps={state.steps} done={state.phase === 'done'} />
                ) : (
                  <AskSummary draft={state.draft} answer={state.answer} sources={sourcesByKey}
                    hoverKey={hoverKey} onHover={setHoverKey} onOpen={setOpenKey} />
                )}
                {state.draft.length > 0 && working && <WorkingSteps steps={state.steps} done={false} compact />}
              </section>

              {/* A candidate question ("potential QPO", "not yet studied"): Evren gives a shortlist from our records; the
                  researcher's own assistant, with the MCP server and web search, can look wider. */}
              {state.phase === 'done' && state.tip && (
                <S.Notice $tone="info">
                  <span>{state.tip.text} <S.Link href={state.tip.href}>{state.tip.label}</S.Link></span>
                </S.Notice>
              )}

              {state.phase === 'done' && foundNothing ? (
                <HelpBuild searchId={state.searchId} signedIn={!!isSignedIn} onSignIn={signIn}
                  getToken={() => (isSignedIn ? getToken() : Promise.resolve(null))} />
              ) : state.phase === 'done' && state.searchId && (
                <Feedback searchId={state.searchId} getToken={() => (isSignedIn ? getToken() : Promise.resolve(null))} />
              )}

              {/* After an answer: offer an alert for what they asked about, set up on this page. */}
              {state.phase === 'done' && !foundNothing && (state.event && isWatchKind(state.event.kind) ? (
                <WatchNudge where="ask"
                  title={`Get an email when the next ${kindSingular(state.event.kind)} arrives`}
                  detail="Free. One email per event or a daily digest, with a link to stop it in every email."
                  prefill={{ filter: { kinds: [state.event.kind.toLowerCase()] } }} />
              ) : (
                <WatchNudge where="ask"
                  title="Get an email when new events like this arrive"
                  detail="We'll turn your question into an alert; check the choices before saving."
                  prefill={{ text: asked.slice(0, 300) }} autoSuggest />
              ))}
              {state.phase === 'done' && (
                <S.SectionNote>Every sentence cites its circulars; uncited claims are removed before the answer is shown.</S.SectionNote>
              )}
              {state.phase === 'done' && (
                // Where answers come from, said once on every answer, so "what are your sources?" is answered by the page.
                // Keep in step with novatrace_microservice/service/ask-about.ts.
                <S.SectionNote>
                  Evren answers only from Starithm's records: GCN Notices, GCN Circulars and ATels, with values from the
                  Swift GRB table, the Fermi GBM burst catalogue, GWTC and IceCat-1. It does not search the open web. It
                  looks up each event's papers in NASA ADS and cites them; values published only in papers are read for
                  some events so far, so one can still be missing.
                </S.SectionNote>
              )}
            </S.MobileOnly>
          )}

          {!outOfScope && state.phase !== 'error' && state.phase !== 'limited' && (!!state.event || !!citedEvents?.length) && (
            // Below the summary on desktop; on mobile, shown on both the Answer and Events tabs.
            <S.MobileOnly $show={tab === 'answer' || tab === 'events'}>
              {state.event && <FactSheet event={state.event} />}
              {state.event && !!state.photometry?.length && <AskAfterglow points={state.photometry} kind={state.event.kind} onOpen={setOpenKey} />}
              {!state.event && citedEvents && <EventsInvolved events={citedEvents} />}
            </S.MobileOnly>
          )}
        </S.AnswerColumn>

        {!outOfScope && state.phase !== 'error' && state.phase !== 'limited' && (
          <S.Rail $hiddenOnMobile={tab !== 'sources'}>
            <AskSources sources={state.sources} countText={countText} hoverKey={hoverKey} onHover={setHoverKey} onOpen={setOpenKey} />
          </S.Rail>
        )}
      </S.Body>

      {openKey && openAlert && (
        <CircularDetailModal
          alert={openAlert}
          allAlerts={[openAlert]}
          onClose={() => setOpenKey(null)}
          onSelect={(gcn) => setOpenKey(gcn == null ? null : `GCN-${gcn}`)}
          onStep={stepPopup}
          canPrev={openIndex > 0}
          canNext={openIndex >= 0 && openIndex < popupKeys.length - 1}
          view={popupView}
          onViewChange={setPopupView}
        />
      )}

      {gate && (
        <S.GateBackdrop role="dialog" aria-modal="true" aria-labelledby="gate-title">
          <S.GateCard>
            <S.SectionLabel id="gate-title">Sign in to ask another question</S.SectionLabel>
            <S.SectionNote style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
              Your first question is free. Sign in to ask about “{gate}”. Your current answer stays on this page.
            </S.SectionNote>
            <S.AskButton onClick={signIn}>Sign in</S.AskButton>
            <S.SectionNote>Questions are logged to improve search. <S.Link href="/privacy">Privacy</S.Link></S.SectionNote>
            <S.SmallButton onClick={() => setGate(null)}>Not now</S.SmallButton>
          </S.GateCard>
        </S.GateBackdrop>
      )}
    </S.AskPageRoot>
  );
}

function AskBar({ value, onChange, onSubmit, disabled, large, autoFocus }: {
  value: string; onChange: (v: string) => void; onSubmit: (e: React.FormEvent) => void;
  disabled?: boolean; large?: boolean; autoFocus?: boolean;
}) {
  // A textarea sized to its text, so a long question wraps instead of scrolling out of view.
  // Enter asks; Shift+Enter is a new line.
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  return (
    <S.AskForm $large={large} onSubmit={onSubmit} role="search">
      <S.AskInput ref={ref} rows={1} value={value} onChange={(e) => onChange(e.target.value)} placeholder={ASK_ASSISTANT}
        aria-label={`${ASK_ASSISTANT} a question`} autoFocus={autoFocus} maxLength={500}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            if (!disabled && value.trim()) e.currentTarget.form?.requestSubmit();
          }
        }} />
      <S.AskButton type="submit" disabled={disabled || !value.trim()}>Ask</S.AskButton>
    </S.AskForm>
  );
}

function WorkingSteps({ steps, done, compact }: { steps: Partial<Record<AskStep, string>>; done: boolean; compact?: boolean }) {
  const reached = STEPS.filter((s) => steps[s.step]).length;
  const list = compact ? STEPS.filter((s) => s.step === 'writing' || s.step === 'checking') : STEPS;
  return (
    <S.Steps aria-live="polite">
      {list.map((s) => {
        const i = STEPS.indexOf(s);
        const state = done || i < reached - 1 ? 'done' : i === reached - 1 ? 'active' : 'pending';
        return (
          <S.Step key={s.step} $state={state}>
            <S.StepDot $state={state} />{steps[s.step] ?? s.label}
          </S.Step>
        );
      })}
    </S.Steps>
  );
}

// No answer: say so plainly, keep the reason, and ask what they were looking for. The question is
// already in search_log; a note goes to the same row as thumbs-down feedback.
function NoAnswer({ message, searchId, signedIn, onSignIn, getToken, onAsk }: {
  message: string | null; searchId: string | null; signedIn: boolean; onSignIn: () => void;
  getToken: () => Promise<string | null>; onAsk: (q: string) => void;
}) {
  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: '78ch' }}>
      <S.SectionLabel>No answer this time</S.SectionLabel>
      {message && <S.SectionNote>{message}</S.SectionNote>}
      <HelpBuild searchId={searchId} signedIn={signedIn} onSignIn={onSignIn} getToken={getToken} />
      <S.SectionLabel>Or try</S.SectionLabel>
      <S.Chips>
        {EXAMPLE_QUESTIONS.slice(0, 3).map((x) => (
          <S.ExampleChip key={x.q} onClick={() => onAsk(x.q)}>{x.q}</S.ExampleChip>
        ))}
      </S.Chips>
    </section>
  );
}

// When Evren found nothing — no answer at all, or an answer that only says what the documents don't
// contain — ask what they were looking for, and invite them to shape it while it's early. The note
// goes to the question's search_log row as thumbs-down feedback.
function HelpBuild({ searchId, signedIn, onSignIn, getToken }: {
  searchId: string | null; signedIn: boolean; onSignIn: () => void; getToken: () => Promise<string | null>;
}) {
  const [note, setNote] = useState('');
  const [sent, setSent] = useState(false);
  const send = async () => {
    if (!searchId || !note.trim()) return;
    await sendFeedback(await getToken(), searchId, -1, note.trim());
    setSent(true);
  };
  return (
    <S.HelpBuild>
      <S.HelpBuildTitle>Didn't find what you were looking for?</S.HelpBuildTitle>
      <p style={{ margin: 0 }}>
        We check what people search every day and fix the gaps quickly.{signedIn && " We'll email you when this one is fixed."}
      </p>
      <p style={{ margin: 0 }}>
        Meanwhile, we'd love to know what you want to search for: the questions, the data, the kind of knowledge.
        {' '}{ASSISTANT_NAME} is at an early stage, so this is the best time to shape it. Come help us build it.
      </p>
      {searchId && (sent ? (
        <S.FeedbackRow>Thank you, we've got it.</S.FeedbackRow>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <S.NoteBox placeholder="For example: light curves of GRB 221009A, or every kilonova candidate since 2017" value={note}
            onChange={(e) => setNote(e.target.value)} maxLength={2000} aria-label="What would you like to search for?" />
          <div>
            <S.SmallButton $primary onClick={send} disabled={!note.trim()}>Send</S.SmallButton>
          </div>
        </div>
      ))}
      <S.SectionNote style={{ margin: 0 }}>
        Or email us at <S.Link href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</S.Link>.
      </S.SectionNote>
      {!signedIn && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <S.SectionNote style={{ margin: 0 }}>Sign in and we'll email you when it's fixed. You can ask more questions too.</S.SectionNote>
          <S.SmallButton onClick={onSignIn}>Sign in</S.SmallButton>
        </div>
      )}
    </S.HelpBuild>
  );
}

function Feedback({ searchId, getToken }: { searchId: string; getToken: () => Promise<string | null> }) {
  const [value, setValue] = useState<1 | -1 | null>(null);
  const [note, setNote] = useState('');
  const [sent, setSent] = useState(false);
  const send = async (v: 1 | -1, text?: string) => {
    setValue(v);
    if (v === 1 || text !== undefined) {
      await sendFeedback(await getToken(), searchId, v, text || undefined);
      setSent(true);
    }
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <S.FeedbackRow>
        Was this answer useful?
        <S.ThumbButton $on={value === 1} aria-label="Useful" onClick={() => send(1)} disabled={sent}><ThumbsUp size={14} /></S.ThumbButton>
        <S.ThumbButton $on={value === -1} aria-label="Not useful" onClick={() => setValue(-1)} disabled={sent}><ThumbsDown size={14} /></S.ThumbButton>
        {sent && <span>Thanks, noted.</span>}
      </S.FeedbackRow>
      {value === -1 && !sent && (
        <>
          <S.NoteBox placeholder="What was missing? (optional)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} />
          <div style={{ display: 'flex', gap: 8 }}>
            <S.SmallButton $primary onClick={() => send(-1, note)}>Send</S.SmallButton>
            <S.SmallButton onClick={() => send(-1, '')}>Skip</S.SmallButton>
          </div>
        </>
      )}
    </div>
  );
}
