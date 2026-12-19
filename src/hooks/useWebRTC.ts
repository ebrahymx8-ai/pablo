"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  setDoc,
  where,
} from "firebase/firestore";
import { getDb, isFirebaseConfigured } from "@/lib/firebase";
import { Player, WebRTCSignal } from "@/types/game";

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ],
};

function makeSignalId(from: string, to: string, type: string): string {
  return `${type}_${from}_${to}_${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 7)}`;
}

export interface UseWebRTCResult {
  localStream: MediaStream | null;
  remoteStreams: Record<string, MediaStream>;
  isMicEnabled: boolean;
  isCameraEnabled: boolean;
  speakingPeers: Record<string, boolean>;
  mediaError: string | null;
  isMediaReady: boolean;
  toggleMic: () => Promise<void>;
  toggleCamera: () => Promise<void>;
  clearMediaError: () => void;
}

export function useWebRTC(params: {
  roomCode: string;
  localPlayerId: string | null;
  players: Player[];
  micAllowed: boolean;
  commEpochKey: string;
}): UseWebRTCResult {
  const { roomCode, localPlayerId, players, micAllowed, commEpochKey } = params;

  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>(
    {}
  );
  const [micToggle, setMicToggle] = useState<{
    enabled: boolean;
    epochKey: string;
  }>({ enabled: false, epochKey: "" });
  const [isCameraEnabled, setIsCameraEnabled] = useState<boolean>(false);
  const [speakingPeers, setSpeakingPeers] = useState<Record<string, boolean>>({});
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [isMediaReady, setIsMediaReady] = useState<boolean>(false);

  const isMicEnabled =
    micAllowed && micToggle.epochKey === commEpochKey && micToggle.enabled;

  const localStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const remoteStreamsRef = useRef<Map<string, MediaStream>>(new Map());
  const micAllowedRef = useRef<boolean>(micAllowed);
  const isMicEnabledRef = useRef<boolean>(isMicEnabled);
  const commEpochKeyRef = useRef<string>(commEpochKey);

  useEffect(() => {
    micAllowedRef.current = micAllowed;
  }, [micAllowed]);

  useEffect(() => {
    isMicEnabledRef.current = isMicEnabled;
  }, [isMicEnabled]);

  useEffect(() => {
    commEpochKeyRef.current = commEpochKey;
  }, [commEpochKey]);

  const sendSignal = useCallback(
    async (
      to: string,
      type: WebRTCSignal["type"],
      payload: { sdp?: string; candidate?: RTCIceCandidateInit }
    ) => {
      if (!localPlayerId || !roomCode || !isFirebaseConfigured) return;
      try {
        const db = getDb();
        const id = makeSignalId(localPlayerId, to, type);
        const signalDoc: WebRTCSignal = {
          id,
          from: localPlayerId,
          to,
          type,
          ...(payload.sdp ? { sdp: payload.sdp } : {}),
          ...(payload.candidate ? { candidate: payload.candidate } : {}),
          createdAt: Date.now(),
        };
        await setDoc(doc(db, "rooms", roomCode, "signals", id), signalDoc);
      } catch (err) {
        console.error("Failed to send WebRTC signal:", err);
      }
    },
    [localPlayerId, roomCode]
  );

  // Initialize local audio stream on mount (starts muted if mic not allowed; camera starts off until toggled)
  useEffect(() => {
    if (!roomCode || !localPlayerId) return;

    let cancelled = false;

    const initMedia = async () => {
      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices?.getUserMedia
      ) {
        await Promise.resolve();
        if (cancelled) return;
        setMediaError("متصفحك لا يدعم المكالمات الصوتية أو المرئية عبر WebRTC.");
        setIsMediaReady(true);
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
          video: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const startAudioOn = micAllowedRef.current;
        stream.getAudioTracks().forEach((track) => {
          track.enabled = startAudioOn;
        });
        localStreamRef.current = stream;
        setLocalStream(stream);
        setMicToggle({
          enabled: startAudioOn,
          epochKey: commEpochKeyRef.current,
        });
        setIsCameraEnabled(false);
        setMediaError(null);
      } catch (err) {
        if (cancelled) return;
        const name = err instanceof Error ? err.name : "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          setMediaError(
            "تم رفض إذن الميكروفون. يمكنك سماع اللاعبين والمشاركة باللعب، أو تفعيل الإذن من إعدادات المتصفح."
          );
        } else if (name === "NotFoundError") {
          setMediaError("لم يتم العثور على ميكروفون متصل بهذا الجهاز.");
        } else {
          setMediaError("تعذر تشغيل الصوت تلقائياً — يمكنك المحاولة من زر المايك.");
        }
      } finally {
        if (!cancelled) setIsMediaReady(true);
      }
    };

    void initMedia();

    return () => {
      cancelled = true;
      const stream = localStreamRef.current;
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
        localStreamRef.current = null;
      }
      setLocalStream(null);
    };
  }, [roomCode, localPlayerId]);

  // CRITICAL: Strict phase & silence force-mute enforcement on MediaStreamTrack
  useEffect(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    if (!micAllowed || !isMicEnabled) {
      stream.getAudioTracks().forEach((track) => {
        track.enabled = false;
      });
    }
  }, [micAllowed, isMicEnabled, commEpochKey]);

  const attachLocalTracks = useCallback((pc: RTCPeerConnection) => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const existingTrackIds = new Set(
      pc
        .getSenders()
        .map((s) => s.track?.id)
        .filter((id): id is string => Boolean(id))
    );
    stream.getTracks().forEach((track) => {
      if (!existingTrackIds.has(track.id)) {
        pc.addTrack(track, stream);
      }
    });
  }, []);

  const createPeerConnection = useCallback(
    (remoteId: string): RTCPeerConnection => {
      const existing = peersRef.current.get(remoteId);
      if (existing) return existing;

      const pc = new RTCPeerConnection(RTC_CONFIG);
      peersRef.current.set(remoteId, pc);

      attachLocalTracks(pc);

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          void sendSignal(remoteId, "ice", {
            candidate: event.candidate.toJSON(),
          });
        }
      };

      pc.ontrack = (event) => {
        const incoming =
          event.streams[0] ?? new MediaStream([event.track]);
        remoteStreamsRef.current.set(remoteId, incoming);
        setRemoteStreams((prev) => ({
          ...prev,
          [remoteId]: incoming,
        }));
      };

      pc.onconnectionstatechange = () => {
        if (
          pc.connectionState === "failed" ||
          pc.connectionState === "closed"
        ) {
          remoteStreamsRef.current.delete(remoteId);
          setRemoteStreams((prev) => {
            if (!(remoteId in prev)) return prev;
            const copy = { ...prev };
            delete copy[remoteId];
            return copy;
          });
        }
      };

      return pc;
    },
    [attachLocalTracks, sendSignal]
  );

  // Sync tracks whenever localStream initializes after peer connections were created
  useEffect(() => {
    if (!localStream || !localPlayerId) return;
    peersRef.current.forEach((pc, remoteId) => {
      attachLocalTracks(pc);
      if (localPlayerId < remoteId && pc.signalingState === "stable") {
        void (async () => {
          try {
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            if (offer.sdp) {
              await sendSignal(remoteId, "offer", { sdp: offer.sdp });
            }
          } catch {
            // Ignore transient negotiation conflict
          }
        })();
      }
    });
  }, [localStream, localPlayerId, attachLocalTracks, sendSignal]);

  // Peer mesh management based on active players in room
  const remotePlayerIdsKey = useMemo(
    () =>
      players
        .filter((p) => p.id !== localPlayerId && p.isConnected)
        .map((p) => p.id)
        .sort()
        .join(","),
    [players, localPlayerId]
  );

  useEffect(() => {
    if (!localPlayerId || !roomCode || !isMediaReady || !isFirebaseConfigured) {
      return;
    }

    const activeRemoteIds = new Set(
      remotePlayerIdsKey ? remotePlayerIdsKey.split(",") : []
    );

    // Close connections for peers who left
    peersRef.current.forEach((pc, remoteId) => {
      if (!activeRemoteIds.has(remoteId)) {
        pc.close();
        peersRef.current.delete(remoteId);
        pendingIceRef.current.delete(remoteId);
        remoteStreamsRef.current.delete(remoteId);
        setRemoteStreams((prev) => {
          if (!(remoteId in prev)) return prev;
          const copy = { ...prev };
          delete copy[remoteId];
          return copy;
        });
      }
    });

    // Establish connections to new peers (deterministic initiator: lexicographically smaller ID)
    activeRemoteIds.forEach((remoteId) => {
      if (peersRef.current.has(remoteId)) return;
      const pc = createPeerConnection(remoteId);
      if (localPlayerId < remoteId) {
        void (async () => {
          try {
            const offer = await pc.createOffer({
              offerToReceiveAudio: true,
              offerToReceiveVideo: true,
            });
            await pc.setLocalDescription(offer);
            if (offer.sdp) {
              await sendSignal(remoteId, "offer", { sdp: offer.sdp });
            }
          } catch (err) {
            console.error("Failed to create initial WebRTC offer:", err);
          }
        })();
      }
    });
  }, [
    localPlayerId,
    roomCode,
    isMediaReady,
    remotePlayerIdsKey,
    createPeerConnection,
    sendSignal,
  ]);

  // Firestore signaling listener
  useEffect(() => {
    if (!roomCode || !localPlayerId || !isFirebaseConfigured) return;

    const db = getDb();
    const signalsQuery = query(
      collection(db, "rooms", roomCode, "signals"),
      where("to", "==", localPlayerId)
    );

    const processedIds = new Set<string>();

    const unsub = onSnapshot(signalsQuery, (snap) => {
      snap.docChanges().forEach((change) => {
        if (change.type !== "added") return;
        const signal = change.doc.data() as WebRTCSignal;
        if (processedIds.has(signal.id)) return;
        processedIds.add(signal.id);

        void (async () => {
          try {
            const pc = createPeerConnection(signal.from);

            if (signal.type === "offer" && signal.sdp) {
              await pc.setRemoteDescription(
                new RTCSessionDescription({ type: "offer", sdp: signal.sdp })
              );
              const queued = pendingIceRef.current.get(signal.from) ?? [];
              for (const cand of queued) {
                await pc.addIceCandidate(new RTCIceCandidate(cand));
              }
              pendingIceRef.current.delete(signal.from);

              const answer = await pc.createAnswer();
              await pc.setLocalDescription(answer);
              if (answer.sdp) {
                await sendSignal(signal.from, "answer", { sdp: answer.sdp });
              }
            } else if (signal.type === "answer" && signal.sdp) {
              if (pc.signalingState === "have-local-offer") {
                await pc.setRemoteDescription(
                  new RTCSessionDescription({ type: "answer", sdp: signal.sdp })
                );
                const queued = pendingIceRef.current.get(signal.from) ?? [];
                for (const cand of queued) {
                  await pc.addIceCandidate(new RTCIceCandidate(cand));
                }
                pendingIceRef.current.delete(signal.from);
              }
            } else if (signal.type === "ice" && signal.candidate) {
              if (pc.remoteDescription) {
                await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
              } else {
                const list = pendingIceRef.current.get(signal.from) ?? [];
                list.push(signal.candidate);
                pendingIceRef.current.set(signal.from, list);
              }
            }
          } catch (err) {
            console.error("WebRTC signal handling error:", err);
          } finally {
            // Delete handled signal doc to keep collection clean
            void deleteDoc(doc(db, "rooms", roomCode, "signals", signal.id)).catch(
              () => {}
            );
          }
        })();
      });
    });

    return () => {
      unsub();
    };
  }, [roomCode, localPlayerId, createPeerConnection, sendSignal]);

  // Cleanup all peer connections on unmount
  useEffect(() => {
    const peers = peersRef.current;
    const pendingIce = pendingIceRef.current;
    const remotes = remoteStreamsRef.current;
    return () => {
      peers.forEach((pc) => pc.close());
      peers.clear();
      pendingIce.clear();
      remotes.clear();
    };
  }, []);

  // Audio activity / speaking indicator across local + remote streams
  useEffect(() => {
    if (typeof window === "undefined") return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const analysers = new Map<
      string,
      { analyser: AnalyserNode; data: Uint8Array<ArrayBuffer> }
    >();

    const registerStream = (id: string, stream: MediaStream | null) => {
      if (!stream || stream.getAudioTracks().length === 0) return;
      try {
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        analysers.set(id, {
          analyser,
          data: new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount)),
        });
      } catch {
        // Ignore streams without active audio context compatibility
      }
    };

    if (localPlayerId && localStream) {
      registerStream(localPlayerId, localStream);
    }
    Object.entries(remoteStreams).forEach(([id, stream]) => {
      registerStream(id, stream);
    });

    const interval = setInterval(() => {
      const next: Record<string, boolean> = {};
      analysers.forEach(({ analyser, data }, id) => {
        if (id === localPlayerId && (!micAllowedRef.current || !isMicEnabledRef.current)) {
          next[id] = false;
          return;
        }
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
          sum += data[i];
        }
        const avg = sum / data.length;
        next[id] = avg > 18;
      });
      setSpeakingPeers(next);
    }, 180);

    return () => {
      clearInterval(interval);
      void ctx.close().catch(() => {});
    };
  }, [localPlayerId, localStream, remoteStreams]);

  const renegotiateAllPeers = useCallback(async () => {
    for (const [remoteId, pc] of peersRef.current.entries()) {
      try {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        if (offer.sdp) {
          await sendSignal(remoteId, "offer", { sdp: offer.sdp });
        }
      } catch {
        // Ignore transient renegotiation failures
      }
    }
  }, [sendSignal]);

  const toggleMic = useCallback(async () => {
    if (!micAllowedRef.current) {
      setMediaError("المايك مقفل حالياً حسب مرحلة اللعبة أو حالة الإسكات.");
      return;
    }

    let stream = localStreamRef.current;
    if (!stream || stream.getAudioTracks().length === 0) {
      try {
        const audioStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        if (!stream) {
          stream = audioStream;
          localStreamRef.current = stream;
        } else {
          audioStream.getAudioTracks().forEach((t) => stream!.addTrack(t));
        }
        setLocalStream(new MediaStream(stream.getTracks()));
        peersRef.current.forEach((pc) => attachLocalTracks(pc));
        await renegotiateAllPeers();
        setMicToggle({ enabled: true, epochKey: commEpochKeyRef.current });
        setMediaError(null);
        return;
      } catch {
        setMediaError("تعذر الوصول إلى الميكروفون. تحقق من أذونات المتصفح.");
        return;
      }
    }

    const nextEnabled = !isMicEnabledRef.current;
    stream.getAudioTracks().forEach((track) => {
      track.enabled = nextEnabled;
    });
    setMicToggle({ enabled: nextEnabled, epochKey: commEpochKeyRef.current });
    setMediaError(null);
  }, [attachLocalTracks, renegotiateAllPeers]);

  const toggleCamera = useCallback(async () => {
    const stream = localStreamRef.current;

    if (isCameraEnabled) {
      if (stream) {
        stream.getVideoTracks().forEach((track) => {
          track.stop();
          stream.removeTrack(track);
        });
        peersRef.current.forEach((pc) => {
          const videoSender = pc
            .getSenders()
            .find((s) => s.track?.kind === "video");
          if (videoSender) {
            void videoSender.replaceTrack(null).catch(() => {});
          }
        });
        setLocalStream(new MediaStream(stream.getTracks()));
      }
      setIsCameraEnabled(false);
      return;
    }

    try {
      const videoStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 480 },
          height: { ideal: 360 },
          frameRate: { ideal: 20 },
        },
      });
      const videoTrack = videoStream.getVideoTracks()[0];
      if (!videoTrack) return;

      let targetStream = localStreamRef.current;
      if (!targetStream) {
        targetStream = new MediaStream([videoTrack]);
        localStreamRef.current = targetStream;
      } else {
        targetStream.addTrack(videoTrack);
      }

      let needsRenegotiation = false;
      peersRef.current.forEach((pc) => {
        const videoSender = pc
          .getSenders()
          .find((s) => s.track?.kind === "video" || s.track === null);
        if (videoSender && videoSender.track?.kind === "video") {
          void videoSender.replaceTrack(videoTrack).catch(() => {});
        } else {
          pc.addTrack(videoTrack, targetStream!);
          needsRenegotiation = true;
        }
      });

      if (needsRenegotiation) {
        await renegotiateAllPeers();
      }

      setLocalStream(new MediaStream(targetStream.getTracks()));
      setIsCameraEnabled(true);
      setMediaError(null);
    } catch (err) {
      const name = err instanceof Error ? err.name : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setMediaError(
          "تم رفض إذن الكاميرا. يمكنك المتابعة بالصوت فقط أو تفعيل الكاميرا من إعدادات المتصفح."
        );
      } else {
        setMediaError("تعذر تشغيل الكاميرا على هذا الجهاز.");
      }
    }
  }, [isCameraEnabled, renegotiateAllPeers]);

  const clearMediaError = useCallback(() => setMediaError(null), []);

  return {
    localStream,
    remoteStreams,
    isMicEnabled: micAllowed && isMicEnabled,
    isCameraEnabled,
    speakingPeers,
    mediaError,
    isMediaReady,
    toggleMic,
    toggleCamera,
    clearMediaError,
  };
}
