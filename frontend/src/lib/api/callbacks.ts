import { apiFetch, apiFetchBlob } from "./http";

/** "Request a callback" for a provider the sandbox doesn't provide (lead generation).
 * See apps/api/app/routers (integrations callback requests, platform admin views). */
export type CallbackKind = "asr" | "tts" | "llm" | "telephony";
export type CallbackStatus = "new" | "contacted" | "closed";

export interface CallbackRequestBody {
  kind: CallbackKind;
  provider_id: string;
  provider_name: string;
  note?: string | null;
  contact_phone?: string | null;
}

export interface MyCallbackRequest {
  id: string;
  provider_id: string;
  provider_name?: string;
  kind?: CallbackKind;
  status: CallbackStatus;
  created_at: string;
}

export interface CallbackRequestRow {
  id: string;
  created_at: string;
  org_id?: string;
  org_name?: string | null;
  requested_by?: string | null;
  kind: CallbackKind;
  provider_id: string;
  provider_name: string;
  note?: string | null;
  contact_phone_masked?: string | null;
  status: CallbackStatus;
}

export interface CallbackSummary {
  total: number;
  last_7_days: number;
  by_kind: Record<string, number>;
  by_provider: { provider_id: string; provider_name: string; kind: string; count: number }[];
  by_day: { date: string; count: number }[];
}

export function requestCallback(body: CallbackRequestBody): Promise<{ id: string; status: CallbackStatus; created_at: string }> {
  return apiFetch("/integrations/callback-requests", { method: "POST", body: JSON.stringify(body) });
}

export async function myCallbackRequests(): Promise<MyCallbackRequest[]> {
  const data = await apiFetch<MyCallbackRequest[] | { items: MyCallbackRequest[] }>("/integrations/callback-requests/mine");
  return Array.isArray(data) ? data : (data.items ?? []);
}

export async function listCallbackRequests(params: { kind?: string; status?: string; page?: number } = {}): Promise<{
  items: CallbackRequestRow[];
  total?: number;
}> {
  const q = new URLSearchParams();
  if (params.kind) q.set("kind", params.kind);
  if (params.status) q.set("status", params.status);
  if (params.page) q.set("page", String(params.page));
  const qs = q.toString();
  const data = await apiFetch<CallbackRequestRow[] | { items: CallbackRequestRow[]; total?: number }>(
    `/platform/callback-requests${qs ? `?${qs}` : ""}`,
  );
  return Array.isArray(data) ? { items: data } : data;
}

export function callbackSummary(): Promise<CallbackSummary> {
  return apiFetch<CallbackSummary>("/platform/callback-requests/summary");
}

export function setCallbackStatus(id: string, status: CallbackStatus): Promise<unknown> {
  return apiFetch(`/platform/callback-requests/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({ status }) });
}

export function exportCallbackRequests(): Promise<Blob> {
  return apiFetchBlob("/platform/callback-requests/export.csv");
}
