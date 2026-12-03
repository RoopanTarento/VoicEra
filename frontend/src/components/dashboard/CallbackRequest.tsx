"use client";

import { useState } from "react";
import { Check, Presentation } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogHeader } from "@/components/ui/Dialog";
import { Input, Label, Textarea } from "@/components/ui/Field";
import { Spinner } from "@/components/ui/Spinner";
import { requestCallback, type CallbackKind } from "@/lib/api/callbacks";

/** Asks the VoicEra team for a demo of one provider the sandbox doesn't include
 * (stored as a callback request: POST /integrations/callback-requests). */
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
    <Dialog open onClose={onClose} widthClassName="max-w-lg">
      <DialogHeader
        title={sent ? "Demo requested" : `Request a demo · ${providerName}`}
        subtitle={sent ? undefined : `The sandbox runs on a fixed stack. We'll show you ${providerName} working with your agents.`}
        onClose={onClose}
      />
      {sent ? (
        <div className="flex flex-col items-center gap-4 px-5 py-8 text-center">
          <span className="flex size-11 items-center justify-center rounded-full bg-v-pale text-v-accent">
            <Check className="size-5" strokeWidth={2.4} />
          </span>
          <p className="m-0 max-w-[40ch] text-[14px] text-v-muted-2">The VoicEra team will be in touch to set up a demo of {providerName} with your agents.</p>
          <Button onClick={onClose}>Done</Button>
        </div>
      ) : (
        <form
          className="flex flex-col gap-4 px-5 py-5"
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="callback-note">What would you like to see? (optional)</Label>
            <Textarea
              id="callback-note"
              rows={3}
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="A Marathi voice for our farmer helpline"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="callback-phone">A number to reach you on (optional)</Label>
            <Input
              id="callback-phone"
              type="tel"
              inputMode="tel"
              maxLength={20}
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/[^\d+\s-]/g, ""))}
              placeholder="+91 98765 43210"
            />
            {!phoneOk ? <span className="text-[12.5px] text-v-danger">Enter a number with 10 to 15 digits, or leave it empty.</span> : null}
            <span className="text-xs font-light text-v-muted">Without one, we reply to the email you signed in with.</span>
          </div>
          {error ? <p className="m-0 rounded-v-md border border-v-danger-line bg-v-danger-pale px-3.5 py-2.5 text-[13px] text-v-danger">{error}</p> : null}
          <div className="flex justify-end gap-2 border-t border-v-line pt-4">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={sending || !phoneOk}>
              {sending ? <Spinner /> : <Presentation className="size-4" strokeWidth={2} />}
              Request a demo
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
