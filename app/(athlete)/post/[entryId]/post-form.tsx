"use client";

import { useActionState } from "react";
import { submitPost, type PostState } from "./actions";

const initial: PostState = { message: "", link: "" };

export function PostForm({ entryId, again }: { entryId: string; again: boolean }) {
  const [state, action, pending] = useActionState(submitPost.bind(null, entryId), initial);
  return (
    <form action={action}>
      <div className="field">
        <label htmlFor="post-link">Link to your Instagram post</label>
        <input
          id="post-link"
          name="link"
          type="url"
          inputMode="url"
          required
          placeholder="https://www.instagram.com/p/…"
          defaultValue={state.link}
          key={state.link}
          aria-describedby="post-hint"
        />
        <p id="post-hint" className="muted small">
          On the post: ••• → Copy link
        </p>
      </div>
      {state.message && (
        <p className="error" role="alert">
          {state.message}
        </p>
      )}
      <button className="button button-primary button-block" type="submit" disabled={pending}>
        {pending ? "Sending…" : again ? "Send the new link" : "Send for review"}
      </button>
    </form>
  );
}
