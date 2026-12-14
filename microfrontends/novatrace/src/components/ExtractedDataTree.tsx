import styled from 'styled-components';

/**
 * Everything the extraction stored for one circular (alert.data minus the raw text), as a
 * collapsible tree. The Measurements view shows a curated few fields; this shows them all,
 * including claims, positions and observations, so nothing extracted is hidden.
 */

const SKIP_TOP = new Set(['raw']);

function isEmpty(v: unknown): boolean {
  if (v == null || v === '') return true;
  if (Array.isArray(v)) return v.length === 0;
  if (typeof v === 'object') return Object.keys(v as object).length === 0;
  return false;
}

function label(k: string): string {
  return k.replace(/_/g, ' ');
}

function count(v: unknown): string {
  if (Array.isArray(v)) return `${v.length}`;
  if (v && typeof v === 'object') return `${Object.values(v).filter((x) => !isEmpty(x)).length} fields`;
  return '';
}

function Scalar({ v }: { v: unknown }) {
  if (typeof v === 'boolean') return <Val>{v ? 'yes' : 'no'}</Val>;
  return <Val>{String(v)}</Val>;
}

function Node({ name, value, depth }: { name: string; value: unknown; depth: number }) {
  if (value == null || typeof value !== 'object') {
    return (
      <Row>
        <Key>{name}</Key>
        <Scalar v={value} />
      </Row>
    );
  }
  // A list of scalars reads best on one line.
  if (Array.isArray(value) && value.every((x) => x == null || typeof x !== 'object')) {
    return (
      <Row>
        <Key>{name}</Key>
        <Val>{value.map((x) => String(x)).join(', ')}</Val>
      </Row>
    );
  }
  const entries: [string, unknown][] = Array.isArray(value)
    ? value.map((x, i) => [`${i + 1}`, x])
    : Object.entries(value).filter(([, v]) => !isEmpty(v));
  if (!entries.length) return null;
  return (
    <Group open={depth < 1}>
      <summary>
        {name} <Count>{count(value)}</Count>
      </summary>
      <Children>
        {entries.map(([k, v]) => (
          <Node key={k} name={Array.isArray(value) ? `#${k}` : label(k)} value={v} depth={depth + 1} />
        ))}
      </Children>
    </Group>
  );
}

export function ExtractedDataTree({ data }: { data: any }) {
  const entries = Object.entries(data ?? {}).filter(([k, v]) => !SKIP_TOP.has(k) && !isEmpty(v));
  if (!entries.length) return <Empty>No extracted data stored for this circular.</Empty>;
  return (
    <div>
      {entries.map(([k, v]) => (
        <Node key={k} name={label(k)} value={v} depth={0} />
      ))}
    </div>
  );
}

const Group = styled.details`
  margin: 2px 0;
  & > summary {
    cursor: pointer;
    font-size: 12.5px;
    font-weight: 600;
    color: var(--text-body);
    padding: 3px 0;
  }
`;

const Count = styled.span`
  font-weight: 400;
  color: var(--text-muted);
  margin-left: 4px;
`;

const Children = styled.div`
  margin-left: 10px;
  padding-left: 10px;
  border-left: 1px solid var(--line-hairline);
`;

const Row = styled.div`
  font-family: var(--font-mono);
  display: grid;
  grid-template-columns: minmax(90px, 160px) 1fr;
  gap: 10px;
  font-size: 12.5px;
  line-height: 1.55;
  padding: 2px 0;
`;

const Key = styled.span`
  color: var(--text-muted);
  word-break: break-word;
`;

const Val = styled.span`
  color: var(--text-body);
  word-break: break-word;
  white-space: pre-wrap;
`;

const Empty = styled.div`
  font-size: 12.5px;
  color: var(--text-muted);
`;
