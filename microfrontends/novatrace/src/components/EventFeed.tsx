import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Event } from '@shared/types';
import { kindColor, kindKey, kindLabel } from '@shared/utils/eventColors';
import { KindAvatar, hasKindPicture } from './KindAvatar';
import { getTimeAgo } from '../utils/duration';
import { posErrorRadius, formatSeparation } from '../utils/sky';
import { useSkyCutout } from '../lib/skyCutouts';
import {
  Feed, DayLabel, Post, PostHead, Avatar, AvatarStack, Mini, Name, Byline, With, Tags, Tag, Headline, Sky, Update, UpdateHead,
  Actions, Act, ActSpacer, Quiet, QuietHead, QuietToggle, QuietRow, Dot, Faint, Right, Empty, Also, ViewBar, SkyWrap, SkyNote,
} from '../styled_pages/EventFeed.styled';
import { circularLabel } from '../utils/observations';
import { ScrollText, RadioTower } from 'lucide-react';
import { ShareButton } from '@shared/components/ShareButton';
import { FollowButton, SaveButton } from '@shared/components/events/EventActions';

/* The event list as a feed at phone width (browser and installed app); the desktop keeps
   EventsTable (?table shows it on a phone). An event gets a post when it has a circular, or a headline and a
   position under 10′; the rest of the day's events are "quiet triggers", one line each.
   Same events and order as the table: newest trigger first, grouped by UTC day. */

const WELL_LOCALISED_DEG = 10 / 60; // the same cut as the AlertComparison watch rule
const QUIET_SHOWN = 3;
const ACTIVE_MIN_CIRCULARS = 6;      // "more than 5"
const ACTIVE_WITHIN_MS = 72 * 3600e3; // and a circular in the last 3 days

/* Two letters for an observer bubble: "MASTER-Tunka" → MT, "SVOM/C-GFT" → CG, "TNG" → TN. */
const initials = (name: string) => {
  const base = name.split('/').pop() || name;
  const w = base.split(/[^A-Za-z0-9]+/).filter(Boolean);
  return (w.length > 1 ? w[0][0] + w[1][0] : base.replace(/[^A-Za-z0-9]/g, '').slice(0, 2)).toUpperCase();
};
const sameInstrument = (a: string, b: string) => {
  // 'Fermi Gamma-ray Burst Monitor (GBM)' = 'Fermi GBM': drop a bracketed abbreviation before comparing.
  const k = (x: string) => x.toLowerCase().replace(/\s*\([^)]*\)\s*$/, '').replace(/[^a-z0-9]/g, '').replace('gammarayburstmonitor', 'gbm');
  return k(a) === k(b);
};


const errOf = (e: Event): number | null => e.bestPosition?.errDeg ?? posErrorRadius(e.posErrorDeg);
const nameOf = (e: Event) => e.name || e.canonicalId || e.id;
const utcTime = (iso: string) => new Date(iso).toISOString().slice(11, 16);
const firstSentence = (s: string) => {
  const m = s.match(/^.*?[.!?](\s|$)/);
  return (m ? m[0] : s).trim();
};

function dayLabel(day: string): string {
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
  const d = new Date(`${day}T00:00:00Z`);
  const dm = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  if (day === today) return `Today · ${dm}`;
  if (day === yesterday) return `Yesterday · ${dm}`;
  return `${d.toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' })} · ${dm}`;
}

const isPost = (e: Event) => {
  if (e.circularCount === undefined) return true; // an API without the feed fields: no way to tell, so show all
  const err = errOf(e);
  return (e.circularCount ?? 0) > 0 || (!!e.headline && err != null && err > 0 && err < WELL_LOCALISED_DEG);
};

interface Props {
  events: Event[];
  hrefFor: (e: Event) => string;
  /** The list is still being fetched: say so instead of "No events match". */
  loading?: boolean;
  /** The Saved page: every event as a post, in the given order (newest saved first), with no day
   *  headings, no grouping and no "quiet triggers" fold. */
  plain?: boolean;
  /** Shown when the list is empty (default: "No events match these filters."). */
  empty?: string;
}

/* Back from an event lands on the card that was opened (2026-12-24): the card's id is kept for this tab,
   the record opens inside the app (no page reload, so the list comes back from cache), and the feed
   scrolls to that card when it renders again. */
const LAST_OPENED = 'novatrace:feed:lastOpened';
const idOf = (e: Event) => e.canonicalId || e.id;
function useOpenRecord() {
  const navigate = useNavigate();
  return (e: Event, href: string) => {
    try { sessionStorage.setItem(LAST_OPENED, idOf(e)); } catch { /* private mode */ }
    navigate(href);
  };
}
const lastOpened = () => { try { return sessionStorage.getItem(LAST_OPENED); } catch { return null; } };

/* One burst seen by several instruments is several records sharing a cross-match group (GRB 261218D:
   Fermi GBM + SVOM + Konus). Grouped, the feed shows it once: the record with the most circulars
   leads (then a GRB-style name, then the smallest error), the rest are named under it. */
