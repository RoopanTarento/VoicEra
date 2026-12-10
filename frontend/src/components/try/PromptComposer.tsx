"use client";

import { useEffect, useRef } from "react";
import { ArrowUp, ChevronDown, PenLine } from "lucide-react";
import { segmentsOf, WHEN_OPTIONS, type SlotKind, type SlotValues } from "@/lib/landing-prompts";
import type { TryLanguage } from "@/lib/api/try-agent";

export type ComposerMode = "sentence" | "text";

/** The prompt box. In ``sentence`` mode it shows a ready-made prompt with the
 * language (and timing) as highlighted words the visitor can change in place;
 * "Edit the text", or a click on the words, turns it into a normal text box.
 * A ribbon of the call languages in their own scripts sits along the bottom:
 * it shows, and sets, the language the agent will speak. */
export function PromptComposer({
  mode,
  promptText,
  values,
  description,
  onDescription,
  languages,
  selectedLanguage,
  onLanguage,
  onWhen,
  openSlot,
  onOpenSlot,
  onEdit,
  onSubmit,
  canSend,
  routing,
  beam,
}: {
  mode: ComposerMode;
  /** The prompt with its {lang}/{when} slots (sentence mode). */
  promptText: string | null;
  values: SlotValues;
  description: string;
  onDescription: (text: string) => void;
  languages: TryLanguage[];
  /** The language the agent will speak (highlighted in the ribbon), if fixed. */
  selectedLanguage: string | null;
  onLanguage: (code: string) => void;
  onWhen: (when: string) => void;
  openSlot: SlotKind | null;
  onOpenSlot: (slot: SlotKind | null) => void;
  onEdit: () => void;
  onSubmit: () => void;
  canSend: boolean;
  routing: boolean;
  /** The public page's moving blue border. */
  beam: boolean;
}) {
  const box = useRef<HTMLTextAreaElement>(null);

  // The box grows with what's typed, up to about seven lines.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 188)}px`;
  }, [description, mode]);

  // Escape closes the "Change to" row.
  useEffect(() => {
    if (!openSlot) return;
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") onOpenSlot(null);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [openSlot, onOpenSlot]);

  const sentence = mode === "sentence" && promptText ? segmentsOf(promptText, values) : null;

  const options: { text: string; value: string; on: boolean }[] =
    openSlot === "lang"
      ? languages.map((l) => ({
          text: l.name,
          value: l.code,
          on: l.code === selectedLanguage,
        }))
      : openSlot === "when"
        ? WHEN_OPTIONS.map((w) => ({
            text: w,
            value: w,
            on: w === values.when,
          }))
        : [];

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (canSend) onSubmit();
      }}
      className={`overflow-hidden rounded-[26px] transition-shadow focus-within:shadow-[0_0_0_4px_rgba(31,78,232,.10),0_18px_44px_-22px_rgba(31,78,232,.4)] ${
        beam
          ? "border border-v-accent/25 bg-white shadow-[0_0_0_6px_rgba(31,78,232,.06),0_28px_56px_-30px_rgba(31,78,232,.6)] focus-within:border-v-accent/60"
          : "border border-v-line-strong bg-white focus-within:border-v-accent"
      }`}
    >
      <div className="flex items-end gap-3 py-2.5 pl-5 pr-2.5 sm:py-3 sm:pl-6">
        {sentence ? (
          <div className="min-w-0 flex-1 py-1">
            <p className="m-0 text-[15.5px] leading-[1.7] tracking-[-.005em] text-v-fg sm:text-[16.5px]">
              {sentence.map((s, i) =>
                s.kind === "slot" ? (
                  <button
                    key={`${s.slot}-${i}`}
                    type="button"
                    aria-haspopup="true"
                    aria-expanded={openSlot === s.slot}
                    aria-label={s.slot === "lang" ? `Language: ${s.value}. Change it` : `When: ${s.value}. Change it`}
                    onClick={() => onOpenSlot(openSlot === s.slot ? null : s.slot)}
                    className={`ml-0.5 inline-flex items-baseline gap-1 rounded-t-[8px] rounded-b-[3px] border-b-2 border-dashed border-v-accent bg-v-pale px-1.5 font-semibold text-v-accent transition-colors hover:bg-v-blue-soft ${
                      openSlot === s.slot ? "outline-2 outline-offset-2 outline-v-accent" : ""
                    }`}
                  >
                    {s.value}
                    <ChevronDown className="size-3.5 self-center" strokeWidth={2.4} aria-hidden="true" />
                  </button>
                ) : (
                  <span key={`t-${i}`} onClick={onEdit} className="cursor-text">
                    {s.text}
                  </span>
                ),
              )}
            </p>
          </div>
        ) : (
          <>
            <label htmlFor="describe" className="sr-only">
              Describe what the agent should do
            </label>
            <textarea
              id="describe"
              ref={box}
              rows={1}
              maxLength={600}
              autoFocus={mode === "text" && Boolean(description)}
              value={description}
              onChange={(e) => onDescription(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  if (canSend) onSubmit();
                }
              }}
              placeholder="Describe what the agent should do"
              className="max-h-[188px] min-h-[44px] flex-1 resize-none self-center bg-transparent py-2 text-[15.5px] leading-7 text-v-fg outline-none placeholder:text-v-faint sm:text-[16.5px]"
            />
          </>
        )}
        <button
          type="submit"
          disabled={!canSend}
          aria-label={routing ? "Building your agent" : "Build my agent"}
          aria-busy={routing}
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,#3f6bee,#1740c4)] text-white shadow-[0_1px_2px_rgba(31,78,232,.4),0_8px_18px_-8px_rgba(31,78,232,.55)] transition-[filter,transform] hover:brightness-110 active:scale-95 disabled:bg-none disabled:bg-[#c8d2f5] disabled:shadow-none"
        >
          {routing ? (
            <span aria-hidden="true" className="v-wave flex h-[18px] items-center gap-[3px]">
              <i className="h-full" />
              <i className="h-full" />
              <i className="h-full" />
              <i className="h-full" />
            </span>
          ) : (
            <ArrowUp className="size-5" strokeWidth={2.4} />
          )}
        </button>
      </div>

      {options.length ? (
        <div
          role="group"
          aria-label={openSlot === "lang" ? "Change the language" : "Change the timing"}
          className="v-tray-in flex flex-wrap items-center gap-2 border-t border-v-line bg-v-surface-sunk px-5 py-3 sm:px-7"
        >
          <span className="mr-1 text-[13px] font-semibold text-v-muted-2">Change to</span>
          {options.map((o) => (
            <button
              key={o.value}
              type="button"
              aria-pressed={o.on}
              onClick={() => {
                if (openSlot === "lang") onLanguage(o.value);
                else onWhen(o.value);
                onOpenSlot(null);
              }}
              className={`rounded-full border px-3.5 py-1.5 text-[14px] transition-colors ${
                o.on ? "border-v-accent bg-v-accent font-semibold text-white" : "border-v-line bg-white text-v-fg hover:border-v-line-strong"
              }`}
            >
              {o.text}
            </button>
          ))}
        </div>
      ) : null}

      <div className="flex items-center gap-3 border-t border-v-line px-4 py-2 sm:px-6">
        <span className="shrink-0 font-mono text-[10px] font-semibold uppercase tracking-[.14em] text-v-muted">Speaks</span>
        <div
          role="group"
          aria-label="The language your agent speaks"
          lang="mul"
          className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto py-1 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible"
        >
          {languages.map((l) => {
            const on = l.code === selectedLanguage;
            return (
              <button
                key={l.code}
                type="button"
                aria-pressed={on}
                aria-label={`${l.name}${l.beta ? " (beta)" : ""}`}
                onClick={() => onLanguage(l.code)}
                className={`shrink-0 rounded-full px-2.5 py-1 text-[14px] leading-5 transition-colors ${
                  on ? "bg-v-accent font-semibold text-white" : "text-v-muted-2 hover:bg-v-soft hover:text-v-fg"
                }`}
              >
                {l.native}
              </button>
            );
          })}
        </div>
        {mode === "sentence" && promptText ? (
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-semibold text-v-accent hover:bg-v-pale"
          >
            <PenLine className="size-3.5" strokeWidth={2.2} aria-hidden="true" />
            <span className="hidden sm:inline">Edit the text</span>
            <span className="sm:hidden">Edit</span>
          </button>
        ) : null}
      </div>
    </form>
  );
}
