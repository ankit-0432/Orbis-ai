import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Square, Volume2, X } from "lucide-react";
import { api, streamChat } from "../lib/api";

interface VoiceModeModalProps {
  open: boolean;
  onClose: () => void;
  conversationId: string | null;
  onConversationCreated: (id: string) => void;
  model: string;
  voiceName: string;
  useWebSearch: boolean;
  useRag: boolean;
  onRefreshConversation: (id: string) => Promise<void>;
}

type VoicePhase = "idle" | "listening" | "transcribing" | "thinking" | "speaking";

export function VoiceModeModal({
  open,
  onClose,
  conversationId,
  onConversationCreated,
  model,
  voiceName,
  useWebSearch,
  useRag,
  onRefreshConversation,
}: VoiceModeModalProps) {
  const [phase, setPhase] = useState<VoicePhase>("idle");
  const [transcript, setTranscript] = useState("");
  const [replyPreview, setReplyPreview] = useState("");
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const activeStreamRef = useRef<MediaStream | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const convIdRef = useRef<string | null>(conversationId);

  useEffect(() => {
    convIdRef.current = conversationId;
  }, [conversationId]);

  const stopAll = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    activeStreamRef.current?.getTracks().forEach((t) => t.stop());
    activeStreamRef.current = null;
    abortRef.current?.abort();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setPhase("idle");
  };

  useEffect(() => {
    if (!open) {
      stopAll();
      setTranscript("");
      setReplyPreview("");
      setError(null);
    }
  }, [open]);

  if (!open) return null;

  const processRecordedBlob = async (blob: Blob) => {
    if (blob.size < 1200) {
      setPhase("idle");
      return;
    }
    setError(null);
    setPhase("transcribing");
    try {
      const { text } = await api.transcribeAudio(blob, "voice.webm");
      if (!text.trim()) {
        setError("I could not hear any speech clearly. Try speaking closer to your microphone.");
        setPhase("idle");
        return;
      }
      setTranscript(text);
      setReplyPreview("");
      setPhase("thinking");

      const controller = new AbortController();
      abortRef.current = controller;
      let fullReply = "";
      let activeConvId = convIdRef.current;

      await streamChat(
        {
          conversationId: activeConvId ?? undefined,
          message: text,
          model,
          thinkingLevel: "low",
          useWebSearch,
          useRag,
        },
        {
          onMeta: ({ conversationId: id }) => {
            if (!activeConvId) {
              activeConvId = id;
              convIdRef.current = id;
              onConversationCreated(id);
            }
          },
          onDelta: (delta) => {
            fullReply += delta;
            setReplyPreview(fullReply);
          },
          onError: (msg) => {
            setError(msg);
          },
        },
        controller.signal
      );

      if (activeConvId) {
        await onRefreshConversation(activeConvId);
      }

      if (!fullReply.trim()) {
        setPhase("idle");
        return;
      }

      setPhase("speaking");
      const tts = await api.synthesizeSpeech(fullReply, voiceName);
      const audio = new Audio(`data:${tts.mimeType};base64,${tts.wavBase64}`);
      audioRef.current = audio;
      audio.onended = () => setPhase("idle");
      audio.onerror = () => {
        setError("Could not play synthesized audio.");
        setPhase("idle");
      };
      await audio.play();
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        setError(err instanceof Error ? err.message : "Voice interaction failed.");
      }
      setPhase("idle");
    }
  };

  const toggleListening = async () => {
    setError(null);
    if (phase === "speaking" || phase === "thinking") {
      stopAll();
      return;
    }
    if (phase === "listening") {
      mediaRecorderRef.current?.stop();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      activeStreamRef.current = stream;
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        activeStreamRef.current = null;
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        void processRecordedBlob(blob);
      };

      recorder.start();
      setPhase("listening");
    } catch {
      setError("Microphone access is required for voice mode. Please allow microphone permission in your browser.");
      setPhase("idle");
    }
  };

  const phaseLabel: Record<VoicePhase, string> = {
    idle: "Tap the microphone to speak",
    listening: "Listening — tap again to send",
    transcribing: "Transcribing your speech...",
    thinking: "Thinking...",
    speaking: `Speaking with ${voiceName}...`,
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-md p-4">
      <div className="relative w-full max-w-lg rounded-2xl border border-[#1d2842] bg-[#0b1120] text-slate-100 p-8 shadow-2xl">
        <button
          type="button"
          onClick={() => {
            stopAll();
            onClose();
          }}
          aria-label="Close voice mode"
          className="absolute top-5 right-5 p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex flex-col items-center text-center pt-2">
          <div className="text-xs font-medium text-blue-400 tracking-wide mb-2">
            Voice Conversation
          </div>
          <h2 className="text-2xl font-semibold tracking-tight text-white">
            Orbis AI
          </h2>

          {/* Responsive orb indicator */}
          <div className="relative my-9 flex items-center justify-center">
            <div
              className={`w-36 h-36 rounded-full flex items-center justify-center transition-transform duration-300 border border-white/10 ${
                phase === "listening"
                  ? "scale-105 bg-gradient-to-br from-blue-600/40 via-violet-600/35 to-indigo-900/50 shadow-[0_0_60px_rgba(59,130,246,0.35)]"
                  : phase === "speaking"
                  ? "scale-105 bg-gradient-to-br from-violet-600/45 via-blue-600/35 to-slate-900/60 shadow-[0_0_60px_rgba(124,58,237,0.35)]"
                  : "bg-gradient-to-br from-[#13203d] via-[#0f172a] to-[#1a153a]"
              }`}
            >
              <img
                src="/src/assets/images/astra_emblem_1798398407803.jpg"
                alt="Orbis AI"
                referrerPolicy="no-referrer"
                className="w-24 h-24 rounded-full object-cover opacity-95"
              />
            </div>
          </div>

          <p className="text-sm font-medium text-slate-200 mb-4">
            {phaseLabel[phase]}
          </p>

          {transcript && (
            <div className="w-full mb-3 px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-left">
              <div className="text-xs text-slate-400 mb-1">You</div>
              <p className="text-sm text-slate-100">{transcript}</p>
            </div>
          )}

          {replyPreview && (
            <div className="w-full max-h-36 overflow-y-auto mb-4 px-4 py-2.5 rounded-xl bg-blue-500/10 border border-blue-400/20 text-left">
              <div className="text-xs text-blue-300 mb-1 flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5" />
                <span>Orbis</span>
              </div>
              <p className="text-sm text-slate-100 leading-relaxed">{replyPreview}</p>
            </div>
          )}

          {error && (
            <div className="w-full mb-4 px-4 py-2.5 rounded-xl bg-red-500/10 border border-red-400/30 text-sm text-red-200">
              {error}
            </div>
          )}

          <div className="flex items-center gap-3 mt-2">
            <button
              type="button"
              onClick={toggleListening}
              disabled={phase === "transcribing"}
              className={`h-14 px-7 rounded-full inline-flex items-center gap-2.5 font-medium text-sm transition-all cursor-pointer disabled:opacity-50 ${
                phase === "listening"
                  ? "bg-red-600 hover:bg-red-500 text-white"
                  : phase === "speaking" || phase === "thinking"
                  ? "bg-slate-700 hover:bg-slate-600 text-white"
                  : "bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 text-white"
              }`}
            >
              {phase === "listening" ? (
                <>
                  <Square className="w-4 h-4 fill-current" />
                  <span>Stop &amp; Send</span>
                </>
              ) : phase === "speaking" || phase === "thinking" ? (
                <>
                  <MicOff className="w-4 h-4" />
                  <span>Interrupt</span>
                </>
              ) : (
                <>
                  <Mic className="w-4 h-4" />
                  <span>Start Speaking</span>
                </>
              )}
            </button>
          </div>
          <p className="text-xs text-slate-400 mt-5">
            Voice: {voiceName} · Speech recognition &amp; synthesis run on the server
          </p>
        </div>
      </div>
    </div>
  );
}
