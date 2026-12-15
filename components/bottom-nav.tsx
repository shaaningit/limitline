"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AvatarSilhouette, QuestsIcon, ShopIcon } from "./icons";

const TABS = [
  { href: "/quests", label: "Quests", Icon: QuestsIcon },
  { href: "/shop", label: "Shop", Icon: ShopIcon },
] as const;

// Always-visible bar, icons only (founder, Nov 1), left to right: Quests, Shop, Profile
// (the Board tab went with the boards on Nov 30).
// Each icon keeps its name for screen readers. Profile shows the athlete's photo (from Google
// login) or, without one, a silhouette like Instagram's.
export function BottomNav({ avatarUrl }: { avatarUrl: string | null }) {
  return <BottomNavView avatarUrl={avatarUrl} pathname={usePathname()} />;
}

// The bar itself. With no pathname (the placeholder shown while the session loads) no tab is
// marked active, so the placeholder never reads the URL: pages whose URL holds an id (a brand
// quest, a post) can't know it ahead of time, and Next requires URL reads inside <Suspense>.
export function BottomNavView({ avatarUrl, pathname }: { avatarUrl: string | null; pathname: string | null }) {
  const at = (href: string) => pathname !== null && pathname.startsWith(href);
  const profileActive = at("/profile");
  const index = profileActive ? TABS.length : Math.max(0, TABS.findIndex((t) => at(t.href)));
  // The page slides toward the tab you tapped: left for a tab on the right, right for one on the left.
  const slide = (i: number) => (i >= index ? "tab-next" : "tab-prev");
  return (
    <nav className="bottom-nav" aria-label="Main" style={{ "--i": index, viewTransitionName: "bottom-nav" } as React.CSSProperties}>
      <span className="nav-ind" aria-hidden="true" />
      <ul>
        {TABS.map(({ href, label, Icon }, i) => {
          const active = at(href);
          return (
            <li key={href}>
              <Link href={href} aria-label={label} aria-current={active ? "page" : undefined} transitionTypes={[slide(i)]}>
                <Icon size={28} filled={active} />
              </Link>
            </li>
          );
        })}
        <li>
          <Link href="/profile" aria-label="Profile" aria-current={profileActive ? "page" : undefined} transitionTypes={[slide(TABS.length)]}>
            <span className="avatar">
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- a small remote photo; next/image would need every photo host configured
                <img src={avatarUrl} alt="" width={28} height={28} referrerPolicy="no-referrer" />
              ) : (
                <AvatarSilhouette size={28} />
              )}
            </span>
          </Link>
        </li>
      </ul>
    </nav>
  );
}
