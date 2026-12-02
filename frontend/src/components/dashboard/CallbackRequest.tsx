"use client";

import { useEffect, useRef, useState } from "react";
import { Check, PhoneCall, X } from "lucide-react";
import { Spinner } from "@/components/ui/Spinner";
import { requestCallback, type CallbackKind } from "@/lib/api/callbacks";

/** Asks the VoicEra team to get in touch about one provider the sandbox doesn't provide. */
export function CallbackModal({
  providerId,
  providerName,
  kind,
  onDone,
  onClose,
}: {
  providerId: string;
  providerName: string;
  kind: CallbackKind;
  onDone: () => void;
  onClose: () => void;
}) {
  const [note, setNote] = useState("");
  const [phone, setPhone] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const first = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    first.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const digits = phone.replace(/\D/g, "");
  const phoneOk = !phone.trim() || (/^\+?[\d\s-]+$/.test(phone.trim()) && digits.length >= 10 && digits.length <= 15);

  async function send() {
    if (sending || !phoneOk) return;
    setSending(true);
    setError("");
    try {
      await requestCallback({
        kind,
        provider_id: providerId,
        provider_name: providerName,
        note: note.trim() || null,
        contact_phone: phone.trim() || null,
      });
      setSent(true);
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't send the request.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[rgba(12,14,32,.5)] backdrop-blur-[5px] sm:items-center sm:p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="callback-title"
        onClick={(e) => e.stopPropagation()}
        className="v-rise-in relative w-full max-w-[520px] overflow-hidden rounded-t-[28px] bg-white shadow-[0_40px_100px_-30px_rgba(0,0,0,.6)] sm:rounded-[28px]"
      >
        <div className="relative overflow-hidden bg-[linear-gradient(140deg,#14121a_0%,#172a7a_55%,#1f4ee8_100%)] px-7 pb-6 pt-7 text-white">
          <span aria-hidden="true" className="v-dotgrid-light pointer-events-none absolute inset-0" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute right-4 top-4 flex size-9 items-center justify-center rounded-full border border-white/20 bg-white/10 hover:bg-white/15"
          >
            <X className="size-4" strokeWidth={2.2} />
          </button>
          <span className="relative flex size-12 items-center justify-center rounded-2xl bg-white text-v-accent">
            <PhoneCall className="size-5" strokeWidth={2} />
          </span>
          <h2 id="callback-title" className="relative m-0 mt-4 text-[22px] font-extrabold tracking-[-.5px]">
            {sent ? "Request sent" : `Want ${providerName}?`}
          </h2>
          <p className="relative m-0 mt-1.5 text-[14px] font-light leading-relaxed text-white/80">
            {sent
              ? "The VoicEra team will get in touch about setting it up for your organisation."
              : "The sandbox runs on a fixed stack. Ask for a callback and the VoicEra team will talk to you about using this provider."}
          </p>
        </div>
        {sent ? (
          <div className="flex flex-col items-center gap-4 px-7 py-8 text-center">
            <span className="flex size-14 items-center justify-center rounded-full bg-[#e9fbf3] text-[#047857] animate-v-pop">
              <Check className="size-7" strokeWidth={2.6} />
            </span>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full bg-v-fg px-6 py-3 text-[14.5px] font-bold text-white transition-colors hover:bg-v-accent"
            >
              Done
            </button>
          </div>
        ) : (
          <form
            className="flex flex-col gap-4 px-7 py-6"
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
          >
            <label className="flex flex-col gap-1.5">
              <span className="text-[13.5px] font-semibold">What would you use it for? (optional)</span>
              <textarea
                ref={first}
                rows={3}
                maxLength={500}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="A Marathi voice for our farmer helpline"
                className="resize-none rounded-[14px] border border-v-line bg-v-bg px-3.5 py-2.5 text-[14.5px] focus:border-v-accent focus:bg-white"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[13.5px] font-semibold">A phone number to call you on (optional)</span>
              <input
                type="tel"
                inputMode="tel"
                maxLength={20}
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/[^\d+\s-]/g, ""))}
                placeholder="+91 98765 43210"
                className="rounded-[14px] border border-v-line bg-v-bg px-3.5 py-2.5 text-[14.5px] focus:border-v-accent focus:bg-white"
              />
              {!phoneOk ? <span className="text-[12.5px] text-v-danger">Enter a number with 10 to 15 digits, or leave it empty.</span> : null}
              <span className="text-[12px] text-v-muted">Without one, we reply to the email you signed in with.</span>
            </label>
            {error ? <p className="m-0 rounded-v-md border border-v-danger-line bg-v-danger-pale px-3.5 py-2.5 text-[13px] text-v-danger">{error}</p> : null}
            <div className="flex justify-end gap-3 pt-1">
              <button type="button" onClick={onClose} className="rounded-full border border-v-line px-5 py-3 text-[14.5px] font-semibold text-v-muted-2 hover:text-v-fg">
                Cancel
              </button>
              <button
                type="submit"
                disabled={sending || !phoneOk}
                className="v-shine inline-flex items-center gap-2 rounded-full bg-v-accent px-6 py-3 text-[14.5px] font-bold text-white shadow-[0_12px_28px_-12px_rgba(31,78,232,.8)] hover:bg-v-accent-deep disabled:opacity-50"
              >
                {sending ? <Spinner /> : <PhoneCall className="size-4" strokeWidth={2} />}
                Request a callback
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
