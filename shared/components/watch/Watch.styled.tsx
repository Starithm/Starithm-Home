import styled from 'styled-components';
import { thinScrollbar } from '@shared/components/ui/primitives';

/* Email-alert (watch) shapes: form fields, the list of alerts, the nudge card and the dialog.
 * Controls (chips, inputs, buttons) come from shared/components/ui/controls. Tokens only. */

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

// Matches the weight of Clerk's own section titles in Manage account.
export const ManagerTitle = styled.h2`
  margin: 0;
  font-size: 17px;
  font-weight: 700;
  color: var(--text-body);
`;

export const Confirm = styled.div`
  grid-column: 1 / -1;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding-top: 10px;
  border-top: 1px solid var(--line-hairline);
  color: var(--text-secondary);
  font-size: 13px;
  & > span { flex: 1 1 240px; }
`;

export const ManagerHead = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  & p { margin: 0; color: var(--text-secondary); max-width: var(--measure); line-height: 1.5; }
`;

/* ── Nudge: a quiet card under content ("Get an email when…") ─────────────────── */
export const Nudge = styled.aside`
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px 18px;
  border: 1px solid var(--accent-border);
  border-radius: 10px;
  background: var(--accent-surface);
  color: var(--text-body);
  @media (max-width: 560px) { flex-wrap: wrap; }
  & > svg { flex-shrink: 0; color: var(--accent-text); }
`;

export const NudgeText = styled.div`
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
  & strong { font-size: 14px; }
  & span { font-size: 13px; color: var(--text-secondary); }
`;

export const NudgeButton = styled.button`
  flex-shrink: 0;
  min-height: 38px;
  padding: 0 16px;
  border-radius: 8px;
  border: 1px solid var(--primary);
  background: transparent;
  color: var(--accent-text);
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  &:hover { background: var(--primary); color: var(--primary-foreground); }
  &:focus-visible { outline: 2px solid var(--accent-text); outline-offset: 2px; }
`;

export const DismissButton = styled.button`
  flex-shrink: 0;
  width: 28px;
  height: 28px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  &:hover { color: var(--text-body); }
`;

/* ── Dialog ────────────────────────────────────────────────────────────────── */
export const DialogCard = styled.div`
  width: min(640px, 100%);
  max-height: calc(100vh - 80px);
  overflow-y: auto;
  ${thinScrollbar}
  padding: 24px;
  border: 1px solid var(--line-dialog);
  border-radius: 12px;
  background: var(--surface-raised);
  display: flex;
  flex-direction: column;
  gap: 16px;
`;

export const DialogHead = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  & h2 { margin: 0; font-size: 18px; font-weight: 700; color: var(--text-body); }
  & p { margin: 4px 0 0; font-size: 13px; color: var(--text-secondary); line-height: 1.5; }
`;

// The iPhone "Add to Home Screen" steps in the notifications panel.
export const Steps = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  & ol { margin: 0; padding-left: 20px; color: var(--text-secondary); line-height: 1.6; }
  & strong { color: var(--text-body); }
`;

/* Under a rule with push updates on when the account has no device: what to do so they arrive. */
export const DeviceHint = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 6px;
  padding: 8px 10px;
  border-left: 2px solid var(--line-hover);
  color: var(--text-secondary);
  font-size: 13px;
  & > span { flex: 1 1 240px; }
`;
