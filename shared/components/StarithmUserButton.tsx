import { UserButton } from '@clerk/react';
import { Bell, Bookmark } from 'lucide-react';
import { WatchManager } from './watch/WatchManager';

/* The account button used on every page. Adds an "Email alerts" tab to Clerk's Manage account
 * (our own WatchManager, rendered inside Clerk's dialog) and a menu item that opens it, so a person's
 * communications live with their account instead of in a separate page or nav link. */
export function StarithmUserButton(props: { afterSignOutUrl?: string }) {
  return (
    <UserButton {...(props as any)}>
      <UserButton.MenuItems>
        <UserButton.Link label="Saved events" labelIcon={<Bookmark size={14} />} href="/novatrace/saved" />
        <UserButton.Action label="Email alerts" labelIcon={<Bell size={14} />} open="alerts" />
      </UserButton.MenuItems>
      <UserButton.UserProfilePage label="Email alerts" url="alerts" labelIcon={<Bell size={14} />}>
        <WatchManager heading="Email alerts" />
      </UserButton.UserProfilePage>
    </UserButton>
  );
}
