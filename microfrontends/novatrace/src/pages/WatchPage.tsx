import { useAuth, useClerk } from '@clerk/react';
import { Navbar } from '@novatrace/components/Navbar';
import { saveReturnUrl } from '@shared/lib/auth';
import * as C from '@shared/components/ui/controls';
import { WatchManager } from '@shared/components/watch/WatchManager';
import * as G from '@novatrace/styled_pages/GoldSet.styled';

/* /novatrace/watch: where the "Manage your alerts" link in alert emails lands. Not in the nav: people
 * reach their alerts from the account menu (Email alerts tab) or set one up from a nudge on Ask Evren,
 * an event page or the events list. Same WatchManager as that tab. */
export default function WatchPage() {
  const { isSignedIn, isLoaded } = useAuth();
  const { openSignIn } = useClerk();
  const signIn = () => { saveReturnUrl(); openSignIn({ forceRedirectUrl: window.location.href }); };
  return (
    <G.Root>
      <Navbar />
      <G.Main>
        <G.H1>Email alerts</G.H1>
        {isLoaded && !isSignedIn ? (
          <C.Panel>
            <p>Sign in to see and change your email alerts.</p>
            <C.Actions><C.Primary type="button" onClick={signIn}>Sign in</C.Primary></C.Actions>
          </C.Panel>
        ) : <WatchManager />}
      </G.Main>
    </G.Root>
  );
}
