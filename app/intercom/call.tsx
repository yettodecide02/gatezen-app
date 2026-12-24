// @ts-nocheck
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  BackHandler,
  Platform,
  Pressable,
  Text,
  Vibration,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { Audio } from "expo-av";
import * as Notifications from "expo-notifications";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Colors } from "@/constants/Colors";
import { getToken, getUser } from "@/lib/auth";
import { config } from "@/lib/config";
import {
  acceptCall,
  endCall,
  initiateCall,
  joinCallRoom,
  notifyCallCancelled,
  notifyCallReceiver,
  recordCallEvent,
  rejectCall,
  sendIceCandidate,
  sendSdpAnswer,
  sendSdpOffer,
  setActiveCallId,
  subscribeBusyMissedCalls,
} from "@/lib/intercom";
import type {
  CallPayload,
  CallRoomHandle,
  CallType,
  IceCandidatePayload,
  WebRTCPayload,
} from "@/lib/intercom";

let mediaDevices: any = null;
let RTCPeerConnection: any = null;
let RTCSessionDescription: any = null;
let RTCIceCandidate: any = null;
try {
  const WebRTC = require("react-native-webrtc");
  mediaDevices = WebRTC.mediaDevices;
  RTCPeerConnection = WebRTC.RTCPeerConnection;
  RTCSessionDescription = WebRTC.RTCSessionDescription;
  RTCIceCandidate = WebRTC.RTCIceCandidate;
} catch {
  // Native module not available – calling features will be disabled
}

// react-native-incall-manager: manages audio routing (speaker vs earpiece)
// on both iOS and Android during an active call.
let InCallManager: any = null;
try {
  const icm = require("react-native-incall-manager");
  InCallManager = icm.default ?? icm.InCallManager ?? icm;
} catch {
  // Not installed — speaker toggle falls back to expo-av on iOS only
}

type CallMode = "outgoing" | "incoming" | "active" | "busy" | "declined" | "ended";

