import { useState } from 'react';
import styled from 'styled-components';
import { Share2, Check, Copy, Send } from 'lucide-react';

/* "Share" for blog posts and, as an icon, each post of the event feed (the event page has its own Copy link / Share button). The installed app has no address bar, so there is no
   other way to pass a page on. Uses the phone's share sheet when there is one (Android, iOS,
   most mobile browsers), else copies the link. The URL is the page's own canonical address. */

const Btn = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-left: auto;
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid var(--line-control);
  background: transparent;
  color: var(--text-secondary);
  font-family: var(--font-mono);
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
  &:hover { border-color: var(--line-hover); color: var(--text-body); }
`;

const IconBtn = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 40px;
  min-height: 40px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;
  &:hover { background: var(--surface); color: var(--text-body); }
  &:focus-visible { outline: 2px solid var(--accent-text); outline-offset: 2px; }
`;

interface Props {
  title: string;
  /** 'icon': a bare paper-plane icon with no label (the feed's action row). */
  variant?: 'pill' | 'icon';
  /** Defaults to the current page without its query string and hash. */
  url?: string;
  className?: string;
}

export function ShareButton({ title, url, className, variant = 'pill' }: Props) {
  const [copied, setCopied] = useState(false);
  const href = url ?? `${window.location.origin}${window.location.pathname}`;
  // The share sheet on touch devices (phones, the installed app); a desktop copies, as the event page does.
  const canShare = !!navigator.share && !!window.matchMedia?.('(pointer: coarse)').matches;

  const share = async (ev: React.MouseEvent) => {
    ev.stopPropagation();
    if (canShare) {
      try { await navigator.share({ title, url: href }); return; }
      catch (e) { if ((e as Error).name === 'AbortError') return; } // closed the sheet; anything else: copy instead
    }
    try {
      await navigator.clipboard.writeText(href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* no clipboard (insecure context): nothing more to try */ }
  };

  if (variant === 'icon') return (
    <IconBtn type="button" onClick={share} className={className} aria-label={copied ? 'Link copied' : `Share ${title}`} title={copied ? 'Link copied' : 'Share'}>
      {copied ? <Check size={22} strokeWidth={1.8} /> : <Send size={22} strokeWidth={1.8} />}
    </IconBtn>
  );

  return (
    <Btn type="button" onClick={share} className={className} aria-label="Share this page">
      {copied ? <Check size={13} /> : canShare ? <Share2 size={13} /> : <Copy size={13} />}
      {copied ? 'Link copied' : canShare ? 'Share' : 'Copy link'}
    </Btn>
  );
}
