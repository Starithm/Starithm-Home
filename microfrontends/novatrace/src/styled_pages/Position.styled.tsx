import styled from 'styled-components';

/* Position page (/novatrace/position): what Starithm holds at a sky position around a time. Tokens only
 * (CLAUDE.md). Layout from the gold-set page (Root, Main, H1); controls from shared/components/ui/controls. */

export { Root, Main, H1, Lead } from './GoldSet.styled';
export { Choices, Choice, Input, Actions, Primary, Secondary, Muted } from '@shared/components/ui/controls';

export const From = styled.div`
  font-size: 12px;
  color: var(--text-muted);
  a { color: var(--starithm-link); text-decoration: none; }
`;

export const Coords = styled.div`
  font-size: 14px;
  color: var(--text-secondary);
  span { color: var(--text-muted); }
`;

export const Chips = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
`;

export const Chip = styled.span`
  font-size: 12px;
  padding: 6px 10px;
  border: 1px solid var(--line-control);
  border-radius: 6px;
  background: var(--surface);
  color: var(--text-secondary);
`;

export const ChipButton = styled.button`
  font: inherit;
  font-size: 12px;
  padding: 6px 10px;
  border: 1px dashed var(--accent-border);
  border-radius: 6px;
  background: transparent;
  color: var(--accent-text);
  cursor: pointer;
  &:hover { border-color: var(--primary); }
`;

export const Editor = styled.div`
  display: grid;
  gap: 14px;
  padding: 16px;
  border: 1px solid var(--line-subtle);
  border-radius: 8px;
  background: var(--surface-raised);
  label { display: block; font-size: 12px; color: var(--text-muted); margin-bottom: 6px; }
`;

export const Verdict = styled.p<{ $none?: boolean }>`
  margin: 0;
  padding: 14px 16px;
  border-radius: 8px;
  background: var(--surface-raised);
  border-left: 3px solid ${(p) => (p.$none ? 'var(--text-faint)' : 'var(--starithm-nebula-teal)')};
  font-family: var(--font-prose);
  font-size: 15px;
  line-height: 1.5;
  color: var(--text-body);
  max-width: var(--measure);
`;

export const H2 = styled.h2`
  margin: 8px 0 0;
  font-size: 13px;
  font-weight: 500;
  letter-spacing: .05em;
  text-transform: uppercase;
  color: var(--text-muted);
`;

export const List = styled.div`
  display: grid;
  gap: 10px;
`;

export const Card = styled.div`
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 4px 14px;
  padding: 14px 16px;
  border: 1px solid var(--line-hairline);
  border-radius: 8px;
  background: var(--surface);
  @media (max-width: 560px) { grid-template-columns: 1fr; }
`;

export const Name = styled.div`
  font-size: 16px;
  color: var(--text-body);
  a { color: var(--text-body); text-decoration: none; border-bottom: 1px solid var(--accent-border); }
  a:hover { border-bottom-color: var(--primary); }
`;

export const Kind = styled.span<{ $color: string }>`
  font-size: 11px;
  margin-right: 8px;
  color: ${(p) => p.$color};
  text-transform: uppercase;
`;

export const Meta = styled.div`
  grid-column: 1 / -1;
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--text-muted);
  em { font-style: normal; color: var(--text-secondary); }
  a { color: var(--starithm-link); text-decoration: none; }
`;

export const Badge = styled.span<{ $in?: boolean }>`
  align-self: start;
  justify-self: start;
  font-size: 11.5px;
  padding: 3px 8px;
  border-radius: 999px;
  white-space: nowrap;
  color: ${(p) => (p.$in ? 'var(--starithm-nebula-teal)' : 'var(--text-muted)')};
  border: 1px solid ${(p) => (p.$in ? 'var(--starithm-nebula-teal)' : 'var(--line-control)')};
`;

export const Note = styled.p`
  margin: 8px 0 0;
  padding-top: 14px;
  border-top: 1px solid var(--line-hairline);
  font-family: var(--font-prose);
  font-size: 13px;
  line-height: 1.6;
  color: var(--text-muted);
  max-width: var(--measure);
  a { color: var(--starithm-link); text-decoration: none; }
`;

export const Coarse = styled.details`
  summary { cursor: pointer; font-size: 13px; color: var(--text-muted); padding: 4px 0 10px; }
  summary:hover { color: var(--text-secondary); }
`;

export const Buttons = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
`;
