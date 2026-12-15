import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";
import {
  DIFFICULTY_LABELS,
  QUEST_TEMPLATES,
  SPORT_LABELS,
  TEMPLATE_IDS,
  type TemplateId,
} from "@/lib/rules/config";
import { BrandRequestForm } from "./brand-request-form";

export const metadata: Metadata = {
  title: "Launch a quest · LIMITLINE for brands",
  description:
    "Pick a ready-made quest, set a prize, and creator athletes post it on Instagram with your brand as a collaborator.",
};

const STEPS = [
  {
    n: "01",
    title: "Pick a quest",
    body: "Choose one of our ready-made quests and set the prize.",
  },
  {
    n: "02",
    title: "Athletes post it",
    body: "They do the quest and post it on Instagram with you as a collaborator.",
  },
  {
    n: "03",
    title: "You pick the winners",
    body: "Views count most. Reuse the posts in your own ads.",
  },
];

const PROOF_LABEL = {
  activity_and_post: "Strava-checked activity, then a post",
  post_only: "Content quest: the post is the proof",
} as const;

// The public brand page (founder, 15 Dec). Brands don't need an account: the form sends a
// request, and nothing goes live until the founder has reviewed it with the brand.
// Link a template straight to the form with /brands?t=<template id>#launch.
export default async function BrandsPage({
  searchParams,
}: PageProps<"/brands">) {
  const { t } = await searchParams;
  const picked =
    typeof t === "string" && (TEMPLATE_IDS as string[]).includes(t)
      ? (t as TemplateId)
      : null;
  const templates = TEMPLATE_IDS.map((id) => QUEST_TEMPLATES[id]);

  return (
    <main className="waitlist brands">
      <div className="waitlist-glow" aria-hidden="true" />
      <header className="waitlist-head">
        <Logo size={26} />
      </header>
      <section className="waitlist-hero">
        <p className="waitlist-kicker">For brands</p>
        <h1>
          Your quest.
          <br />
          <span>Their posts.</span>
        </h1>
        <p className="waitlist-sub">
          Creator athletes take on your quest and post it on Instagram with your
          brand as a collaborator. You get real athletes in real content, and
          you can reuse the best posts in your own ads.
        </p>
      </section>
      <ol className="waitlist-steps">
        {STEPS.map((s) => (
          <li key={s.n}>
            <span className="waitlist-n">{s.n}</span>
            <strong>{s.title}</strong>
            <span>{s.body}</span>
          </li>
        ))}
      </ol>

      <section aria-labelledby="brand-templates">
        <h2 id="brand-templates" className="brands-h2">
          Pick a quest
        </h2>
        <ul className="brand-templates">
          {templates.map((tpl) => (
            <li key={tpl.id} className={picked === tpl.id ? "on" : undefined}>
              <span className="brand-template-meta">
                {tpl.sport === "any" ? "Any sport" : SPORT_LABELS[tpl.sport]} ·{" "}
                {DIFFICULTY_LABELS[tpl.difficulty]}
              </span>
              <strong>{tpl.title}</strong>
              <span>{tpl.description}</span>
              <span className="brand-template-proof">
                {PROOF_LABEL[tpl.proof]}
              </span>
              <Link
                href={`/brands?t=${tpl.id}#launch`}
                scroll={false}
                className="brand-template-pick"
              >
                {picked === tpl.id ? "Picked" : "Launch this one"}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section
        id="launch"
        className="waitlist-card brands-card"
        aria-labelledby="brand-launch"
      >
        <h2 id="brand-launch" className="brands-h2" style={{ marginTop: 0 }}>
          Launch a quest
        </h2>
        <p className="muted small">
          Pricing is shared after we review your request. Nothing goes live
          until you&rsquo;ve agreed it with us.
        </p>
        <BrandRequestForm
          key={picked ?? "none"}
          templates={templates}
          picked={picked}
        />
      </section>
      <p className="waitlist-fine">
        We only use your email to talk to you about this quest.
      </p>
    </main>
  );
}
