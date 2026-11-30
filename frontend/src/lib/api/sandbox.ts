import { apiFetch } from "./http";

/** Sandbox usage limits (GET /sandbox/limits): what every workspace gets, and
 * this one's use where a limit has one. See apps/api/app/services/sandbox_limits.py. */
export interface SandboxLimits {
  /** false on installs that turned the sandbox limits off. */
  enabled: boolean;
  /** Organisations created from this network (IP address). */
  organisations: { limit: number; used: number };
  agents: { limit: null; used: number };
  test_minutes: { limit: number; used: number; resets_at: string };
  concurrency: { limit: number; used: number };
  languages: string;
  knowledge_base: { documents: null; max_mb: number; format: string; language: string };
  contact_lists: { max_mb: number; formats: string[] };
}

export function getSandboxLimits(): Promise<SandboxLimits> {
  return apiFetch<SandboxLimits>("/sandbox/limits");
}
