import React, { useState } from 'react';
import { type AnswerSentence, type AskSource, baseKey, circularUrl, digestLinkLabel, isCatalogEntry, linkTarget, opensInPopup, sourceLabel } from '@novatrace/lib/askCosmos';
import {
  AnswerFindings, AnswerPara, AnswerPart, AnswerPartLabel, CiteCard, CiteChip, CiteWrap, Link, Mono, Sentence, SummaryText,
} from '@novatrace/styled_pages/AskPage.styled';

const PART_LABEL: Record<string, string> = { findings: 'Findings', context: 'Context', details: 'Details' };
const PART_ORDER = ['summary', 'findings', 'context', 'details'] as const;

/* The cited summary. While Claude streams, `draft` blocks render as they arrive; once the
 * backend has checked citations, `answer` (whole sentences, each with its circulars)
 * replaces the draft. Hovering a chip highlights its source card, and the reverse. */

interface Props {
  draft: { text: string; cites: string[] }[];
  answer: AnswerSentence[] | null;
  sources: Record<string, AskSource>;
  hoverKey: string | null;
  onHover: (key: string | null) => void;
  onOpen: (key: string) => void;
}

export default function AskSummary({ draft, answer, sources, hoverKey, onHover, onOpen }: Props) {
  const parts = answer ?? draft.map((d) => ({ text: d.text, cites: d.cites, absence: false }));
  const line = (p: AnswerSentence | (typeof parts)[number], i: number) => (
    <React.Fragment key={i}>
      <Sentence $highlight={!!hoverKey && p.cites.includes(hoverKey)} $absence={p.absence}>{p.text}</Sentence>
      {p.cites.map((key, j) => (
        <Cite key={key} sourceKey={key} source={sources[key]} first={j === 0}
          active={hoverKey === key} onHover={onHover} onOpen={onOpen} />
      ))}
      {answer ? ' ' : ''}
    </React.Fragment>
  );
  // A sectioned answer (summary → findings → context, or summary → details): the page's own "Summary" heading sits
  // above it, so the summary part has no label of its own; the others get a small label and findings are a list.
  if (answer?.some((a) => a.section)) {
    const groups = PART_ORDER.map((section) => {
      const rows = answer.filter((a) => (a.section ?? 'summary') === section);
      const paras = [...new Set(rows.map((a) => a.para ?? 0))].map((n) => rows.filter((a) => (a.para ?? 0) === n));
      return { section, paras };
    }).filter((g) => g.paras.length);
    return (
      <SummaryText>
        {groups.map(({ section, paras }) => (
          <AnswerPart key={section} $lead={section === 'summary'}>
            {section !== 'summary' && <AnswerPartLabel>{PART_LABEL[section]}</AnswerPartLabel>}
            {section === 'findings' ? (
              <AnswerFindings>{paras.map((p, i) => <li key={i}>{p.map(line)}</li>)}</AnswerFindings>
            ) : paras.map((p, i) => <AnswerPara key={i} $lead={section === 'summary'}>{p.map(line)}</AnswerPara>)}
          </AnswerPart>
        ))}
      </SummaryText>
    );
  }
  return <SummaryText>{parts.map(line)}</SummaryText>;
}

function Cite({ sourceKey, source, first, active, onHover, onOpen }: {
  sourceKey: string; source?: AskSource; first: boolean; active: boolean; onHover: (k: string | null) => void;
  onOpen: (k: string) => void;
}) {
  const popup = opensInPopup(sourceKey);
  // Circulars open in the popup; the notice digest links to its event page.
  const openPopup = (e: React.MouseEvent) => { if (popup) { e.preventDefault(); onOpen(baseKey(sourceKey)); } };
  const [open, setOpen] = useState(false);
  const n = source?.n ?? sourceKey.replace(/^GCN-/, '');
  const full = sourceLabel({ key: sourceKey, n });
  // After the first chip in a sentence, GCN chips show the bare number to save space.
  const label = first || !full.startsWith('GCN ') ? full : n;
  return (
    <CiteWrap
      onMouseEnter={() => { setOpen(true); onHover(sourceKey); }}
      onMouseLeave={() => { setOpen(false); onHover(null); }}
    >
      <CiteChip $active={active} href={source ? circularUrl(source) : undefined} {...(source ? linkTarget(circularUrl(source)) : {})} onClick={openPopup}
        onFocus={() => onHover(sourceKey)} onBlur={() => onHover(null)}>
        {label}
      </CiteChip>
      {open && source && (
        <CiteCard role="tooltip">
          <span style={{ display: 'flex', gap: 8 }}>
            <Mono style={{ color: 'var(--accent-text)' }}>{full}</Mono>
            <Mono style={{ color: 'var(--text-muted)' }}>{source.date}</Mono>
          </span>
          <span style={{ fontSize: 13.5, fontWeight: 500, color: 'var(--text-body)' }}>{source.subject}</span>
          {isCatalogEntry(sourceKey) && source.snippet && (
            <span style={{ fontSize: 12.5, lineHeight: 1.5, color: 'var(--text-secondary)', whiteSpace: 'pre-line' }}>{source.snippet}</span>
          )}
          <Link href={circularUrl(source)} {...linkTarget(circularUrl(source))} onClick={openPopup}>
            {popup ? (source.archive ? 'Open circular (archive text)' : 'Open circular') : digestLinkLabel(source)}
          </Link>
        </CiteCard>
      )}
    </CiteWrap>
  );
}
