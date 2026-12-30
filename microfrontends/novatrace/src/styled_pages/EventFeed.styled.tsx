import styled from 'styled-components';

/* PWA event feed (installed app, phone width only). Tokens only; the kind colour comes
   from kindColor() and is passed in, like KindChip in EventsTable.styled.tsx. */

export const Feed = styled.div`
  width: 100%;
  align-self: stretch;
  border-top: 1px solid var(--line-subtle);
`;

export const DayLabel = styled.div`
  font-family: var(--font-mono);
  font-size: 10.5px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--text-faint);
  padding: 14px 16px 4px;
`;

export const Post = styled.article`
  padding: 12px 16px 14px;
  border-bottom: 1px solid var(--line-hairline);
  cursor: pointer;
  &:active { background: var(--surface); }
`;

export const PostHead = styled.div`
  display: flex;
  gap: 10px;
  align-items: center;
`;

export const Avatar = styled.div<{ $color: string }>`
  width: 34px;
  height: 34px;
  flex: none;
  border-radius: 50%;
  overflow: hidden;
  /* Holds the kind picture (KindAvatar); the ring keeps the kind colour as a hint. */
  box-shadow: 0 0 0 1px ${p => `${p.$color}55`};
`;

/* Kind avatar with up to two observer bubbles overlapping its lower right, like a collab post. */
export const AvatarStack = styled.div`
  position: relative;
  flex: none;
  display: flex;
  align-items: flex-end;
  align-self: flex-start;
  & > :nth-child(n + 2) { margin-left: -12px; }
  & > :nth-child(2) { margin-bottom: -4px; }
`;

export const Mini = styled.span`
  width: 22px;
  height: 22px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-family: var(--font-mono);
  font-size: 8.5px;
  font-weight: 600;
  color: var(--text-secondary);
  background: var(--surface-raised);
  border: 2px solid var(--background);
`;

export const With = styled.div`
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--text-faint);
  margin-top: 1px;
  /* Wraps (who observed is the point of the line); FeedPost already caps it at two names + "N more". */
  overflow-wrap: anywhere;
`;

export const Name = styled.div`
  font-family: var(--font-mono);
  font-weight: 600;
  font-size: 13.5px;
  color: var(--text-body);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const Byline = styled.div`
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--text-muted);
  margin-top: 1px;
  /* Wraps rather than cutting: beside the Follow pill a long instrument ("Einstein Probe WXT") lost the
     age and time (user, 30 Dec). */
  overflow-wrap: anywhere;
`;

export const Tags = styled.div`
  display: flex;
  gap: 5px;
  flex-wrap: wrap;
  margin-top: 9px;
`;

/* $good: violet accent (Well-localised). $hot: brand yellow (Active follow-up), so the two read apart. */
export const Tag = styled.span<{ $good?: boolean; $hot?: boolean }>`
  font-family: var(--font-mono);
  font-size: 10.5px;
  padding: 2px 7px;
  border-radius: 999px;
  border: 1px solid ${p => (p.$hot ? 'color-mix(in srgb, var(--starithm-selective-yellow) 45%, transparent)'
    : p.$good ? 'var(--accent-border)' : 'var(--line-control)')};
  color: ${p => (p.$hot ? 'var(--starithm-selective-yellow)' : p.$good ? 'var(--accent-text)' : 'var(--text-secondary)')};
  white-space: nowrap;
`;

export const Headline = styled.p`
  font-family: var(--font-prose);
  font-size: 15px;
  line-height: 1.4;
  color: var(--text-body);
  margin: 8px 0;
`;

/* The survey picture is years old: say so on the image, so nobody reads it as the sky at the trigger. */
export const SkyWrap = styled.figure`
  position: relative;
  margin: 0 0 9px;
`;

export const SkyNote = styled.figcaption`
  font-family: var(--font-note);
  position: absolute;
  left: 8px;
  bottom: 8px;
  padding: 2px 7px;
  border-radius: 6px;
  font-size: 10px;
  color: var(--text-secondary);
  background: color-mix(in srgb, var(--background) 72%, transparent);
  pointer-events: none;
`;

export const Sky = styled.img`
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  object-fit: cover;
  border-radius: 10px;
  border: 1px solid var(--line-subtle);
  background: var(--surface-sunken);
`;

export const Update = styled.div`
  font-family: var(--font-prose);
  font-size: 12.5px;
  line-height: 1.45;
  color: var(--text-secondary);
  border-left: 2px solid var(--line-dialog);
  padding: 2px 0 2px 9px;
  margin-bottom: 9px;
`;

export const UpdateHead = styled.span`
  display: block;
  font-family: var(--font-mono);
  font-size: 10.5px;
  color: var(--text-faint);
  margin-bottom: 2px;
`;

/* The action row under a post: circulars, notices, share … save (design option B, 2026-12-30).
   Icon buttons are 40 px square; the negative margin lines the first icon up with the text above. */
export const Actions = styled.div`
  display: flex;
  align-items: center;
  gap: 2px;
  margin: 2px -8px -6px;
`;

export const Act = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 40px;
  padding: 0 8px;
  font-family: var(--font-mono);
  font-size: 13px;
  color: var(--text-body);
  white-space: nowrap;
  & > svg { color: var(--text-secondary); flex: none; }
`;

export const ActSpacer = styled.span`
  flex: 1;
`;

export const Quiet = styled.div`
  padding: 8px 16px 10px;
  border-bottom: 1px solid var(--line-hairline);
`;

export const QuietHead = styled.div`
  display: flex;
  justify-content: space-between;
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--text-muted);
  margin-bottom: 4px;
`;

export const QuietToggle = styled.button`
  background: none;
  border: 0;
  padding: 0;
  font: inherit;
  color: var(--accent-text);
  cursor: pointer;
`;

export const QuietRow = styled.a`
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 5px 0;
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--text-secondary);
  text-decoration: none;
`;

export const Dot = styled.span<{ $color: string }>`
  width: 7px;
  height: 7px;
  flex: none;
  border-radius: 50%;
  background: ${p => p.$color};
`;

export const Faint = styled.span`
  color: var(--text-faint);
`;

export const Right = styled.span`
  margin-left: auto;
  color: var(--text-faint);
  font-size: 11px;
`;

export const Empty = styled.div`
  font-family: var(--font-prose);
  color: var(--text-muted);
  padding: 32px 16px;
  text-align: center;
`;

/* "Also seen as …": the other records of the same burst (feed groups them into one post). */
export const Also = styled.div`
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--text-faint);
  margin-top: 1px;
  a { color: var(--text-muted); text-decoration: none; }
  a:hover { color: var(--accent-text); }
`;

/* Grouped / every record switch above the feed. */
export const ViewBar = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 16px;
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--text-faint);
  border-bottom: 1px solid var(--line-subtle);
`;
