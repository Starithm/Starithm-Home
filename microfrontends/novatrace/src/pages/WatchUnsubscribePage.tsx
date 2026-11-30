import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Navbar } from '@novatrace/components/Navbar';
import { API_ENDPOINTS } from '@shared/lib/config';
import * as G from '@novatrace/styled_pages/GoldSet.styled';

/* The "Stop this watch" link in watch emails (/novatrace/watch/unsubscribe?rule=…&token=…).
 * It asks before acting: mail scanners open links on their own, and a page that unsubscribed on
 * load would stop watches nobody chose to stop. Pausing keeps the watch, so it can be resumed. */
export default function WatchUnsubscribePage() {
  const [params] = useSearchParams();
  const ruleId = params.get('rule') ?? '';
  const token = params.get('token') ?? '';
  const [state, setState] = useState<'ask' | 'busy' | 'done' | 'error'>(ruleId && token ? 'ask' : 'error');
  const [message, setMessage] = useState(ruleId && token ? '' : 'This link is incomplete.');

  const stop = async () => {
    setState('busy');
    try {
      const res = await fetch(API_ENDPOINTS.watchUnsubscribe, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ruleId, token }) });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || `Request failed (${res.status})`);
      setMessage(`“${body.name}” is paused. You won't get emails for it.`);
      setState('done');
    } catch (e) {
      setMessage((e as Error).message);
      setState('error');
    }
  };

  return (
    <G.Root>
      <Navbar />
      <G.Main>
        <G.H1>Stop this watch</G.H1>
        <G.Panel>
          {state === 'ask' && <>
            <p>Stop the emails for this watch? It is paused, not deleted: you can turn it back on from your watches.</p>
            <G.Actions><G.Primary type="button" onClick={stop}>Stop emails</G.Primary></G.Actions>
          </>}
          {state === 'busy' && <p>Stopping…</p>}
          {state === 'done' && <p>{message}</p>}
          {state === 'error' && <G.Error role="alert">{message}</G.Error>}
          <G.Muted><Link to="/novatrace/watch">Manage your watches</Link></G.Muted>
        </G.Panel>
      </G.Main>
    </G.Root>
  );
}
