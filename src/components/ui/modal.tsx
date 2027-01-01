"use client";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

/** Details popup with a navy header. Closes with the button, Esc or a click outside. */
export function Modal({ label, header, onClose, children }: { label: string; header: React.ReactNode; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const inBrowser = useSyncExternalStore(() => () => {}, () => true, () => false);
  useEffect(() => { if (inBrowser) ref.current?.showModal(); }, [inBrowser]);
  if (!inBrowser) return null;
  // Lives on the page body: if the list behind it is reordered, a popup inside the list would lose its place.
  return createPortal(
    <dialog ref={ref} aria-label={label} onClose={onClose} onClick={(e) => e.target === e.currentTarget && onClose()}
      className="m-auto max-h-[92vh] w-[min(94vw,46rem)] overflow-y-auto rounded-3xl border border-line bg-card p-0 text-left text-sm font-normal text-fg shadow-2xl backdrop:bg-[#050c18]/70 backdrop:backdrop-blur-sm">
      <div className="rise">
        <div className="relative overflow-hidden bg-gradient-to-br from-[#0b1d3a] via-[#12305c] to-[#0b1d3a] p-6 pr-16 text-white">
          <div className="pointer-events-none absolute -right-10 -top-20 size-56 rounded-full bg-[#d2ae5a]/25 blur-3xl" />
          <button type="button" aria-label="Close" onClick={onClose} className="absolute right-4 top-4 z-10 rounded-full border border-white/20 bg-white/10 p-2 transition hover:border-[#d2ae5a]"><X className="size-4" /></button>
          <div className="relative">{header}</div>
        </div>
        <div className="space-y-5 p-6">{children}</div>
      </div>
    </dialog>,
    document.body,
  );
}
export function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="rounded-xl bg-bg p-3"><p className="text-xs text-muted">{label}</p><div className="mt-0.5 break-words font-semibold">{children}</div></div>;
}
/** Pakistani mobile numbers as WhatsApp expects them: 0300… becomes 92300…. */
export const waLink = (phone: string) => `https://wa.me/${phone.replace(/\D/g, "").replace(/^0092/, "92").replace(/^0/, "92")}`;
