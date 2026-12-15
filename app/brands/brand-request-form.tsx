"use client";

import { useActionState, useState } from "react";
import {
  BRAND_REQUEST_LIMITS,
  WINNER_RULES,
  type QuestTemplate,
  type TemplateId,
} from "@/lib/rules/config";
import { requestBrandQuest, type BrandRequestState } from "./actions";

// Short labels for the brand; athletes see the full WINNER_RULES wording.
const WINNER_CHOICE = {
  brand_choice: "You pick",
  most_views: "Most views",
} as const;

const initial: BrandRequestState = { status: "idle", message: "" };

export function BrandRequestForm({
  templates,
  picked,
}: {
  templates: QuestTemplate[];
  picked: TemplateId | null;
}) {
  const [state, action, pending] = useActionState(requestBrandQuest, initial);
  const v = state.values ?? {};
  // The page remounts this form when a template is picked from the list above (key={picked}).
  const [current, setCurrent] = useState<string>(v.template_id || picked || "");
  const template = templates.find((t) => t.id === current);

  if (state.status === "sent") {
    return (
      <div className="waitlist-done" role="status">
        <p className="waitlist-done-title">Request sent.</p>
        <p>
          We&rsquo;ll review it and reply
          {state.message ? ` to ${state.message}` : ""} with pricing. Your quest
          goes live once we&rsquo;ve agreed it with you.
        </p>
      </div>
    );
  }

  return (
    <form
      action={action}
      key={state.values ? JSON.stringify(state.values) : "new"}
    >
      <div className="field">
        <label htmlFor="br-template">Quest</label>
        <select
          id="br-template"
          name="template_id"
          required
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
        >
          <option value="" disabled>
            Pick a quest
          </option>
          {templates.map((t) => (
            <option key={t.id} value={t.id}>
              {t.title}
            </option>
          ))}
        </select>
        {template && <span className="hint">{template.description}</span>}
      </div>
      <div className="field">
        <label htmlFor="br-brief">
          What athletes should post{" "}
          <span className="waitlist-opt">optional</span>
        </label>
        <textarea
          id="br-brief"
          name="brief"
          maxLength={500}
          rows={3}
          placeholder={
            template?.postBrief ?? "Leave empty to use the quest's own brief"
          }
          defaultValue={v.brief}
        />
        <span className="hint">
          Leave it empty to use our brief, shown above in grey.
        </span>
      </div>

      <div className="field">
        <label htmlFor="br-prize">Prize for the winners</label>
        <input
          id="br-prize"
          name="prize"
          required
          maxLength={160}
          placeholder="e.g. A pair of trail shoes each"
          defaultValue={v.prize}
        />
      </div>
      <div className="brands-two">
        <div className="field">
          <label htmlFor="br-winners">Winners</label>
          <input
            id="br-winners"
            name="winners_count"
            type="number"
            inputMode="numeric"
            min={1}
            max={BRAND_REQUEST_LIMITS.maxWinners}
            defaultValue={v.winners_count || "3"}
          />
        </div>
        <div className="field">
          <label htmlFor="br-rule">Picked by</label>
          <select
            id="br-rule"
            name="winner_rule"
            defaultValue={v.winner_rule || "brand_choice"}
          >
            {(Object.keys(WINNER_RULES) as (keyof typeof WINNER_RULES)[]).map(
              (id) => (
                <option key={id} value={id}>
                  {WINNER_CHOICE[id]}
                </option>
              ),
            )}
          </select>
        </div>
      </div>

      <fieldset className="brands-fieldset">
        <legend>
          Coupon for every approved post{" "}
          <span className="waitlist-opt">optional</span>
        </legend>
        <div className="brands-two">
          <div className="field">
            <label htmlFor="br-code">Code</label>
            <input
              id="br-code"
              name="coupon_code"
              maxLength={30}
              autoComplete="off"
              placeholder="SUIT20"
              defaultValue={v.coupon_code}
            />
          </div>
          <div className="field">
            <label htmlFor="br-offer">What it gives</label>
            <input
              id="br-offer"
              name="coupon_offer"
              maxLength={120}
              placeholder="20% off"
              defaultValue={v.coupon_offer}
            />
          </div>
        </div>
        <span className="hint">
          Athletes see the code only once their post is approved.
        </span>
      </fieldset>

      <div className="brands-two">
        <div className="field">
          <label htmlFor="br-start">
            Start <span className="waitlist-opt">optional</span>
          </label>
          <input
            id="br-start"
            name="starts_on"
            type="date"
            defaultValue={v.starts_on}
          />
        </div>
        <div className="field">
          <label htmlFor="br-end">Last day</label>
          <input
            id="br-end"
            name="ends_on"
            type="date"
            required
            defaultValue={v.ends_on}
          />
        </div>
      </div>
      <div className="field">
        <label htmlFor="br-city">
          City <span className="waitlist-opt">optional</span>
        </label>
        <input
          id="br-city"
          name="city"
          maxLength={60}
          placeholder="Bangalore"
          defaultValue={v.city}
        />
      </div>

      <div className="field">
        <label htmlFor="br-brand">Brand name</label>
        <input
          id="br-brand"
          name="brand"
          required
          maxLength={60}
          autoComplete="organization"
          defaultValue={v.brand}
        />
      </div>
      <div className="field">
        <label htmlFor="br-ig">Brand&rsquo;s Instagram</label>
        <input
          id="br-ig"
          name="brand_instagram"
          required
          autoComplete="off"
          placeholder="@yourbrand"
          defaultValue={v.brand_instagram}
        />
        <span className="hint">
          Athletes invite this account as a collaborator on their posts.
        </span>
      </div>
      <div className="field">
        <label htmlFor="br-email">Your email</label>
        <input
          id="br-email"
          name="contact_email"
          type="email"
          required
          autoComplete="email"
          defaultValue={v.contact_email}
        />
      </div>

      {/* Hidden from people; bots fill it in. */}
      <div className="waitlist-trap" aria-hidden="true">
        <label htmlFor="br-website">Website</label>
        <input
          id="br-website"
          name="website"
          tabIndex={-1}
          autoComplete="off"
        />
      </div>

      {state.status === "error" && (
        <p className="error" role="alert">
          {state.message}
        </p>
      )}
      <button
        className="button button-primary button-block"
        type="submit"
        disabled={pending}
      >
        {pending ? "Sending…" : "Send for review"}
      </button>
    </form>
  );
}
