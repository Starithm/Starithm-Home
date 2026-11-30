import styled from 'styled-components';

/* Form controls shared by pages and dialogs: choice chips, inputs, buttons, a panel, small text.
 * First drawn for the gold-set page (GoldSet.styled re-exports them); also used by the email-alert
 * (watch) form, its dialog and the Manage account tab. Tokens only (CLAUDE.md). */

export const Choices = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
`;

export const Choice = styled.button<{ $on?: boolean }>`
  min-height: 40px;
  padding: 0 16px;
  border-radius: 8px;
  border: 1px solid ${(p) => (p.$on ? 'var(--primary)' : 'var(--line-control)')};
  background: ${(p) => (p.$on ? 'var(--accent-surface)' : 'transparent')};
  color: ${(p) => (p.$on ? 'var(--text-body)' : 'var(--text-secondary)')};
  font: inherit;
  cursor: pointer;
  &:hover { border-color: var(--line-hover); }
  &:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }
`;

export const controlCss = `
  min-height: 38px;
  padding: 0 10px;
  border-radius: 6px;
  border: 1px solid var(--line-control);
  background: var(--surface-sunken);
  color: var(--text-body);
  font-family: var(--font-mono);
  font-size: 13px;
  min-width: 0;
  &:focus { outline: none; border-color: var(--primary); }
  &::placeholder { color: var(--text-placeholder); }
`;

export const Input = styled.input`${controlCss}`;
export const Select = styled.select`${controlCss} padding: 0 6px;`;
export const TextArea = styled.textarea`
  ${controlCss}
  padding: 10px;
  min-height: 72px;
  resize: vertical;
`;

export const LinkButton = styled.button`
  min-height: 36px;
  padding: 0 12px;
  border-radius: 6px;
  border: 1px dashed var(--accent-border);
  background: transparent;
  color: var(--accent-text);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
  &:hover { border-color: var(--primary); }
`;

export const QuietButton = styled.button`
  min-height: 36px;
  padding: 0 10px;
  border: 0;
  background: transparent;
  color: var(--text-muted);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
  &:hover { color: var(--text-body); }
`;

export const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
`;

export const Primary = styled.button`
  min-height: 44px;
  padding: 0 22px;
  border: 0;
  border-radius: 8px;
  background: var(--primary);
  color: var(--primary-foreground);
  font: inherit;
  font-weight: 700;
  cursor: pointer;
  &:disabled { opacity: 0.5; cursor: default; }
  &:focus-visible { outline: 2px solid var(--accent-text); outline-offset: 2px; }
`;

export const Secondary = styled.button`
  min-height: 44px;
  padding: 0 18px;
  border-radius: 8px;
  border: 1px solid var(--line-control);
  background: transparent;
  color: var(--text-secondary);
  font: inherit;
  cursor: pointer;
  &:hover:not(:disabled) { border-color: var(--line-hover); }
  &:disabled { opacity: 0.45; cursor: default; }
`;

export const Error = styled.p`
  margin: 0;
  color: var(--starithm-selective-yellow);
  font-size: 14px;
`;

export const Panel = styled.section`
  padding: 24px;
  border: 1px solid var(--line-hairline);
  border-radius: 10px;
  background: var(--surface);
  display: flex;
  flex-direction: column;
  gap: 14px;
  max-width: 720px;
`;

export const CheckRow = styled.label`
  display: flex;
  align-items: flex-start;
  gap: 10px;
  color: var(--text-secondary);
  font-size: 14px;
  & input { margin-top: 3px; width: 18px; height: 18px; accent-color: var(--primary); }
`;

export const Muted = styled.span`
  color: var(--text-muted);
`;
