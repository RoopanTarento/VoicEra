"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CallSummary } from "@/components/try/CallSummary";
import { Creating, type CreatedAgent } from "@/components/try/Creating";
import { Landing } from "@/components/try/Landing";
import { LiveCall, type EndedCall } from "@/components/try/LiveCall";
import { PackageBuilderFrame, SaveToAgents } from "@/components/try/PackageBuilderFrame";
import { PhoneLive, PhoneStart } from "@/components/try/PhoneCall";
import { Ready } from "@/components/try/Ready";
import { SandboxFeatures, firstAgentBuilt } from "@/components/try/SandboxFeatures";
import {
  DeliveryQuestion,
  KnowledgeQuestion,
  LanguageQuestion,
  SectorQuestion,
  keptCards,
  newSetup,
  toAnswers,
  type Delivery,
  type Setup,
} from "@/components/try/SetupQuestions";
import { SignUpMenu } from "@/components/try/SignUpMenu";
import { TryHeader, type TryStep } from "@/components/try/TryHeader";
import { VoicePreloader } from "@/components/try/VoiceWave";
import { ApiError } from "@/lib/api/http";
import {
  canCall,
  freePhoneCallUsed,
  getDemoSources,
  getTryCatalogue,
  markFreePhoneCallUsed,
  prepareTryCall,
  registerTryCall,
  routeDescription,
  saveDemoDraft,
  saveTriedAgent,
  startPhoneCall,
  translateLines,
  type DemoSources,
  type PhoneCallStarted,
  type TryCatalogue,
} from "@/lib/api/try-agent";
import { getSession } from "@/lib/auth-storage";

const noSubscribe = () => () => {};

export type Stage = "landing" | "q1" | "q2" | "q3" | "q4" | "creating" | "ready" | "call" | "phone" | "summary";

const STEP: Partial<Record<Stage, TryStep>> = { q1: 1, q2: 1, q3: 1, q4: 1, creating: 1, ready: 2, summary: 3 };

/** The agent builder: describe the agent or pick one of six templates → four
 * questions (department, knowledge, language, browser or phone) → the agent is
 * assembled from the knowledge base → test call → how it went.
 *
 * ``public`` is the no-login landing page: the first phone call is free, and
 * the way on is signing up (the agent is kept for the new workspace).
 * ``workspace`` is the Package Builder inside the sandbox: phone calls come
 * from the sandbox's number, and the agent is saved straight to Agents. */
