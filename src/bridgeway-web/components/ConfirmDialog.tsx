"use client";
import { useCallback, useId, useState, type ReactNode } from "react";
import { captureReturnFocus, returnFocus } from "../lib/navigation";

type ConfirmRequest = {
  title: string;
  body?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
};

type PendingRequest = ConfirmRequest & { resolve: (confirmed: boolean) => void; opener: HTMLElement | null };

/**
 * In-product replacement for window.confirm. Returns a promise-based confirm
 * function and the dialog element to render once in the owning component.
 */
export function useConfirm() {
  const [request, setRequest] = useState<PendingRequest | null>(null);
  const confirm = useCallback((next: ConfirmRequest) => new Promise<boolean>(resolve => {
    const opener = captureReturnFocus();
    setRequest(current => {
      current?.resolve(false);
      return { ...next, resolve, opener: current?.opener ?? opener };
    });
  }), []);
  const dialog = request ? <ConfirmDialog {...request} onDone={confirmed => {
    request.resolve(confirmed);
    setRequest(null);
    returnFocus(request.opener);
  }} /> : null;
  return [confirm, dialog] as const;
}

function ConfirmDialog({ title, body, confirmLabel, cancelLabel = "Cancel", destructive, onDone }: Omit<PendingRequest, "resolve" | "opener"> & { onDone: (confirmed: boolean) => void }) {
  const id = useId();
  return <dialog className="bw-confirm-dialog" aria-labelledby={`${id}-title`} aria-describedby={body ? `${id}-body` : undefined}
    ref={node => { if (node && !node.open) node.showModal(); }}
    onCancel={event => { event.preventDefault(); onDone(false); }}>
    <h2 id={`${id}-title`}>{title}</h2>
    {body && <div id={`${id}-body`} className="bw-confirm-body">{body}</div>}
    <div className="billing-actions">
      <button type="button" className="secondary" autoFocus onClick={() => onDone(false)}>{cancelLabel}</button>
      <button type="button" className={destructive ? "admin-destructive" : "primary"} onClick={() => onDone(true)}>{confirmLabel}</button>
    </div>
  </dialog>;
}
