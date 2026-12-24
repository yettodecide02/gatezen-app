// @ts-nocheck
import axios from "axios";
import { NativeModules, Platform } from "react-native";
import supabase from "@/lib/supabase";
import { config } from "@/lib/config";
import { getToken } from "@/lib/auth";
import queryClient from "@/lib/queryClient";
import { queryKeys } from "@/lib/queryKeys";

export type CallType = "R2R" | "R2G" | "G2R";

export type CallEventType =
  | "call:incoming"
  | "call:accepted"
  | "call:rejected"
  | "call:busy"
  | "call:ended"
  | "call:sdp_offer"
  | "call:sdp_answer"
  | "call:ice_candidate";

/**
 * Payload for WebRTC SDP exchange events (call:sdp_offer / call:sdp_answer).
 */
export interface WebRTCPayload {
  callId: string;
  senderId?: string;
  sdp: { type: string; sdp: string };
}

/**
 * Payload for Trickle ICE candidate exchange (call:ice_candidate).
 */
export interface IceCandidatePayload {
  callId: string;
  senderId?: string;
  candidate: {
    candidate: string;
    sdpMid?: string | null;
    sdpMLineIndex?: number | null;
  };
}

export interface CallPayload {
  callId: string;
  callType: CallType;
  callerId: string;
  callerName: string;
  callerUnit?: string;
  callerBlock?: string;
  receiverId: string;
  receiverName?: string;
  senderId?: string;
}

export interface CallRoomHandle {
  send: (
    type: CallEventType,
    payload: CallPayload | WebRTCPayload | IceCandidatePayload,
  ) => Promise<void>;
  leave: () => void;
}