const AVATAR_COLORS = [
  "#6366F1",
  "#3B82F6",
  "#10B981",
  "#F59E0B",
  "#8B5CF6",
  "#EC4899",
];
function avatarColor(name = "") {
  let h = 0;
  for (let i = 0; i < name.length; i++) h += name.charCodeAt(i);
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}
function getInitials(name = "") {
  return (
    name
      .split(" ")
      .map((n) => n[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || "?"
  );
}
function fmtDuration(sec: number) {
  const m = Math.floor(sec / 60)
    .toString()
    .padStart(2, "0");
  const s = (sec % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

const CALL_TYPE_LABEL: Record<string, string> = {
  R2G: "RESIDENT  →  GATEKEEPER",
  G2R: "GATEKEEPER  →  RESIDENT",
  R2R: "RESIDENT  →  RESIDENT",
};

/** Ring timeout for outgoing calls (ms). */
const RING_TIMEOUT_MS = 30_000;
/** Safety ring timeout for incoming calls in case caller disconnects silently. */
const INCOMING_TIMEOUT_MS = 35_000;
/** Max age for an incoming push notification before treating it as expired. */
const STALE_CALL_AGE_MS = 45_000;
/** Max wait after Accept for WebRTC handshake/ICE before assuming caller left. */
const CONNECT_TIMEOUT_MS = 12_000;

function buildIceConfig() {
  const servers: RTCIceServer[] = [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ];
  const turnUser = config.turnUsername;
  const turnCred = config.turnCredential;
  if (turnUser && turnCred) {
    // Add all TURN variants (UDP, TCP, TLS) for maximum NAT traversal coverage.
    const urls: string[] = [];
    if (config.turnUrl) urls.push(config.turnUrl);
    if (config.turnUrlTcp) urls.push(config.turnUrlTcp);
    if (config.turnUrlTls) urls.push(config.turnUrlTls);
    if (urls.length > 0) {
      servers.push({ urls, username: turnUser, credential: turnCred });
    }
  }
  return { iceServers: servers };
}
const STUN_CONFIG = buildIceConfig();

export default function CallScreen() {
  const params = useLocalSearchParams<{
    mode: "outgoing" | "incoming";
    callId: string;
    callType: string;
    peerId: string;
    peerName: string;
    peerUnit?: string;
    peerBlock?: string;
    sentAt?: string;
    autoAccept?: string;
  }>();

  const insets = useSafeAreaInsets();
  const tint = Colors.dark.tintText;
  const darkBg = Colors.dark.background;
  const darkMuted = Colors.dark.muted;
  const darkBorder = Colors.dark.border;

  const [callMode, setCallMode] = useState<CallMode>(
    (params.mode as CallMode) ?? "outgoing",
  );
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [duration, setDuration] = useState(0);
  const durationRef = useRef(0);
  const [mediaConnected, setMediaConnected] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeaker, setIsSpeaker] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [busyMissedNotice, setBusyMissedNotice] = useState<string | null>(null);

  const currentUserRef = useRef<any>(null);
  const callModeRef = useRef<CallMode>(callMode);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const ringTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const incomingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const connectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exitTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initiatedRef = useRef(false);
  const acceptedRef = useRef(false);
  const autoAcceptedRef = useRef(false);
  const navigatedAwayRef = useRef(false);

  const roomRef = useRef<CallRoomHandle | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<any>(null);
  const ringRef = useRef<any>(null);
  const ringingActiveRef = useRef(false);

  const prewarmPromiseRef = useRef<Promise<void> | null>(null);
  const audioReadyRef = useRef(false);
  const canSendIceRef = useRef(false);
  const localIceQueueRef = useRef<any[]>([]);
  const hasRemoteDescRef = useRef(false);
  const pendingRemoteIceRef = useRef<any[]>([]);
  const pendingOfferRef = useRef<any>(null);

  useEffect(() => {
    callModeRef.current = callMode;
    if (callMode === "outgoing" || callMode === "incoming" || callMode === "active") {
      setActiveCallId(params.callId ?? null);
    } else {
      setActiveCallId(null);
    }
  }, [callMode, params.callId]);

  useEffect(() => {
    return () => {
      setActiveCallId(null);
    };
  }, []);

  useEffect(() => {
    let noticeTimer: ReturnType<typeof setTimeout> | null = null;
    const unsub = subscribeBusyMissedCalls((callerName) => {
      setBusyMissedNotice(`Missed call from ${callerName}`);
      if (noticeTimer) clearTimeout(noticeTimer);
      noticeTimer = setTimeout(() => setBusyMissedNotice(null), 4000);
    });
    return () => {
      unsub();
      if (noticeTimer) clearTimeout(noticeTimer);
    };
  }, []);

  // ── Navigation / Cleanup helpers ─────────────────────────────────────────
  const closeCallScreen = useCallback(() => {
    if (navigatedAwayRef.current) return;
    navigatedAwayRef.current = true;
    if (router.canGoBack()) {
      router.back();
    } else {
      const role = currentUserRef.current?.role;
      if (role === "ADMIN") router.replace("/admin");
      else if (role === "GATEKEEPER") router.replace("/gatekeeper/visitors");
      else router.replace("/(tabs)/home");
    }
  }, []);

  const clearTimeouts = useCallback(() => {
    if (ringTimeoutRef.current) {
      clearTimeout(ringTimeoutRef.current);
      ringTimeoutRef.current = null;
    }
    if (incomingTimeoutRef.current) {
      clearTimeout(incomingTimeoutRef.current);
      incomingTimeoutRef.current = null;
    }
    if (connectTimeoutRef.current) {
      clearTimeout(connectTimeoutRef.current);
      connectTimeoutRef.current = null;
    }
    if (exitTimeoutRef.current) {
      clearTimeout(exitTimeoutRef.current);
      exitTimeoutRef.current = null;
    }
  }, []);

  const scheduleCloseCallScreen = useCallback(
    (delayMs: number) => {
      if (exitTimeoutRef.current) clearTimeout(exitTimeoutRef.current);
      exitTimeoutRef.current = setTimeout(() => {
        exitTimeoutRef.current = null;
        closeCallScreen();
      }, delayMs);
    },
    [closeCallScreen],
  );

  const buildPayload = useCallback((): CallPayload => {
    const isOutgoing = params.mode === "outgoing";
    const u = currentUserRef.current ?? currentUser;
    return {
      callId: params.callId,
      callType: params.callType as CallType,
      callerId: isOutgoing ? (u?.id ?? "") : params.peerId,
      callerName: isOutgoing ? (u?.name ?? "") : params.peerName,
      callerUnit: isOutgoing
        ? (u?.unitNumber ?? u?.unit?.number ?? "")
        : (params.peerUnit ?? ""),
      callerBlock: isOutgoing
        ? (u?.blockName ?? u?.block?.name ?? "")
        : (params.peerBlock ?? ""),
      receiverId: isOutgoing ? params.peerId : (u?.id ?? ""),
      receiverName: isOutgoing ? params.peerName : (u?.name ?? ""),
    };
  }, [currentUser, params]);

  const startTimer = useCallback(() => {
    if (timerRef.current) return;
    timerRef.current = setInterval(() => {
      setDuration((d) => {
        const next = d + 1;
        durationRef.current = next;
        return next;
      });
    }, 1000);
  }, []);

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  // ── Ringtone & Vibration ──────────────────────────────────────────────────
  const stopRing = useCallback(async () => {
    ringingActiveRef.current = false;
    Vibration.cancel();
    if (InCallManager) {
      try {
        InCallManager.stopRingback();
      } catch {}
      try {
        InCallManager.stopRingtone();
      } catch {}
    }
    const sound = ringRef.current;
    ringRef.current = null;
    if (!sound) return;
    try {
      await sound.stopAsync();
      await sound.unloadAsync();
    } catch {}
  }, []);

  const startRing = useCallback(async (mode: CallMode) => {
    ringingActiveRef.current = true;

    if (mode === "outgoing") {
      if (InCallManager) {
        try {
          InCallManager.startRingback("_DTMF_");
        } catch {}
      }
      return;
    }

    if (mode === "incoming") {
      // Always vibrate in a continuous loop until answered, declined, or cancelled
      Vibration.vibrate([0, 800, 600], true);

      // Play the bundled ring.mp3 via expo-av on both platforms for reliable
      // speaker output, regardless of Android OEM ringtone URI quirks.
      if (!ringRef.current) {
        try {
          if (Platform.OS === "ios") {
            await Audio.setAudioModeAsync({
              playsInSilentModeIOS: true,
              allowsRecordingIOS: false,
            });
          }
          const { sound } = await Audio.Sound.createAsync(
            require("../../assets/sounds/ring.mp3"),
            { isLooping: true, volume: 1.0 },
          );
          if (!ringingActiveRef.current) {
            await sound.stopAsync().catch(() => {});
            await sound.unloadAsync().catch(() => {});
            return;
          }
          ringRef.current = sound;
          await sound.playAsync();
          return;
        } catch (err) {
          console.warn("[Intercom] expo-av ringtone failed, trying fallback:", err);
        }
      }

      if (InCallManager && ringingActiveRef.current) {
        try {
          InCallManager.startRingtone("_DEFAULT_");
        } catch {}
      }
    }
  }, []);

  // ── WebRTC helpers ────────────────────────────────────────────────────────
  const cleanupWebRTC = useCallback(() => {
    audioReadyRef.current = false;
    canSendIceRef.current = false;
    hasRemoteDescRef.current = false;
    localIceQueueRef.current = [];
    pendingRemoteIceRef.current = [];
    pendingOfferRef.current = null;
    prewarmPromiseRef.current = null;

    if (InCallManager) {
      try {
        InCallManager.stop();
      } catch {}
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t: any) => t.stop());
      localStreamRef.current = null;
    }
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
  }, []);

  const flushLocalIceCandidates = useCallback(() => {
    canSendIceRef.current = true;
    const queued = localIceQueueRef.current.splice(0);
    if (!queued.length || !roomRef.current) return;
    for (const candidate of queued) {
      sendIceCandidate(
        params.peerId,
        { callId: params.callId, candidate },
        roomRef.current,
      ).catch(() => {});
    }
  }, [params.callId, params.peerId]);

  const flushPendingRemoteIce = useCallback(async (pc: any) => {
    hasRemoteDescRef.current = true;
    const queued = pendingRemoteIceRef.current.splice(0);
    if (!queued.length || !RTCIceCandidate) return;
    for (const c of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(c));
      } catch (err) {
        console.warn("[Intercom] addIceCandidate (queued) failed:", err);
      }
    }
  }, []);

  const setupPeerConnection = useCallback(() => {
    if (!RTCPeerConnection) return null;
    const pc = new RTCPeerConnection(STUN_CONFIG);
    pcRef.current = pc;
    canSendIceRef.current = false;
    hasRemoteDescRef.current = false;
    localIceQueueRef.current = [];
    pendingRemoteIceRef.current = [];

    pc.ontrack = (event: any) => {
      console.log("[Intercom] Remote track received:", event.track?.kind);
    };

    pc.onicecandidate = ({ candidate }: any) => {
      if (!candidate) return;
      const serialized =
        typeof candidate.toJSON === "function"
          ? candidate.toJSON()
          : {
              candidate: candidate.candidate,
              sdpMid: candidate.sdpMid,
              sdpMLineIndex: candidate.sdpMLineIndex,
            };
      if (canSendIceRef.current && roomRef.current) {
        sendIceCandidate(
          params.peerId,
          { callId: params.callId, candidate: serialized },
          roomRef.current,
        ).catch(() => {});
      } else {
        localIceQueueRef.current.push(serialized);
      }
    };

    pc.oniceconnectionstatechange = () => {
      const state = pc.iceConnectionState;
      console.log("[Intercom] ICE connection state:", state);
      if (state === "connected" || state === "completed") {
        if (connectTimeoutRef.current) {
          clearTimeout(connectTimeoutRef.current);
          connectTimeoutRef.current = null;
        }
        setMediaConnected(true);
        startTimer();
      } else if (state === "failed") {
        console.warn(
          "[Intercom] ICE failed — check TURN credentials or network. Ending call.",
        );
        clearTimeouts();
        stopTimer();
        cleanupWebRTC();
        setCallMode("ended");
        scheduleCloseCallScreen(2000);
      }
    };

    return pc;
  }, [cleanupWebRTC, clearTimeouts, params.callId, params.peerId, scheduleCloseCallScreen, startTimer, stopTimer]);

  const startAudio = useCallback(async () => {
    if (!mediaDevices) return;
    try {
      // iOS: needs explicit audio session for mic + silent-mode playback.
      // Android: react-native-webrtc + InCallManager own AudioManager (MODE_IN_COMMUNICATION).
      if (Platform.OS === "ios") {
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: true,
          playsInSilentModeIOS: true,
        });
      }
      if (InCallManager) {
        try {
          InCallManager.start({ media: "audio" });
        } catch {}
      }

      const stream = await mediaDevices.getUserMedia({
        audio: true,
        video: false,
      });
      localStreamRef.current = stream;
      const pc = pcRef.current;
      if (pc) {
        stream.getAudioTracks().forEach((track: any) => pc.addTrack(track, stream));
      }
      audioReadyRef.current = true;
    } catch (err) {
      console.error(
        "[Intercom] startAudio failed (mic denied or hw error):",
        err,
      );
      setAudioError("Microphone access denied — check app permissions");
      audioReadyRef.current = true; // allow SDP answer to proceed even without mic
    }
  }, []);

  const processSdpOffer = useCallback(
    async (pc: any, sdp: { type: string; sdp: string }) => {
      if (!pc || !sdp || !RTCSessionDescription) return;
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
        await flushPendingRemoteIce(pc);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        await sendSdpAnswer(
          params.peerId,
          {
            callId: params.callId,
            sdp: {
              type: pc.localDescription.type,
              sdp: pc.localDescription.sdp,
            },
          },
          roomRef.current,
        );
        flushLocalIceCandidates();
      } catch (err) {
        console.error("[Intercom] SDP answer failed:", err);
      }
    },
    [flushLocalIceCandidates, flushPendingRemoteIce, params.callId, params.peerId],
  );

  const startConnectWatchdog = useCallback(() => {
    if (connectTimeoutRef.current) clearTimeout(connectTimeoutRef.current);
    connectTimeoutRef.current = setTimeout(() => {
      if (
        pcRef.current &&
        (pcRef.current.iceConnectionState === "connected" ||
          pcRef.current.iceConnectionState === "completed")
      ) {
        return;
      }
      console.warn("[Intercom] Connection watchdog expired — ending call.");
      stopRing();
      stopTimer();
      cleanupWebRTC();
      setCallMode("ended");
      scheduleCloseCallScreen(2000);
    }, CONNECT_TIMEOUT_MS);
  }, [cleanupWebRTC, scheduleCloseCallScreen, stopRing, stopTimer]);

  // ── Clear incoming call tray notification on mount ───────────────────────
  useEffect(() => {
    if (params.mode === "incoming") {
      Notifications.dismissAllNotificationsAsync().catch(() => {});
    }
  }, [params.mode]);

  // ── Guard stale incoming calls (e.g. tapped old notification) ────────────
  useEffect(() => {
    if (params.mode !== "incoming" || !params.sentAt) return;
    const sentAtMs = Number(params.sentAt);
    if (sentAtMs > 0 && Date.now() - sentAtMs > STALE_CALL_AGE_MS) {
      stopRing();
      setCallMode("ended");
      scheduleCloseCallScreen(1200);
      return () => clearTimeout(exitTimeoutRef.current as any);
    }
  }, [params.mode, params.sentAt, scheduleCloseCallScreen, stopRing]);

  // ── Ring while waiting (outgoing / incoming) ─────────────────────────────
  useEffect(() => {
    if (callMode === "outgoing" || callMode === "incoming") {
      // Do not ring if the incoming call notification is already stale
      if (callMode === "incoming" && params.sentAt) {
        const sentAtMs = Number(params.sentAt);
        if (sentAtMs > 0 && Date.now() - sentAtMs > STALE_CALL_AGE_MS) {
          return;
        }
      }
      startRing(callMode);
    } else {
      stopRing();
    }
    return () => {
      stopRing();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [callMode]);

  // ── Load current user ─────────────────────────────────────────────────────
  useEffect(() => {
    getUser().then((u: any) => {
      if (!u?.id) {
        stopRing();
        router.replace("/auth/login");
        return;
      }
      currentUserRef.current = u;
      setCurrentUser(u);
    });
  }, [stopRing]);

  // ── Join persistent call signaling room ──────────────────────────────────
  useEffect(() => {
    if (!currentUser?.id || !params.callId) return;

    const handleEvent = (type: string, p: any) => {
      if (type === "call:accepted") {
        clearTimeouts();
        stopRing();
        setCallMode("active");
        Vibration.vibrate(50);
        startConnectWatchdog();

        if (params.mode === "outgoing") {
          (async () => {
            try {
              if (prewarmPromiseRef.current) {
                await prewarmPromiseRef.current;
              }
              let pc = pcRef.current;
              if (!pc) {
                pc = setupPeerConnection();
                await startAudio();
                if (!pc) return;
                const offer = await pc.createOffer({
                  offerToReceiveAudio: true,
                });
                await pc.setLocalDescription(offer);
              }
              if (!pc.localDescription) return;
              await sendSdpOffer(
                params.peerId,
                {
                  callId: params.callId,
                  sdp: {
                    type: pc.localDescription.type,
                    sdp: pc.localDescription.sdp,
                  },
                },
                roomRef.current,
              );
              flushLocalIceCandidates();
            } catch (err) {
              console.error("[Intercom] SDP offer send failed:", err);
            }
          })();
        }
      } else if (type === "call:busy") {
        clearTimeouts();
        stopRing();
        stopTimer();
        cleanupWebRTC();
        setCallMode("busy");
        const p = buildPayload();
        recordCallEvent({
          callId: p.callId,
          callType: p.callType,
          callerId: p.callerId,
          receiverId: p.receiverId,
          status: "BUSY",
        });
        scheduleCloseCallScreen(2200);
      } else if (type === "call:rejected") {
        clearTimeouts();
        stopRing();
        stopTimer();
        cleanupWebRTC();
        setCallMode("declined");
        scheduleCloseCallScreen(2000);
      } else if (type === "call:ended") {
        const wasActive = callModeRef.current === "active";
        clearTimeouts();
        stopRing();
        stopTimer();
        cleanupWebRTC();
        setCallMode("ended");
        if (wasActive) {
          const p = buildPayload();
          recordCallEvent({
            callId: p.callId,
            callType: p.callType,
            callerId: p.callerId,
            receiverId: p.receiverId,
            status: "ENDED",
            durationSec: durationRef.current,
          });
        }
        scheduleCloseCallScreen(2000);
      } else if (type === "call:sdp_offer") {
        const wp = p as WebRTCPayload;
        if (!wp?.sdp) return;
        if (pcRef.current && audioReadyRef.current) {
          processSdpOffer(pcRef.current, wp.sdp);
        } else {
          pendingOfferRef.current = wp.sdp;
        }
      } else if (type === "call:sdp_answer") {
        const wp = p as WebRTCPayload;
        if (!pcRef.current || !wp?.sdp || !RTCSessionDescription) return;
        const pc = pcRef.current;
        (async () => {
          try {
            await pc.setRemoteDescription(new RTCSessionDescription(wp.sdp));
            await flushPendingRemoteIce(pc);
          } catch (err) {
            console.error("[Intercom] setRemoteDescription (answer) failed:", err);
          }
        })();
      } else if (type === "call:ice_candidate") {
        const ic = p as IceCandidatePayload;
        if (!ic?.candidate) return;
        if (hasRemoteDescRef.current && pcRef.current && RTCIceCandidate) {
          pcRef.current
            .addIceCandidate(new RTCIceCandidate(ic.candidate))
            .catch((err: any) =>
              console.warn("[Intercom] addIceCandidate failed:", err),
            );
        } else {
          pendingRemoteIceRef.current.push(ic.candidate);
        }
      }
    };

    const room = joinCallRoom(params.callId, currentUser.id, handleEvent);
    roomRef.current = room;

    return () => {
      clearTimeouts();
      stopTimer();
      stopRing();
      cleanupWebRTC();
      room.leave();
      roomRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.id, params.callId]);

  // ── Incoming safety timeout ──────────────────────────────────────────────
  useEffect(() => {
    if (params.mode !== "incoming") return;
    incomingTimeoutRef.current = setTimeout(() => {
      if (callModeRef.current === "incoming") {
        stopRing();
        cleanupWebRTC();
        setCallMode("ended");
        scheduleCloseCallScreen(1500);
      }
    }, INCOMING_TIMEOUT_MS);

    return () => {
      if (incomingTimeoutRef.current) {
        clearTimeout(incomingTimeoutRef.current);
        incomingTimeoutRef.current = null;
      }
    };
  }, [cleanupWebRTC, params.mode, scheduleCloseCallScreen, stopRing]);

  // ── Initiate outgoing call once user is loaded ────────────────────────────
  useEffect(() => {
    if (!currentUser?.id || params.mode !== "outgoing" || initiatedRef.current)
      return;
    initiatedRef.current = true;
    const payload = buildPayload();

    initiateCall(payload).catch((err) => {
      console.error("[Intercom] initiateCall failed:", err);
      closeCallScreen();
    });
    getToken().then((token) => {
      notifyCallReceiver(payload, token);
      recordCallEvent(
        {
          callId: payload.callId,
          callType: payload.callType,
          callerId: payload.callerId,
          receiverId: payload.receiverId,
          status: "INITIATED",
        },
        token,
      );
    });

    // Pre-warm peer connection + mic + SDP offer while ringing; Trickle ICE
    // candidates accumulate in localIceQueueRef so accept -> offer is instant.
    prewarmPromiseRef.current = (async () => {
      try {
        const pc = setupPeerConnection();
        await startAudio();
        if (!pc) return;
        const offer = await pc.createOffer({ offerToReceiveAudio: true });
        await pc.setLocalDescription(offer);
      } catch (err) {
        console.warn("[Intercom] Pre-warm failed (non-fatal):", err);
      }
    })();

    ringTimeoutRef.current = setTimeout(async () => {
      cleanupWebRTC();
      const token = await getToken().catch(() => null);
      if (token) notifyCallCancelled(payload, token).catch(() => {});
      recordCallEvent(
        {
          callId: payload.callId,
          callType: payload.callType,
          callerId: payload.callerId,
          receiverId: payload.receiverId,
          status: "MISSED",
        },
        token,
      );
      try {
        await endCall(params.peerId, payload, roomRef.current);
      } catch {}
      closeCallScreen();
    }, RING_TIMEOUT_MS);

    return () => {
      if (ringTimeoutRef.current) clearTimeout(ringTimeoutRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.id]);

  // ── Actions ───────────────────────────────────────────────────────────────
  const handleAccept = useCallback(async () => {
    if (accepting || acceptedRef.current) return;
    acceptedRef.current = true;
    setAccepting(true);
    clearTimeouts();
    try {
      // Stop ringtone & vibration BEFORE starting WebRTC / InCallManager audio
      await stopRing();

      const pc = setupPeerConnection();
      const payload = buildPayload();
      // Acquire microphone & send call:accepted concurrently to shave setup latency
      await Promise.all([
        startAudio(),
        acceptCall(payload, roomRef.current),
      ]);
      recordCallEvent({
        callId: payload.callId,
        callType: payload.callType,
        callerId: payload.callerId,
        receiverId: payload.receiverId,
        status: "ACCEPTED",
      });

      // Bail out if the caller ended the call while audio setup was in progress
      if (
        callModeRef.current === "ended" ||
        callModeRef.current === "declined" ||
        !pcRef.current
      ) {
        return;
      }

      setCallMode("active");
      Vibration.vibrate(50);
      startConnectWatchdog();

      if (pendingOfferRef.current && pc) {
        const offer = pendingOfferRef.current;
        pendingOfferRef.current = null;
        await processSdpOffer(pc, offer);
      }
    } catch (err) {
      console.error("[Intercom] handleAccept failed:", err);
      cleanupWebRTC();
      try {
        await rejectCall(buildPayload(), roomRef.current);
      } catch {}
      closeCallScreen();
    } finally {
      setAccepting(false);
    }
  }, [
    accepting,
    buildPayload,
    cleanupWebRTC,
    clearTimeouts,
    closeCallScreen,
    processSdpOffer,
    setupPeerConnection,
    startAudio,
    startConnectWatchdog,
    stopRing,
  ]);

  // Auto-accept when launched directly via notification "Answer" action button
  useEffect(() => {
    if (
      params.mode === "incoming" &&
      params.autoAccept === "1" &&
      currentUser?.id &&
      !autoAcceptedRef.current
    ) {
      autoAcceptedRef.current = true;
      handleAccept();
    }
  }, [currentUser?.id, handleAccept, params.autoAccept, params.mode]);

  const handleDecline = useCallback(async () => {
    clearTimeouts();
    await stopRing();
    cleanupWebRTC();
    const payload = buildPayload();
    recordCallEvent({
      callId: payload.callId,
      callType: payload.callType,
      callerId: payload.callerId,
      receiverId: payload.receiverId,
      status: "REJECTED",
    });
    try {
      await rejectCall(payload, roomRef.current);
    } catch {}
    closeCallScreen();
  }, [buildPayload, cleanupWebRTC, clearTimeouts, closeCallScreen, stopRing]);

  const handleEnd = useCallback(async () => {
    const prevMode = callModeRef.current;
    clearTimeouts();
    await stopRing();
    stopTimer();
    cleanupWebRTC();
    const payload = buildPayload();
    if (prevMode === "outgoing") {
      getToken()
        .then((token) => {
          notifyCallCancelled(payload, token);
          recordCallEvent(
            {
              callId: payload.callId,
              callType: payload.callType,
              callerId: payload.callerId,
              receiverId: payload.receiverId,
              status: "MISSED",
            },
            token,
          );
        })
        .catch(() => {});
    } else if (prevMode === "active") {
      recordCallEvent({
        callId: payload.callId,
        callType: payload.callType,
        callerId: payload.callerId,
        receiverId: payload.receiverId,
        status: "ENDED",
        durationSec: durationRef.current,
      });
    }
    try {
      await endCall(params.peerId, payload, roomRef.current);
    } catch {}
    closeCallScreen();
  }, [
    buildPayload,
    cleanupWebRTC,
    clearTimeouts,
    closeCallScreen,
    params.peerId,
    stopRing,
    stopTimer,
  ]);

  // Ensure Android hardware back button cleanly ends/declines the call
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (callModeRef.current === "incoming") {
        handleDecline();
      } else if (
        callModeRef.current === "outgoing" ||
        callModeRef.current === "active"
      ) {
        handleEnd();
      } else {
        closeCallScreen();
      }
      return true;
    });
    return () => sub.remove();
  }, [closeCallScreen, handleDecline, handleEnd]);

  // ── Mute: toggle local audio track enabled state & hardware mute ──────────
  useEffect(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((track: any) => {
        track.enabled = !isMuted;
      });
    }
    if (InCallManager) {
      try {
        InCallManager.setMicrophoneMute(isMuted);
      } catch {}
    }
  }, [isMuted]);

  // ── Speaker: route audio output between earpiece/headset and loudspeaker ──
  useEffect(() => {
    if (callMode !== "active") return;
    if (InCallManager) {
      try {
        InCallManager.setSpeakerphoneOn(isSpeaker);
        InCallManager.setForceSpeakerphoneOn(isSpeaker ? true : null);
      } catch {}
    } else if (Platform.OS === "ios") {
      Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      }).catch(() => {});
    }
  }, [isSpeaker, callMode]);

  // ── Render helpers ────────────────────────────────────────────────────────
  const aColor = avatarColor(params.peerName ?? "");
  const initials = getInitials(params.peerName ?? "");
  const peerSub = [
    params.peerBlock ? `Block ${params.peerBlock}` : null,
    params.peerUnit ? `Unit ${params.peerUnit}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  // ── Terminal state overlay (busy / declined / ended) ──────────────────────
  if (callMode === "busy" || callMode === "declined" || callMode === "ended") {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: darkBg,
          alignItems: "center",
          justifyContent: "center",
          gap: 16,
          paddingHorizontal: 32,
        }}
      >
        <View
          style={{
            width: 80,
            height: 80,
            borderRadius: 40,
            backgroundColor: callMode === "busy" ? "#F59E0B20" : "#EF444420",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Feather
            name="phone-missed"
            size={34}
            color={callMode === "busy" ? "#F59E0B" : "#EF4444"}
          />
        </View>
        <Text style={{ fontSize: 22, fontWeight: "700", color: "#fff" }}>
          {callMode === "busy"
            ? "Line Busy"
            : callMode === "declined"
              ? "Call Declined"
              : "Call Ended"}
        </Text>
        {callMode === "busy" && (
          <Text style={{ fontSize: 14, color: darkMuted, textAlign: "center" }}>
            User is on another call
          </Text>
        )}
        {callMode === "ended" && duration > 0 && (
          <Text style={{ fontSize: 14, color: darkMuted }}>
            Duration {fmtDuration(duration)}
          </Text>
        )}
      </View>
    );
  }

  // ── Main call UI ──────────────────────────────────────────────────────────
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: darkBg,
        paddingTop: insets.top + 20,
        paddingBottom: insets.bottom + 28,
        paddingHorizontal: 28,
      }}
    >
      {/* Call type badge */}
      <View style={{ alignItems: "center", marginBottom: 4, gap: 8 }}>
        <View
          style={{
            paddingHorizontal: 14,
            paddingVertical: 5,
            borderRadius: 20,
            backgroundColor: darkBorder,
          }}
        >
          <Text
            style={{
              fontSize: 10,
              fontWeight: "700",
              color: darkMuted,
              letterSpacing: 1.2,
            }}
          >
            {CALL_TYPE_LABEL[params.callType] ?? "INTERCOM"}
          </Text>
        </View>
        {!!busyMissedNotice && (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderRadius: 16,
              backgroundColor: "rgba(245, 158, 11, 0.16)",
              borderWidth: 1,
              borderColor: "rgba(245, 158, 11, 0.35)",
            }}
          >
            <Feather name="phone-incoming" size={12} color="#F59E0B" />
            <Text style={{ fontSize: 12, fontWeight: "600", color: "#FBBF24" }}>
              {busyMissedNotice}
            </Text>
          </View>
        )}
      </View>

      {/* Center — avatar, name, status */}
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          gap: 20,
        }}
      >
        {/* Avatar ring */}
        <View
          style={{
            width: 116,
            height: 116,
            borderRadius: 58,
            backgroundColor: aColor + "25",
            alignItems: "center",
            justifyContent: "center",
            borderWidth: 2,
            borderColor:
              callMode === "active" && mediaConnected ? "#10B981" : aColor + "55",
          }}
        >
          <Text style={{ fontSize: 38, fontWeight: "800", color: aColor }}>
            {initials}
          </Text>
        </View>

        {/* Name + unit */}
        <View style={{ alignItems: "center", gap: 6 }}>
          <Text
            style={{
              fontSize: 28,
              fontWeight: "700",
              color: "#fff",
              textAlign: "center",
            }}
          >
            {params.peerName ?? "Unknown"}
          </Text>
          {!!peerSub && (
            <Text style={{ fontSize: 13, color: darkMuted }}>{peerSub}</Text>
          )}

          {/* Status / timer */}
          <Text
            style={{
              fontSize: 16,
              fontWeight: callMode === "active" ? "700" : "400",
              color:
                callMode === "active" && mediaConnected ? "#10B981" : "#94A3B8",
              marginTop: 6,
            }}
          >
            {callMode === "outgoing"
              ? "Calling…"
              : callMode === "incoming"
                ? "Incoming Call"
                : mediaConnected
                  ? fmtDuration(duration)
                  : "Connecting audio…"}
          </Text>

          {!!audioError && (
            <Text
              style={{
                fontSize: 12,
                color: "#F59E0B",
                marginTop: 4,
                textAlign: "center",
              }}
            >
              {audioError}
            </Text>
          )}
        </View>
      </View>

      {/* Mute / Speaker row — only when active */}
      {callMode === "active" && (
        <View
          style={{
            flexDirection: "row",
            justifyContent: "center",
            gap: 28,
            marginBottom: 32,
          }}
        >
          <Pressable
            onPress={() => setIsMuted((v) => !v)}
            style={{
              alignItems: "center",
              gap: 6,
            }}
          >
            <View
              style={{
                width: 56,
                height: 56,
                borderRadius: 28,
                backgroundColor: isMuted
                  ? "#EF444425"
                  : "rgba(255,255,255,0.08)",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Feather
                name={isMuted ? "mic-off" : "mic"}
                size={22}
                color={isMuted ? "#EF4444" : "#fff"}
              />
            </View>
            <Text style={{ fontSize: 11, color: darkMuted }}>
              {isMuted ? "Unmute" : "Mute"}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setIsSpeaker((v) => !v)}
            style={{ alignItems: "center", gap: 6 }}
          >
            <View
              style={{
                width: 56,
                height: 56,
                borderRadius: 28,
                backgroundColor: isSpeaker
                  ? tint + "25"
                  : "rgba(255,255,255,0.08)",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Feather
                name="volume-2"
                size={22}
                color={isSpeaker ? tint : "#fff"}
              />
            </View>
            <Text style={{ fontSize: 11, color: darkMuted }}>
              {isSpeaker ? "Speaker" : "Earpiece"}
            </Text>
          </Pressable>
        </View>
      )}

      {/* Primary action buttons */}
      <View
        style={{
          flexDirection: "row",
          justifyContent: "center",
          gap: 40,
          alignItems: "center",
        }}
      >
        {callMode === "incoming" ? (
          <>
            {/* Decline */}
            <View style={{ alignItems: "center", gap: 8 }}>
              <Pressable
                onPress={handleDecline}
                style={({ pressed }) => ({
                  width: 72,
                  height: 72,
                  borderRadius: 36,
                  backgroundColor: "#EF4444",
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: pressed ? 0.75 : 1,
                })}
              >
                <Feather name="phone-off" size={28} color="#fff" />
              </Pressable>
              <Text style={{ fontSize: 13, color: darkMuted }}>Decline</Text>
            </View>

            {/* Accept */}
            <View style={{ alignItems: "center", gap: 8 }}>
              <Pressable
                onPress={handleAccept}
                disabled={accepting}
                style={({ pressed }) => ({
                  width: 72,
                  height: 72,
                  borderRadius: 36,
                  backgroundColor: "#10B981",
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: pressed || accepting ? 0.75 : 1,
                })}
              >
                {accepting ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Feather name="phone" size={28} color="#fff" />
                )}
              </Pressable>
              <Text style={{ fontSize: 13, color: darkMuted }}>Accept</Text>
            </View>
          </>
        ) : (
          /* End / Cancel — outgoing or active */
          <View style={{ alignItems: "center", gap: 8 }}>
            <Pressable
              onPress={handleEnd}
              style={({ pressed }) => ({
                width: 72,
                height: 72,
                borderRadius: 36,
                backgroundColor: "#EF4444",
                alignItems: "center",
                justifyContent: "center",
                opacity: pressed ? 0.75 : 1,
              })}
            >
              <Feather name="phone-off" size={28} color="#fff" />
            </Pressable>
            <Text style={{ fontSize: 13, color: darkMuted }}>
              {callMode === "outgoing" ? "Cancel" : "End Call"}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}
