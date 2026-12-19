import { useMemo, useState } from 'react';
import { Event } from '@shared/types';
import { kindColor, kindKey, kindLabel } from '@shared/utils/eventColors';
import { getTimeAgo } from '../utils/duration';
import { posErrorRadius, formatSeparation } from '../utils/sky';
import { useSkyCutout } from '../lib/skyCutouts';
import {
  Feed, DayLabel, Post, PostHead, Avatar, AvatarStack, Mini, Name, Byline, With, Tags, Tag, Headline, Sky, Update, UpdateHead,
  Meta, Quiet, QuietHead, QuietToggle, QuietRow, Dot, Faint, Right, Empty,
} from '../styled_pages/EventFeed.styled';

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
  const k = (x: string) => x.toLowerCase().replace(/[^a-z0-9]/g, '').replace('gammarayburstmonitor', 'gbm');
  return k(a) === k(b);
};

const AVATAR: Record<string, string> = { grb: 'GRB', gw: 'GW', neutrino: 'ν', xray: 'X', frb: 'FRB' };

const errOf = (e: Event): number | null => e.bestPosition?.errDeg ?? posErrorRadius(e.posErrorDeg);
const nameOf = (e: Event) => e.name || e.canonicalId || e.id;
const utcTime = (iso: string) => new Date(iso).toISOString().slice(11, 16);
const firstSentence = (s: string) => {
  const m = s.match(/^.*?[.!?](\s|$)/);
  return (m ? m[0] : s).trim();
};
const gcnLabel = (key: string) => key.replace(/^GCN-(\d+).*$/, 'GCN $1').replace(/^ATEL-(\d+).*$/i, 'ATel $1');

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
}

export function EventFeed({ events, hrefFor }: Props) {
  const days = useMemo(() => {
    const sorted = [...events].sort((a, b) => new Date(b.t0 || 0).getTime() - new Date(a.t0 || 0).getTime());
    const out: { day: string; posts: Event[]; quiet: Event[] }[] = [];
    for (const e of sorted) {
      const day = e.t0 ? new Date(e.t0).toISOString().slice(0, 10) : 'unknown';
      let g = out[out.length - 1];
      if (!g || g.day !== day) out.push((g = { day, posts: [], quiet: [] }));
      (isPost(e) ? g.posts : g.quiet).push(e);
    }
    return out;
  }, [events]);

  if (!events.length) return <Feed><Empty>No events match these filters.</Empty></Feed>;

  return (
    <Feed>
      {days.map(g => (
        (g.posts.length + g.quiet.length > 0) && <section key={g.day}>
          <DayLabel>{g.day === 'unknown' ? 'No trigger time' : dayLabel(g.day)}</DayLabel>
          {g.quiet.length > 0 && <QuietBlock events={g.quiet} hrefFor={hrefFor} />}
          {g.posts.map(e => <FeedPost key={e.canonicalId || e.id} e={e} href={hrefFor(e)} />)}
        </section>
      ))}
    </Feed>
  );
}

function QuietBlock({ events, hrefFor }: { events: Event[]; hrefFor: (e: Event) => string }) {
  const [all, setAll] = useState(false);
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
          <QuietRow key={e.canonicalId || e.id} href={hrefFor(e)}>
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

function FeedPost({ e, href }: { e: Event; href: string }) {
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
  const kindTag = !AVATAR[kindKey(e.alertKind)];

  return (
    <Post onClick={() => { window.location.href = href; }}>
      <PostHead>
        <AvatarStack>
          <Avatar $color={colour}>{AVATAR[kindKey(e.alertKind)] ?? kindLabel(e.alertKind).slice(0, 3).toUpperCase()}</Avatar>
          {others.slice(0, 2).map(o => <Mini key={o} title={o}>{initials(o)}</Mini>)}
        </AvatarStack>
        <div style={{ minWidth: 0 }}>
          <Name>{nameOf(e)}</Name>
          <Byline>
            {e.sourceName || '—'}
            {e.t0 && ` · ${utcTime(e.t0)} UTC · ${getTimeAgo(new Date(e.t0))}`}
          </Byline>
          {others.length > 0 && (
            <With>with {others.slice(0, 2).join(', ')}{others.length > 2 ? ` + ${others.length - 2} more` : ''}</With>
          )}
        </div>
      </PostHead>
      {(well || active || kindTag) && (
        <Tags>
          {active && <Tag $good>↗ Active follow-up</Tag>}
          {well && <Tag $good>◎ Well-localised</Tag>}
          {kindTag && <Tag>{kindLabel(e.alertKind)}</Tag>}
        </Tags>
      )}
      {text && <Headline>{text}</Headline>}
      {cutout && <Sky src={cutout.src} alt={cutout.caption} loading="lazy" onError={onError} />}
      {lc && e.headline && (
        <Update>
          <UpdateHead>{gcnLabel(lc.key)} · {getTimeAgo(new Date(lc.date))}</UpdateHead>
          {firstSentence(lc.summary)}
        </Update>
      )}
      <Meta>
        {e.circularCount !== undefined && <span>{n} circular{n === 1 ? '' : 's'}</span>}
        {e.noticeCount !== undefined && <span>{e.noticeCount} notice{e.noticeCount === 1 ? '' : 's'}</span>}
        {err != null && <span>± {formatSeparation(err)}</span>}
        <span>Open ›</span>
      </Meta>
    </Post>
  );
}
