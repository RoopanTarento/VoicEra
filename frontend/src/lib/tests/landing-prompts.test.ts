import test from "node:test";
import assert from "node:assert/strict";
import {
  CARD_PROMPT,
  CYCLING_PHRASES,
  JOB_PHRASE,
  LANDING_PROMPTS,
  WHEN_OPTIONS,
  fillPrompt,
  promptById,
  segmentsOf,
  slotsOf,
} from "../landing-prompts";

const values = { lang: "Tamil", when: WHEN_OPTIONS[1] };

test("every prompt names a language slot and fills it", () => {
  for (const p of LANDING_PROMPTS) {
    assert.ok(slotsOf(p.text).includes("lang"), `${p.id} has a language slot`);
    const filled = fillPrompt(p.text, values);
    assert.ok(filled.includes("Tamil"), `${p.id} speaks the picked language`);
    assert.ok(!/[{}]/.test(filled), `${p.id} has no slot left in it`);
  }
});

test("the power alert also has a timing slot, in order", () => {
  const power = promptById("power");
  assert.ok(power);
  assert.deepEqual(slotsOf(power.text), ["when", "lang"]);
  assert.match(fillPrompt(power.text, values), /off this Saturday morning for repair work\. .* in Tamil\.$/);
});

test("segments alternate words and slots and rebuild the sentence", () => {
  const health = promptById("health");
  assert.ok(health);
  const segs = segmentsOf(health.text, values);
  assert.deepEqual(
    segs.filter((s) => s.kind === "slot"),
    [{ kind: "slot", slot: "lang", value: "Tamil" }],
  );
  assert.equal(segs.map((s) => (s.kind === "slot" ? s.value : s.text)).join(""), fillPrompt(health.text, values));
  assert.ok(segs.every((s) => s.kind === "slot" || s.text.length > 0));
});

test("six capsules, and surveys only from its card", () => {
  const chips = LANDING_PROMPTS.filter((p) => p.chip);
  assert.equal(chips.length, 6);
  assert.equal(promptById("survey")?.chip, null);
});

test("every template card points at a prompt of its own job", () => {
  for (const [job, id] of Object.entries(CARD_PROMPT)) {
    assert.equal(promptById(id)?.job, job);
  }
});

test("each job has a headline phrase; the cycle is the spec's six", () => {
  for (const p of LANDING_PROMPTS) assert.ok(JOB_PHRASE[p.job]);
  assert.equal(CYCLING_PHRASES.length, 6);
});

test("every capsule names its department, so the arrow can build it with no questions", () => {
  for (const p of LANDING_PROMPTS.filter((x) => x.chip)) assert.match(p.sector ?? "", /^S-[A-Z]+$/, p.id);
  const power = LANDING_PROMPTS.find((x) => x.id === "power");
  assert.ok(power?.announcement?.includes("{when}"));
});
