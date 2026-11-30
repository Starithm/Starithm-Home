import styled from 'styled-components';

/* Evren watch page (/novatrace/watch). Page shell and controls come from GoldSet.styled
 * (Root, Main, Panel, Choice, Input, buttons); only the shapes below are new. Tokens only. */

export const Fields = styled.div`
  display: flex;
  flex-direction: column;
  gap: 20px;
`;

export const Field = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

export const FieldName = styled.div`
  font-size: 14px;
  font-weight: 700;
  color: var(--text-body);
`;

export const Inline = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  color: var(--text-secondary);
  & > input { flex: 1 1 260px; }
`;

export const List = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-width: 720px;
`;

// Name and details on the left, actions pinned top-right on every card (a long description wraps
// inside its column instead of pushing the actions to a new row).
export const RuleCard = styled.div<{ $paused?: boolean }>`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: start;
  gap: 12px;
  padding: 16px 20px;
  border: 1px solid var(--line-hairline);
  border-radius: 10px;
  background: var(--surface);
  opacity: ${(p) => (p.$paused ? 0.7 : 1)};
`;

export const RuleMain = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
`;

export const RuleName = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 700;
  color: var(--text-body);
`;

export const RuleDesc = styled.div`
  color: var(--text-secondary);
  font-size: 14px;
`;

export const Badge = styled.span`
  padding: 2px 8px;
  border: 1px solid var(--line-control);
  border-radius: 999px;
  font-size: 12px;
  font-weight: 400;
  color: var(--text-muted);
`;

export const RuleActions = styled.div`
  display: flex;
  gap: 4px;
  @media (max-width: 560px) { grid-column: 1 / -1; }
`;
