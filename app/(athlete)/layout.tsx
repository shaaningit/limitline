import Link from "next/link";
import { Suspense, ViewTransition } from "react";
import { BottomNav, BottomNavView } from "@/components/bottom-nav";
import { Logo } from "@/components/logo";
import { Motion } from "@/components/motion";
import { avatarFromClaims } from "@/lib/avatar";
import { createClient } from "@/lib/supabase/server";

export default function AthleteLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <div className="ambient" aria-hidden="true" />
      <Motion />
      <header className="app-bar" style={{ viewTransitionName: "app-bar" }}>
        <Link href="/quests" aria-label="LIMITLINE, go to My quests" style={{ textDecoration: "none" }}>
          <Logo size={20} />
        </Link>
      </header>
      <main className="page">
        {/* Page moves (Dec 15): links say which way they go (transitionTypes), and the page slides
            that way. Navigations with no type (refreshes, form results, the browser's back button)
            don't slide. See "Page transitions" in globals.css. */}
        <ViewTransition update={PAGE_MOVES} enter={PAGE_MOVES} exit={PAGE_MOVES} default="none">
          <div className="page-body">{children}</div>
        </ViewTransition>
      </main>
      {/* The bar shows at once with the silhouette; the photo streams in when the session is read. */}
      <Suspense fallback={<BottomNavView avatarUrl={null} pathname={null} />}>
        <NavWithAvatar />
      </Suspense>
    </>
  );
}

const PAGE_MOVES = {
  "nav-forward": "nav-forward",
  "nav-back": "nav-back",
  "tab-next": "tab-next",
  "tab-prev": "tab-prev",
  default: "none",
};

async function NavWithAvatar() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return <BottomNav avatarUrl={avatarFromClaims(data?.claims as Record<string, unknown> | undefined)} />;
}