export function TryFlow({ mode = "public" }: { mode?: "public" | "workspace" }) {
  const workspace = mode === "workspace";
  const router = useRouter();
  const [stage, setStage] = useState<Stage>("landing");
  const [catalogue, setCatalogue] = useState<TryCatalogue | null>(null);
  const [loadError, setLoadError] = useState("");
  const [description, setDescription] = useState("");
  const [routing, setRouting] = useState(false);
  const [routeNotice, setRouteNotice] = useState("");
  const [setup, setSetup] = useState<Setup | null>(null);
  const [sources, setSources] = useState<DemoSources | null>(null);
  const [created, setCreated] = useState<CreatedAgent | null>(null);
  const [greeting, setGreeting] = useState("");
  const [opening, setOpening] = useState("");
  const [english, setEnglish] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState("");
  const [ended, setEnded] = useState<EndedCall | null>(null);
  const [triedOnce, setTriedOnce] = useState(false);
  const [delivery, setDelivery] = useState<Delivery>("browser");
  const [phoneCall, setPhoneCall] = useState<PhoneCallStarted | null>(null);
  const [phoneBlocked, setPhoneBlocked] = useState(false);
  const [freeUsedNow, setFreeUsedNow] = useState(false);
  const [showFeatures, setShowFeatures] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  // Read after hydration (the server never has a session, nor the query string).
  const signedIn = useSyncExternalStore(noSubscribe, () => Boolean(getSession()), () => false);
  const review = useSyncExternalStore(noSubscribe, () => new URLSearchParams(window.location.search).get("review") === "1", () => false);
  const freeUsedBefore = useSyncExternalStore(noSubscribe, freePhoneCallUsed, () => false);
  // Signed out only: this browser already had its free phone call (the server enforces it).
  const freeUsed = !workspace && (freeUsedNow || freeUsedBefore);

  useEffect(() => {
    getTryCatalogue()
      .then(setCatalogue)
      .catch((err) => setLoadError(err instanceof Error ? err.message : "Couldn't load the page."));
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [stage]);

  const template = catalogue?.templates.find((t) => t.template_id === setup?.templateId) ?? null;
  const sector = catalogue?.sectors.find((s) => s.sector_id === setup?.sectorId) ?? null;
  const languageName = catalogue?.languages.find((l) => l.code === setup?.language)?.name ?? "";
  const answers = useMemo(() => (setup ? toAnswers(setup) : null), [setup]);
  const phoneAvailable = Boolean(workspace ? catalogue?.phone?.workspace_available : catalogue?.phone?.available);
  const callerId = (workspace ? catalogue?.phone?.workspace_caller_id : catalogue?.phone?.caller_id) ?? null;
  const onPhone = delivery === "phone" && phoneAvailable;
  const switchToBrowser = useCallback(() => {
    setDelivery("browser");
    setPhoneBlocked(false);
    setStartError("");
  }, []);

  // A new sector means a new card list, so earlier unticks no longer apply.
  const patch = useCallback(
    (p: Partial<Setup>) =>
      setSetup((s) => (s ? { ...s, ...p, ...(p.sectorId && p.sectorId !== s.sectorId ? { excludedCards: [] } : {}) } : s)),
    [],
  );

  // Q1/Q2 content for the chosen template and sector; prefill what the sheet has.
  const sourceKey = setup?.sectorId ? `${setup.templateId}|${setup.sectorId}` : "";
  useEffect(() => {
    if (!sourceKey) return;
    const [templateId, sectorId] = sourceKey.split("|");
    let cancelled = false;
    getDemoSources(templateId, sectorId)
      .then((src) => {
        if (cancelled) return;
        setSources(src);
        setSetup((s) => {
          if (!s || s.templateId !== templateId || s.sectorId !== sectorId) return s;
          return {
            ...s,
            announcement: s.announcement || src.announcement || "",
            audience: s.audience || src.audience || "",
            reminder: s.reminder || src.reminder || "",
            excludedCards: src.cards.items ? s.excludedCards.filter((id) => src.cards.items?.some((c) => c.card_id === id)) : s.excludedCards,
            serviceCardId: s.serviceCardId && src.services?.some((x) => x.card_id === s.serviceCardId) ? s.serviceCardId : (src.service_match ?? src.services?.[0]?.card_id ?? null),
            surveyQuestions: null,
            complaintFlows: null,
          };
        });
      })
      .catch(() => !cancelled && setSources(null));
    return () => {
      cancelled = true;
      setSources(null);
    };
  }, [sourceKey]);

  function defaultLanguage(c: TryCatalogue, wanted: string | null): string | null {
    const ok = (code: string | null) => (code && canCall(c.languages.find((l) => l.code === code)) ? code : null);
    return ok(wanted) ?? ok(c.demo_language);
  }

  function startTemplate(templateId: string) {
    if (!catalogue) return;
    setRouteNotice("");
    setSetup({ ...newSetup(templateId), language: defaultLanguage(catalogue, null) });
    setStage("q1");
  }

  async function routeAndStart() {
    if (!catalogue || !description.trim()) return;
    setRouting(true);
    setRouteNotice("");
    try {
      const r = await routeDescription(description.trim());
      if (!r.template_id) {
        setRouteNotice(r.reason || "That isn't something a public-service agent can do. Try describing it differently, or pick a template.");
        return;
      }
      const sectorId = r.sector_id;
      setSetup({
        ...newSetup(r.template_id),
        sectorId,
        topic: r.topic,
        language: defaultLanguage(catalogue, r.language),
      });
      // The router's ask_next decides which question opens; Q2 is always shown
      // once there is a sector, so the visitor sees what the agent will know.
      setStage(!sectorId ? "q1" : r.ask_next === "q3" ? "q3" : "q2");
    } catch (err) {
      setRouteNotice(err instanceof Error ? err.message : "Couldn't read that just now. Pick a template instead.");
    } finally {
      setRouting(false);
    }
  }

  function keepDraft(text: string, name: string) {
    // The public builder keeps the agent for the visitor's new workspace; inside
    // the sandbox it's saved directly, so nothing is left for Agents to pick up.
    if (!workspace && answers) saveDemoDraft({ answers, greeting: text, label: name });
  }

  function onCreated(result: CreatedAgent) {
    setCreated(result);
    setGreeting(result.agent.greeting);
    setOpening(result.prepared.opening || result.agent.opening);
    setEnglish(result.agent.opening_english);
    setStale(false);
    setPhoneBlocked(false);
    keepDraft(result.agent.greeting, result.agent.name);
    if (!workspace && firstAgentBuilt()) setShowFeatures(true);
    setStage("ready");
  }

  /** The preview agent to call: a fresh one when the greeting changed since the last. */
  async function current(): Promise<CreatedAgent | null> {
    if (!created || !answers) return null;
    if (!stale) return created;
    const prepared = await prepareTryCall(answers, greeting);
    setOpening(prepared.opening);
    setStale(false);
    return { ...created, prepared };
  }

  async function startCall() {
    if (!created || !answers) return;
    setStarting(true);
    setStartError("");
    try {
      let next = (await current()) ?? created;
      // The first browser call uses the call id registered while the agent was made.
      if (stale || triedOnce) {
        next = { ...next, callId: (await registerTryCall(next.prepared.agent_id, next.prepared.preview_token)).call_id };
      }
      setCreated(next);
      setTriedOnce(true);
      setStage("call");
    } catch (err) {
      setStartError(err instanceof Error ? err.message : "Couldn't start the call.");
    } finally {
      setStarting(false);
    }
  }

  async function startPhone(phone: string) {
    if (!created || !answers) return;
    setStarting(true);
    setStartError("");
    try {
      const next = (await current()) ?? created;
      const started = await startPhoneCall(next.prepared.agent_id, next.prepared.preview_token, phone, workspace);
      if (!workspace) {
        markFreePhoneCallUsed();
        setFreeUsedNow(true);
      }
      // The summary reads this call's record.
      setCreated({ ...next, callId: started.call_id });
      setPhoneCall(started);
      setTriedOnce(true);
      setStage("phone");
    } catch (err) {
      if (!workspace && err instanceof ApiError && err.status === 403) {
        // The free phone call was already used (on this network or this number).
        markFreePhoneCallUsed();
        setFreeUsedNow(true);
        setPhoneBlocked(true);
      } else {
        setStartError(err instanceof Error ? err.message : "Couldn't place the call.");
      }
    } finally {
      setStarting(false);
    }
  }

  const onPhoneEnded = useCallback((seconds: number) => {
    setEnded({ seconds, transcript: [] });
    setStage("summary");
  }, []);

  const callRef = useMemo(
    () => (created ? { agent_id: created.prepared.agent_id, preview_token: created.prepared.preview_token, call_id: created.callId } : null),
    [created],
  );

  function changeGreeting(text: string) {
    if (!created || !answers || text === greeting) return;
    const notice = created.agent.notice;
    setGreeting(text);
    // What will be spoken: the new greeting, with the notice before its last sentence (as the server adds it).
    const parts = text.split(/(?<=[.?!।])\s+/).filter(Boolean);
    setOpening(parts.length > 1 ? [...parts.slice(0, -1), notice, parts.at(-1)].join(" ") : `${text} ${notice}`);
    setEnglish(null);
    setStale(true);
    keepDraft(text, created.agent.name);
    if (answers.language !== "en") {
      translateLines(answers.language, [text])
        .then(({ english: out }) => setEnglish(out[0] ? `${out[0]} (+ the AI and demo notice)` : null))
        .catch(() => {});
    }
  }

  async function saveToAgents() {
    if (!answers || !created || saving) return;
    setSaving(true);
    setSaveError("");
    try {
      const saved = await saveTriedAgent({ answers, greeting, label: created.agent.name, savedAt: Date.now() });
      router.push(`/dashboard?saved=${encodeURIComponent(saved.name)}`);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Couldn't save the agent.");
      setSaving(false);
    }
  }

  const agentLabel = [template?.name, sector?.name, languageName].filter(Boolean).join(" · ");
  const back = () => setStage(ended ? "summary" : "ready");
  const live = stage === "call" || stage === "phone";
  const rightOfHeader = signedIn ? (
    <Link
      href="/dashboard"
      className="inline-flex items-center rounded-v-md bg-v-fg px-4 py-2 text-[14px] font-semibold text-white transition-colors hover:bg-v-accent"
    >
      Open workspace
    </Link>
  ) : (
    <SignUpMenu />
  );
  const header = live ? (
    <TryHeader right={<span className="text-v-muted-2">{agentLabel}</span>} />
  ) : (
    <TryHeader step={STEP[stage]} onLogo={() => setStage("landing")} right={stage === "creating" ? null : rightOfHeader} />
  );

  let body: React.ReactNode = null;
  if (!catalogue) {
    body = loadError ? (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-16 text-center">
        <span className="text-[15px] text-v-danger">{loadError}</span>
        <button type="button" onClick={() => window.location.reload()} className="text-[14px] font-semibold text-v-accent hover:text-v-accent-deep">
          Try again
        </button>
      </div>
    ) : (
      <VoicePreloader />
    );
  } else if (stage === "landing" || !setup || !template) {
    body = (
      <Landing
        templates={catalogue.templates}
        description={description}
        onDescription={setDescription}
        onBuild={() => void routeAndStart()}
        onTemplate={startTemplate}
        routing={routing}
        notice={routeNotice}
        workspace={workspace}
      />
    );
  } else if (stage === "q1") {
    body = (
      <SectorQuestion
        template={template}
        sectors={catalogue.sectors}
        setup={setup}
        onSetup={patch}
        onBack={() => setStage("landing")}
        onNext={() => setStage("q2")}
        backLabel={workspace ? "Packages" : undefined}
      />
    );
  } else if (stage === "q2" && sector) {
    body = (
      <KnowledgeQuestion
        template={template}
        sector={sector}
        sources={sources}
        setup={setup}
        onSetup={patch}
        onBack={() => setStage("q1")}
        onNext={() => setStage("q3")}
      />
    );
  } else if (stage === "q3") {
    body = (
      <LanguageQuestion
        template={template}
        catalogue={catalogue}
        selected={setup.language}
        onChange={(language) => patch({ language })}
        onBack={() => setStage(setup.sectorId ? "q2" : "q1")}
        onNext={() => setStage(setup.sectorId ? "q4" : "q1")}
      />
    );
  } else if (stage === "q4") {
    body = (
      <DeliveryQuestion
        template={template}
        delivery={onPhone ? "phone" : "browser"}
        onChange={(d) => {
          setDelivery(d);
          setPhoneBlocked(false);
        }}
        phoneAvailable={phoneAvailable}
        callerId={callerId}
        freeCallUsed={freeUsed}
        workspace={workspace}
        onBack={() => setStage("q3")}
        onNext={() => {
          if (!phoneAvailable) setDelivery("browser");
          setEnded(null);
          setTriedOnce(false);
          setCreated(null);
          setStage("creating");
        }}
      />
    );
  } else if (stage === "creating" && answers) {
    body = (
      <Creating
        answers={answers}
        languageName={languageName}
        expectedCards={sources ? keptCards(setup, sources) + setup.added.reduce((n, a) => n + a.card_count, 0) : null}
        onDone={onCreated}
        onBack={() => setStage("q4")}
      />
    );
  } else if (stage === "ready" && created && answers) {
    body = (
      <Ready
        templateName={created.agent.template.name}
        languageName={languageName}
        sectorName={created.agent.sector.name}
        cards={created.agent.cards}
        language={answers.language}
        opening={opening}
        english={english}
        greeting={greeting}
        notice={created.agent.notice}
        role={created.agent.role}
        onGreeting={changeGreeting}
        onChangeSources={() => setStage("q2")}
        onStart={() => void startCall()}
        starting={starting}
        error={startError}
        startNote={workspace ? "Uses your microphone. Save it to Agents whenever it sounds right." : undefined}
        callArea={
          onPhone ? (
            <PhoneStart
              callerId={callerId}
              workspace={workspace}
              starting={starting}
              blocked={!workspace && (phoneBlocked || freeUsed)}
              onCall={(phone) => void startPhone(phone)}
              onBrowser={switchToBrowser}
            />
          ) : undefined
        }
        extra={workspace ? <SaveToAgents onSave={() => void saveToAgents()} saving={saving} error={saveError} /> : null}
      />
    );
  } else if (stage === "call" && created && answers) {
    body = (
      <LiveCall
        key={created.callId}
        orgId={created.prepared.org_id}
        agentId={created.prepared.agent_id}
        callId={created.callId}
        previewToken={created.prepared.preview_token}
        language={answers.language}
        maxSeconds={created.prepared.max_call_seconds}
        role={created.agent.role}
        review={review}
        onEnded={(call) => {
          setEnded(call);
          setStage("summary");
        }}
        onFailed={back}
      />
    );
  } else if (stage === "phone" && created && phoneCall && callRef) {
    body = (
      <PhoneLive
        key={phoneCall.call_id}
        callRef={callRef}
        to={phoneCall.to}
        role={created.agent.role}
        maxSeconds={phoneCall.max_call_seconds}
        onEnded={onPhoneEnded}
      />
    );
  } else if (stage === "summary" && ended && created && answers && callRef) {
    body = (
      <CallSummary
        key={created.callId}
        call={ended}
        callRef={callRef}
        language={answers.language}
        languageName={languageName}
        // On the phone, "Call again" goes back to the number (or, once the free call is used, to signing up).
        onCallAgain={() => {
          if (onPhone) setStage("ready");
          else void startCall();
        }}
        callAgainLabel={onPhone ? "Call my phone again" : "Call again"}
        onAnotherLanguage={() => setStage("q3")}
        onSignIn={() => router.push("/signup")}
        launch={workspace ? <SaveToAgents panel onSave={() => void saveToAgents()} saving={saving} error={saveError} /> : undefined}
      />
    );
  }

  if (workspace) {
    return (
      <PackageBuilderFrame
        stage={stage}
        templateName={template?.name ?? null}
        sectorName={sector?.name ?? null}
        cards={created ? created.agent.cards : sources && setup ? keptCards(setup, sources) : null}
        languageName={setup?.language ? languageName : null}
        delivery={stage === "landing" || !setup ? null : onPhone ? "phone" : "browser"}
        onRestart={() => setStage("landing")}
      >
        {body}
      </PackageBuilderFrame>
    );
  }

  return (
    <div className="flex min-h-screen w-full flex-col bg-v-bg text-v-fg">
      {header}
      <main className="flex w-full flex-1 flex-col">{body}</main>
      {showFeatures && created && stage === "ready" ? (
        <SandboxFeatures agentName={created.agent.name} onClose={() => setShowFeatures(false)} />
      ) : null}
    </div>
  );
}
