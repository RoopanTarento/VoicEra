import { apiFetch } from "./http";

/** Sandbox usage limits (GET /sandbox/limits): what every workspace gets, and
 * this one's use where a limit has one. See apps/api/app/services/sandbox_limits.py. */
export interface SandboxLimits {
  /** false on installs that turned the sandbox limits off. */
  enabled: boolean;
  /** Organisations created from this network (IP address). */
  organisations: { limit: number; used: number };
  agents: { limit?: null; used: number };
  /** Call minutes today, every kind of call. */
  test_minutes: { limit: number; used: number; resets_at: string };
  /** Phone minutes today. */
  phone_minutes?: { limit: number; used: number; resets_at?: string };
  concurrency: { limit: number; used: number };
  campaigns?: { running: number; limit: number; max_numbers: number };
  call_max_seconds?: number;
  languages: string;
  knowledge_base: { max_mb: number; documents?: null; format?: string; language?: string };
  contact_lists: { max_mb: number; formats: string[] };
  /** Provider ids the platform lends every workspace (e.g. openai, openai_compatible). */
  lent_providers?: string[];
}

export function getSandboxLimits(): Promise<SandboxLimits> {
  return apiFetch<SandboxLimits>("/sandbox/limits");
}