export function generateCallId(): string {
  return `cid_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

// ── Active call state & concurrent caller notifications ──────────────────────
let _activeCallId: string | null = null;
const _busyMissedListeners = new Set<(callerName: string) => void>();

export function setActiveCallId(callId: string | null): void {
  _activeCallId = callId;
  if (Platform.OS === "android") {
    try {
      NativeModules.IntercomState?.setInCall(Boolean(callId), callId);
    } catch {}
  }
}

export function getActiveCallId(): string | null {
  return _activeCallId;
}

export function emitBusyMissedCall(callerName: string): void {
  _busyMissedListeners.forEach((cb) => {
    try {
      cb(callerName);
    } catch {}
  });
}

export function subscribeBusyMissedCalls(
  cb: (callerName: string) => void,
): () => void {
  _busyMissedListeners.add(cb);
  return () => {
    _busyMissedListeners.delete(cb);
  };
}

/**
 * Subscribe only to new incoming calls addressed to a user.
 * Uses a dedicated channel (no callId) so the listener can be established
 * before any call exists — used by the global layout-level listener.
 * Returns a cleanup function that unsubscribes.
 */
export function subscribeToIncomingCalls(
  userId: string,
  onIncoming: (payload: CallPayload) => void,
): () => void {
  const ch = supabase
    .channel(`intercom:incoming:${userId}`)
    .on("broadcast", { event: "call:incoming" }, ({ payload }) => {
      onIncoming(payload as CallPayload);
    })
    .subscribe();
  return () => supabase.removeChannel(ch);
}

/**
 * Join a persistent, call-scoped signaling room (`intercom:room:${callId}`).
 * Both caller and receiver subscribe once on entering CallScreen, so every
 * subsequent message (accepted, SDP offer/answer, trickle ICE candidates, end)
 * is sent immediately without opening/closing ephemeral channels.
 */
export function joinCallRoom(
  callId: string,
  currentUserId: string,
  onEvent: (type: CallEventType, payload: any) => void,
): CallRoomHandle {
  const ch = supabase.channel(`intercom:room:${callId}`, {
    config: { broadcast: { self: false } },
  });

  let isSubscribed = false;
  let left = false;

  const readyPromise = new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Room subscribe timeout")), 8000);
    ch
      .on("broadcast", { event: "*" }, ({ event, payload }) => {
        if (left) return;
        if (payload?.senderId && payload.senderId === currentUserId) return;
        onEvent(event as CallEventType, payload);
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          isSubscribed = true;
          clearTimeout(timer);
          resolve();
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          clearTimeout(timer);
          reject(new Error(status));
        }
      });
  });

  // Prevent unhandled rejection if caller leaves before subscribing
  readyPromise.catch(() => {});

  return {
    send: async (type, payload) => {
      if (left) return;
      if (!isSubscribed) {
        await readyPromise;
      }
      if (left) return;
      await ch.send({
        type: "broadcast",
        event: type,
        payload: { ...payload, senderId: currentUserId },
      });
    },
    leave: () => {
      if (left) return;
      left = true;
      // Short grace delay lets any final call:ended/call:rejected flush over WS
      setTimeout(() => {
        supabase.removeChannel(ch);
      }, 200);
    },
  };
}

/**
 * Legacy helper: send a call event to another user's ephemeral channel.
 * Used as fallback if the room handle is unavailable.
 */
async function sendToUser(
  userId: string,
  callId: string,
  type: CallEventType,
  payload: CallPayload | WebRTCPayload | IceCandidatePayload,
): Promise<void> {
  const ch = supabase.channel(`intercom:${userId}:${callId}`);
  try {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Timeout")), 8000);
      ch.subscribe((status) => {
        if (status === "SUBSCRIBED") {
          clearTimeout(timer);
          resolve();
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          clearTimeout(timer);
          reject(new Error(status));
        }
      });
    });

    await ch.send({ type: "broadcast", event: type, payload });
    await new Promise((r) => setTimeout(r, 150));
  } finally {
    supabase.removeChannel(ch);
  }
}

/** Send call:incoming to the receiver's dedicated incoming-call channel. */
export const initiateCall = async (p: CallPayload) => {
  const ch = supabase.channel(`intercom:incoming:${p.receiverId}`);
  const isSelfChannel = p.receiverId === p.callerId;
  try {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Timeout")), 8000);
      ch.subscribe((status) => {
        if (status === "SUBSCRIBED") {
          clearTimeout(timer);
          resolve();
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          clearTimeout(timer);
          reject(new Error(status));
        }
      });
    });
    await ch.send({ type: "broadcast", event: "call:incoming", payload: p });
    await new Promise((r) => setTimeout(r, 150));
  } finally {
    if (!isSelfChannel) {
      supabase.removeChannel(ch);
    }
  }
};

/** Send call:accepted to the caller. */
export const acceptCall = (p: CallPayload, room?: CallRoomHandle | null) =>
  room
    ? room.send("call:accepted", p)
    : sendToUser(p.callerId, p.callId, "call:accepted", p);

/** Send call:rejected to the caller. */
export const rejectCall = (p: CallPayload, room?: CallRoomHandle | null) =>
  room
    ? room.send("call:rejected", p)
    : sendToUser(p.callerId, p.callId, "call:rejected", p);

/**
 * Tell a 2nd/3rd caller on their call room that the receiver is currently busy
 * on another call (or already ringing).
 */
export async function busyCall(
  p: CallPayload,
  currentUserId?: string,
): Promise<void> {
  if (!p?.callId) return;
  const ch = supabase.channel(`intercom:room:${p.callId}`, {
    config: { broadcast: { self: false } },
  });
  try {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Timeout")), 5000);
      ch.subscribe((status) => {
        if (status === "SUBSCRIBED") {
          clearTimeout(timer);
          resolve();
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          clearTimeout(timer);
          reject(new Error(status));
        }
      });
    });
    await ch.send({
      type: "broadcast",
      event: "call:busy",
      payload: { ...p, senderId: currentUserId ?? p.receiverId },
    });
    await new Promise((r) => setTimeout(r, 150));
  } finally {
    supabase.removeChannel(ch);
  }
}

/** Send call:ended to the other party. */
export const endCall = (
  otherUserId: string,
  p: CallPayload,
  room?: CallRoomHandle | null,
) =>
  room
    ? room.send("call:ended", p)
    : sendToUser(otherUserId, p.callId, "call:ended", p);

/** Send SDP offer from caller to receiver. */
export const sendSdpOffer = (
  targetUserId: string,
  p: WebRTCPayload,
  room?: CallRoomHandle | null,
) =>
  room
    ? room.send("call:sdp_offer", p)
    : sendToUser(targetUserId, p.callId, "call:sdp_offer", p);

/** Send SDP answer from receiver to caller. */
export const sendSdpAnswer = (
  targetUserId: string,
  p: WebRTCPayload,
  room?: CallRoomHandle | null,
) =>
  room
    ? room.send("call:sdp_answer", p)
    : sendToUser(targetUserId, p.callId, "call:sdp_answer", p);

/** Send a Trickle ICE candidate to the peer. */
export const sendIceCandidate = (
  targetUserId: string,
  p: IceCandidatePayload,
  room?: CallRoomHandle | null,
) =>
  room
    ? room.send("call:ice_candidate", p)
    : sendToUser(targetUserId, p.callId, "call:ice_candidate", p);

/**
 * Send a push notification to the call receiver so they get an alert
 * even when their app is running in the background or closed.
 */
export async function notifyCallReceiver(
  payload: CallPayload,
  token: string | null,
): Promise<void> {
  if (!token || !payload.receiverId) return;
  try {
    await axios.post(
      `${config.backendUrl}/intercom/notify`,
      {
        receiverId: payload.receiverId,
        callerId: payload.callerId,
        callerName: payload.callerName,
        callId: payload.callId,
        callType: payload.callType,
        callerUnit: payload.callerUnit ?? "",
        callerBlock: payload.callerBlock ?? "",
      },
      { headers: { Authorization: `Bearer ${token}` } },
    );
  } catch (err) {
    console.warn(
      "[Intercom] notifyCallReceiver failed (push not delivered):",
      err,
    );
  }
}

/**
 * Tell the receiver (via push) that the caller cancelled before they answered.
 */
export async function notifyCallCancelled(
  payload: CallPayload,
  token: string | null,
): Promise<void> {
  if (!token || !payload.receiverId) return;
  try {
    await axios.post(
      `${config.backendUrl}/intercom/notify-cancel`,
      {
        receiverId: payload.receiverId,
        callId: payload.callId,
        callerName: payload.callerName,
      },
      { headers: { Authorization: `Bearer ${token}` } },
    );
  } catch {
    // Non-critical
  }
}

// ── Call History & Android Call Display Permissions ──────────────────────────

export type CallLogStatus =
  | "INITIATED"
  | "ACCEPTED"
  | "REJECTED"
  | "MISSED"
  | "ENDED"
  | "BUSY";

export type CallHistoryFilter = "all" | "missed" | "incoming" | "outgoing";

export interface CallHistoryItem {
  id: string;
  callId: string;
  callType: CallType;
  direction: "incoming" | "outgoing";
  status: CallLogStatus;
  durationSec: number;
  startedAt: string;
  answeredAt: string | null;
  endedAt: string | null;
  peer: {
    id: string;
    name: string;
    role: string;
    unitNumber: string | null;
    blockName: string | null;
  };
}

export async function recordCallEvent(
  params: {
    callId: string;
    callType?: CallType;
    callerId?: string;
    receiverId?: string;
    status: CallLogStatus;
    durationSec?: number;
  },
  token?: string | null,
): Promise<void> {
  if (!params.callId) return;
  try {
    const authToken = token ?? (await getToken());
    if (!authToken) return;
    await axios.post(`${config.backendUrl}/intercom/history`, params, {
      headers: { Authorization: `Bearer ${authToken}` },
      timeout: 5000,
    });
    queryClient.invalidateQueries({ queryKey: queryKeys.intercom.all });
  } catch {
    // Non-critical — never block call flow on history logging
  }
}

export async function fetchCallHistory(
  token: string,
  filter: CallHistoryFilter = "all",
  limit = 50,
): Promise<CallHistoryItem[]> {
  const res = await axios.get(`${config.backendUrl}/intercom/history`, {
    params: { filter, limit },
    headers: { Authorization: `Bearer ${token}` },
  });
  return Array.isArray(res.data?.calls) ? res.data.calls : [];
}

export interface CallDisplayPermissions {
  canDrawOverlays: boolean;
  canUseFullScreenIntent: boolean;
  sdkInt: number;
}

export async function getCallDisplayPermissions(): Promise<CallDisplayPermissions> {
  if (Platform.OS !== "android" || !NativeModules.IntercomState?.getCallDisplayPermissions) {
    return { canDrawOverlays: true, canUseFullScreenIntent: true, sdkInt: 0 };
  }
  try {
    return await NativeModules.IntercomState.getCallDisplayPermissions();
  } catch {
    return { canDrawOverlays: true, canUseFullScreenIntent: true, sdkInt: 0 };
  }
}

export function openOverlaySettings(): void {
  if (Platform.OS === "android") {
    try {
      NativeModules.IntercomState?.openOverlaySettings?.();
    } catch {}
  }
}

export function openFullScreenIntentSettings(): void {
  if (Platform.OS === "android") {
    try {
      NativeModules.IntercomState?.openFullScreenIntentSettings?.();
    } catch {}
  }
}