interface Item { e: Event; also: Event[] }
const leadScore = (e: Event) => [(e.circularCount ?? 0), e.name ? 1 : 0, -(errOf(e) ?? 1e9)];
const better = (a: Event, b: Event) => {
  const x = leadScore(a), y = leadScore(b);
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
};
function groupItems(events: Event[], grouped: boolean): Item[] {
  if (!grouped) return events.map(e => ({ e, also: [] }));
  const byGroup = new Map<string, Event[]>();
  const out: (Item | string)[] = [];
  for (const e of events) {
    const g = e.matchGroup;
    if (!g) { out.push({ e, also: [] }); continue; }
    if (!byGroup.has(g)) { byGroup.set(g, []); out.push(g); }
    byGroup.get(g)!.push(e);
  }
  return out.map(x => {
    if (typeof x !== 'string') return x;
    const members = byGroup.get(x)!;
    const lead = members.reduce((a, b) => (better(b, a) ? b : a));
    return { e: lead, also: members.filter(m => m !== lead) };
  });
}

const GROUP_PREF = 'starithm.feed.grouped';

export function EventFeed({ events, hrefFor, loading, plain, empty }: Props) {
  const [grouped, setGrouped] = useState(() => {
    try { return localStorage.getItem(GROUP_PREF) !== '0'; } catch { return true; }
  });
  const toggle = () => setGrouped(g => {
    try { localStorage.setItem(GROUP_PREF, g ? '0' : '1'); } catch { /* private mode */ }
    return !g;
  });

  const { days, folded } = useMemo(() => {
    const sorted = [...events].sort((a, b) => new Date(b.t0 || 0).getTime() - new Date(a.t0 || 0).getTime());
    const items = groupItems(sorted, grouped);
    const out: { day: string; posts: Item[]; quiet: Event[] }[] = [];
    for (const it of items) {
      const e = it.e;
      const day = e.t0 ? new Date(e.t0).toISOString().slice(0, 10) : 'unknown';
      let g = out[out.length - 1];
      if (!g || g.day !== day) out.push((g = { day, posts: [], quiet: [] }));
      if (isPost(e) || it.also.some(isPost)) g.posts.push(it); else g.quiet.push(e);
    }
    return { days: out, folded: events.length - items.length };
  }, [events, grouped]);

  useEffect(() => {
    const id = lastOpened();
    if (!id || !events.length) return;
    const el = document.querySelector(`[data-event-id="${CSS.escape(id)}"]`);
    if (!el) return;
    try { sessionStorage.removeItem(LAST_OPENED); } catch { /* private mode */ }
    requestAnimationFrame(() => el.scrollIntoView({ block: 'center' }));
  }, [days, events.length]);

  if (!events.length) return <Feed><Empty>{loading ? 'Loading events…' : (empty ?? 'No events match these filters.')}</Empty></Feed>;
  if (plain) return <Feed>{events.map(e => <FeedPost key={idOf(e)} e={e} also={[]} hrefFor={hrefFor} />)}</Feed>;

  const hasGroups = events.some(e => e.matchGroup);
  return (
    <Feed>
      {hasGroups && (
        <ViewBar>
          <span>{grouped ? (folded > 0 ? `One post per burst · ${folded} record${folded === 1 ? '' : 's'} folded in` : 'One post per burst') : 'Every record'}</span>
          <QuietToggle onClick={toggle}>{grouped ? 'show every record' : 'group by burst'}</QuietToggle>
        </ViewBar>
      )}
      {days.map(g => (
        (g.posts.length + g.quiet.length > 0) && <section key={g.day}>
          <DayLabel>{g.day === 'unknown' ? 'No trigger time' : dayLabel(g.day)}</DayLabel>
          {g.quiet.length > 0 && <QuietBlock events={g.quiet} hrefFor={hrefFor} />}
          {g.posts.map(it => <FeedPost key={it.e.canonicalId || it.e.id} e={it.e} also={it.also} hrefFor={hrefFor} />)}
        </section>
      ))}
    </Feed>
  );
}

function QuietBlock({ events, hrefFor }: { events: Event[]; hrefFor: (e: Event) => string }) {
  const open = useOpenRecord();
  // Opened from beyond the first few: come back expanded, so the row is there to scroll to.
  const [all, setAll] = useState(() => { const id = lastOpened(); return !!id && events.slice(QUIET_SHOWN).some(e => idOf(e) === id); });
  const shown = all ? events : events.slice(0, QUIET_SHOWN);
  return (
    <Quiet>
      <QuietHead>
        <span>Quiet triggers · {events.length}</span>
        {events.length > QUIET_SHOWN && (
          <QuietToggle onClick={() => setAll(a => !a)}>{all ? 'show fewer' : 'show all'}</QuietToggle>
        )}
      </QuietHead>
      {shown.map(e => {
        const err = errOf(e);
        return (
          <QuietRow key={idOf(e)} data-event-id={idOf(e)} href={hrefFor(e)} onClick={ev => { ev.preventDefault(); open(e, hrefFor(e)); }}>
            <Dot $color={kindColor(e.alertKind)} />
            {nameOf(e)}
            <Faint>{e.sourceName ? `${e.sourceName.replace(/^Fermi /, '')} · ` : ''}{err != null ? `± ${formatSeparation(err)}` : 'no position'}</Faint>
            <Right>{e.t0 ? utcTime(e.t0) : ''}</Right>
          </QuietRow>
        );
      })}
    </Quiet>
  );
}

