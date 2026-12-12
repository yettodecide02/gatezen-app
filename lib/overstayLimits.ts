// @ts-nocheck
// lib/overstayLimits.ts
// Shared utility: fetch + save overstay limits.
//
// SAVE STRATEGY:
//   1. GET /admin/community to fetch existing community data
//   2. Merge overstayLimits into it
//   3. POST the merged payload (same shape communityConfig uses)
//
// FETCH STRATEGY:
//   GET /admin/community → res.data.data.overstayLimits
//   Falls back to DEFAULT_OVERSTAY_LIMITS silently if not set yet

import { getToken, getUser, registerLogoutCallback } from "@/lib/auth";
import { config } from "@/lib/config";
import axios from "axios";

// ── Default limits (minutes) ───────────────────────────────────
export const DEFAULT_OVERSTAY_LIMITS = {
  DELIVERY: 10,
  GUEST:    240,
  STAFF:    600,
  CAB_AUTO: 15,
  OTHER:    120,
};

// Renamed from OvstayLimits (typo fix)
export type OverstayLimits = typeof DEFAULT_OVERSTAY_LIMITS;

// ── In-memory session cache ───────────────────────────────────
// Updated immediately on save so screens always use latest values.
// Cleared on logout via clearOverstayCache().
let _memCache: OverstayLimits | null = null;

export function clearOverstayCache() {
  _memCache = null;
}

// Auto-clear cache whenever logout() is called
registerLogoutCallback(clearOverstayCache);

// ── Fetch limits ──────────────────────────────────────────────
export async function fetchOverstayLimits(): Promise<OverstayLimits> {
  if (_memCache) return { ..._memCache };

  try {
    const [token, user] = await Promise.all([getToken(), getUser()]);
    const isAdmin = user?.role === "ADMIN";
    const endpoint = isAdmin
      ? `${config.backendUrl}/admin/overstay-settings`
      : `${config.backendUrl}/resident/overstay-limits`;

    const res = await axios.get(endpoint, {
      headers: { Authorization: `Bearer ${token}` },
    });

    const data = res.data?.data || res.data || {};
    const limits = isAdmin ? (res.data?.settings ?? null) : (data.overstayLimits ?? null);

    if (limits && typeof limits === "object" && Object.keys(limits).length > 0) {
      const merged = { ...DEFAULT_OVERSTAY_LIMITS, ...limits };
      _memCache = merged;
      return { ...merged };
    }
  } catch { /* silent fallback */ }

  return { ...DEFAULT_OVERSTAY_LIMITS };
}

// ── Save limits ───────────────────────────────────────────────
export async function saveOverstayLimits(limits: OverstayLimits): Promise<{ ok: boolean; error?: string }> {
  try {
    const token = await getToken();
    const headers = { Authorization: `Bearer ${token}` };

    const res = await axios.patch(
      `${config.backendUrl}/admin/overstay-settings`,
      limits,
      { headers }
    );

    if (res.status === 200 && res.data?.settings) {
      _memCache = { ...DEFAULT_OVERSTAY_LIMITS, ...res.data.settings };
      return { ok: true };
    }

    return {
      ok:    false,
      error: res.data?.message || "Server returned an unexpected response.",
    };

  } catch (e) {
    return {
      ok:    false,
      error: e?.response?.data?.message || e?.message || "Network error. Please try again.",
    };
  }
}

// ── Helpers ────────────────────────────────────────────────────
export function getLimit(limits: OverstayLimits, type?: string): number {
  const key = type?.toUpperCase() ?? "";
  return limits[key] ?? limits.OTHER ?? DEFAULT_OVERSTAY_LIMITS.OTHER;
}

/**
 * Returns true if the visitor is currently overstaying.
 * Fixed: previously used boolean coercion on checkInAt that caused
 * incorrect date fallback to expectedAt.
 */
export function isOverstay(visitor: any, limits: OverstayLimits): boolean {
  const checkInAt  = visitor.checkInAt;
  const checkOutAt = visitor.checkOutAt;
  const status     = visitor.status?.toLowerCase();

  // Must have an actual check-in timestamp
  if (!checkInAt) return false;
  // Already left — not an overstay
  if (checkOutAt || status === "checked_out") return false;

  const mins  = Math.floor((Date.now() - new Date(checkInAt).getTime()) / 60000);
  const limit = getLimit(limits, visitor.visitorType);
  return mins > limit;
}

export function formatDuration(mins: number): string {
  if (mins < 60) return `${mins} min${mins !== 1 ? "s" : ""}`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `${h}h ${m}m` : `${h} hr${h !== 1 ? "s" : ""}`;
}
