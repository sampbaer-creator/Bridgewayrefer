"use client";
import { useCallback, useId, useState, type FormEvent } from "react";
import { captureReturnFocus, returnFocus } from "../lib/navigation";
import type { ContactKind, ContactOutcome } from "../lib/api";

/** What a board move or a detail-panel action asks for before it saves, like a Jira transition screen. */
export type TransitionRequest =
  | { mode: "outreach"; name: string; moving?: boolean }
  | { mode: "note"; name: string }
  | { mode: "resolve"; name: string }
  | { mode: "stage"; name: string; title: string; stages: readonly string[]; current?: string };

export type TransitionResult =
  | { mode: "outreach"; kind: ContactKind; outcome: ContactOutcome; body: string }
  | { mode: "note"; body: string }
  | { mode: "resolve"; status: "Completed" | "Closed"; reason: string }
  | { mode: "stage"; status: string };

type Pending = { request: TransitionRequest; resolve: (result: TransitionResult | null) => void; opener: HTMLElement | null };

export function useTransitionDialog() {
  const [pending, setPending] = useState<Pending | null>(null);
  const ask = useCallback((request: TransitionRequest) => new Promise<TransitionResult | null>(resolve => {
    const opener = captureReturnFocus();
    setPending(current => { current?.resolve(null); return { request, resolve, opener: current?.opener ?? opener }; });
  }), []);
  const dialog = pending ? <TransitionDialog request={pending.request} onDone={result => {
    pending.resolve(result);
    setPending(null);
    returnFocus(pending.opener);
  }} /> : null;
  return [ask, dialog] as const;
}

function TransitionDialog({ request, onDone }: { request: TransitionRequest; onDone: (result: TransitionResult | null) => void }) {
  const id = useId();
  const [resolution, setResolution] = useState<"Completed" | "Closed">("Completed");
  const title = request.mode === "outreach" ? "Log outreach" : request.mode === "note" ? "Add note" : request.mode === "resolve" ? "Complete referral" : request.title;
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget), text = (key: string) => String(data.get(key) ?? "").trim();
    if (request.mode === "outreach") onDone({ mode: "outreach", kind: text("kind") as ContactKind, outcome: text("outcome") as ContactOutcome, body: text("body") });
    else if (request.mode === "note") onDone({ mode: "note", body: text("body") });
    else if (request.mode === "resolve") onDone({ mode: "resolve", status: resolution, reason: text("reason") });
    else onDone({ mode: "stage", status: text("status") });
  }
  return <dialog className="bw-confirm-dialog bw-transition-dialog" aria-labelledby={`${id}-title`}
    ref={node => { if (node && !node.open) node.showModal(); }}
    onCancel={event => { event.preventDefault(); onDone(null); }}>
    <form onSubmit={submit}>
      <h2 id={`${id}-title`}>{title}</h2>
      <p className="bw-transition-subject">{request.name}</p>
      {request.mode === "outreach" && <>
        {request.moving && <p className="bw-transition-hint">The referral moves to In Progress when the person was reached. Otherwise it stays in To Do and is marked as waiting on a reply.</p>}
        <label>Channel<select name="kind" defaultValue="call"><option value="call">Call</option><option value="text">Text</option><option value="email">Email</option></select></label>
        <label>Outcome<select name="outcome" required defaultValue=""><option value="" disabled>Choose an outcome</option><option value="reached">Reached</option><option value="no_answer">No answer</option><option value="voicemail">Voicemail</option></select></label>
        <label>Note (optional)<textarea name="body" maxLength={2000} rows={3} /></label>
      </>}
      {request.mode === "note" && <label>Note<textarea name="body" required maxLength={2000} rows={4} autoFocus /></label>}
      {request.mode === "resolve" && <>
        <fieldset className="bw-transition-choices"><legend>How did it end?</legend>
          {([["Completed", "Completed", "The referral reached its outcome."], ["Closed", "Closed – not proceeding", "Cancelled, unreachable or a duplicate."]] as const).map(([value, label, hint]) =>
            <label key={value} className="bw-transition-choice"><input type="radio" name="resolution" value={value} checked={resolution === value} onChange={() => setResolution(value)} /><span><b>{label}</b><small>{hint}</small></span></label>)}
        </fieldset>
        {resolution === "Closed" && <label>Reason<textarea name="reason" required maxLength={500} rows={3} /></label>}
      </>}
      {request.mode === "stage" && <label>Stage<select name="status" defaultValue={request.current && request.stages.includes(request.current) ? request.current : request.stages[0]}>{request.stages.map(stage => <option key={stage}>{stage}</option>)}</select></label>}
      <div className="billing-actions">
        <button type="button" className="secondary" onClick={() => onDone(null)}>Cancel</button>
        <button type="submit" className="primary">{request.mode === "outreach" ? "Save outreach" : request.mode === "note" ? "Save note" : request.mode === "resolve" ? (resolution === "Closed" ? "Close referral" : "Complete referral") : "Move referral"}</button>
      </div>
    </form>
  </dialog>;
}