function FeedPost({ e, also, hrefFor }: { e: Event; also: Event[]; hrefFor: (e: Event) => string }) {
  const href = hrefFor(e);
  const open = useOpenRecord();
  const err = errOf(e);
  const ra = e.bestPosition?.raDeg ?? e.raDeg;
  const dec = e.bestPosition?.decDeg ?? e.decDeg;
  const well = err != null && err > 0 && err < WELL_LOCALISED_DEG;
  const { cutout, onError } = useSkyCutout(well ? ra : null, well ? dec : null, err);
  const colour = kindColor(e.alertKind);
  const lc = e.latestCircular;
  const text = e.headline || (lc ? firstSentence(lc.summary) : null);
  const n = e.circularCount ?? 0;
  const others = (e.observers ?? []).filter(o => !e.sourceName || !sameInstrument(o, e.sourceName));
  const active = n >= ACTIVE_MIN_CIRCULARS && !!lc && Date.now() - new Date(lc.date).getTime() < ACTIVE_WITHIN_MS;
  const kindTag = !hasKindPicture(kindKey(e.alertKind));

  return (
    <Post data-event-id={idOf(e)} onClick={() => open(e, href)}>
      <PostHead>
        <AvatarStack>
          <Avatar $color={colour}><KindAvatar kind={kindKey(e.alertKind)} label={kindLabel(e.alertKind)} /></Avatar>
          {others.slice(0, 2).map(o => <Mini key={o} title={o}>{initials(o)}</Mini>)}
        </AvatarStack>
        <div style={{ minWidth: 0, flex: 1 }}>
          <Name>{nameOf(e)}</Name>
          <Byline>
            {e.sourceName || '—'}
            {e.t0 && ` · ${getTimeAgo(new Date(e.t0))} · ${utcTime(e.t0)} UTC`}
          </Byline>
          {others.length > 0 && (
            <With>with {others.slice(0, 2).join(', ')}{others.length > 2 ? ` + ${others.length - 2} more` : ''}</With>
          )}
          {also.length > 0 && (
            <Also>
              also seen as{' '}
              {also.map((a, i) => (
                <span key={a.canonicalId || a.id}>
                  {i > 0 && ', '}
                  <a href={hrefFor(a)} onClick={ev => { ev.stopPropagation(); ev.preventDefault(); open(a, hrefFor(a)); }}>
                    {a.sourceName ? `${a.sourceName.replace(/^Fermi /, '')} ` : ''}{nameOf(a)}
                  </a>
                </span>
              ))}
            </Also>
          )}
        </div>
        {idOf(e) && <FollowButton canonicalId={idOf(e)} name={nameOf(e)} small />}
      </PostHead>
      {(well || active || kindTag) && (
        <Tags>
          {active && <Tag $hot>↗ Active follow-up</Tag>}
          {well && <Tag $good>◎ Well-localised</Tag>}
          {kindTag && <Tag>{kindLabel(e.alertKind)}</Tag>}
        </Tags>
      )}
      {text && <Headline>{text}</Headline>}
      {cutout && (
        <SkyWrap>
          <Sky src={cutout.src} alt={cutout.caption} loading="lazy" onError={onError} />
          <SkyNote>Archive image of this position · {cutout.credit.replace(/ via .*$/, '')}</SkyNote>
        </SkyWrap>
      )}
      {lc && e.headline && (
        <Update>
          <UpdateHead>{circularLabel(lc.key)} · {getTimeAgo(new Date(lc.date))}</UpdateHead>
          {firstSentence(lc.summary)}
        </Update>
      )}
      {/* Like a social post's like / comment / share / save row, with counts in words (option B: a new
          platform, so "7 circulars" rather than a bare 7). The counts open the post like the rest of it. */}
      <Actions>
        {e.circularCount !== undefined && <Act title="GCN Circulars about this event"><ScrollText size={22} strokeWidth={1.8} />{n} circular{n === 1 ? '' : 's'}</Act>}
        {e.noticeCount !== undefined && <Act title="Machine notices (GCN / instrument alerts)"><RadioTower size={22} strokeWidth={1.8} />{e.noticeCount} notice{e.noticeCount === 1 ? '' : 's'}</Act>}
        <ShareButton variant="icon" title={nameOf(e)} url={`${window.location.origin}${href}`} />
        <ActSpacer />
        {idOf(e) && <SaveButton canonicalId={idOf(e)} />}
      </Actions>
    </Post>
  );
}
