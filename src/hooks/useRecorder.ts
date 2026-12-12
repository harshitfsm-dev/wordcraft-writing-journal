import { useCallback, useEffect, useRef, useState } from "react";

export type RecorderSupport = "supported" | "insecure" | "unsupported";

/** Formats the API can transcribe, in order of preference. Safari records audio/mp4. */
const MIME_TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];

export function recorderSupport(): RecorderSupport {
  if (typeof window === "undefined") return "unsupported";
  // Browsers only allow the microphone on HTTPS pages and localhost.
  if (!window.isSecureContext) return "insecure";
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") return "unsupported";
  return "supported";
}

function pickMimeType(): string | undefined {
  return MIME_TYPES.find((t) => MediaRecorder.isTypeSupported(t));
}

/**
 * Records the microphone with MediaRecorder and reports a live input level (0 to 1) for a meter.
 * `requestMic` asks for permission up front, so the countdown starts only once the mic is ready.
 */
export function useRecorder() {
  const [level, setLevel] = useState(0);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  const release = useCallback(() => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    void audioCtxRef.current?.close().catch(() => undefined);
    audioCtxRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setLevel(0);
  }, []);

  useEffect(() => release, [release]);

  /** @throws the browser's error (NotAllowedError when permission is denied) */
  const requestMic = useCallback(async () => {
    if (streamRef.current) return;
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    streamRef.current = stream;
    const ctx = new AudioContext();
    audioCtxRef.current = ctx;
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    ctx.createMediaStreamSource(stream).connect(analyser);
    const data = new Uint8Array(analyser.fftSize);
    const tick = () => {
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (const v of data) sum += ((v - 128) / 128) ** 2;
      // RMS of speech is small; scale it so normal talking fills most of the meter.
      setLevel(Math.min(1, Math.sqrt(sum / data.length) * 4));
      rafRef.current = requestAnimationFrame(tick);
    };
    tick();
  }, []);

  const start = useCallback(() => {
    const stream = streamRef.current;
    if (!stream) throw new Error("Microphone is not ready");
    chunksRef.current = [];
    const mimeType = pickMimeType();
    const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    rec.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
    rec.start(1000);
    recorderRef.current = rec;
  }, []);

  /** Stops recording and the microphone, and resolves with the whole recording. */
  const stop = useCallback(() => new Promise<Blob>((resolve) => {
    const rec = recorderRef.current;
    if (!rec || rec.state === "inactive") {
      release();
      resolve(new Blob(chunksRef.current));
      return;
    }
    rec.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: rec.mimeType || "audio/webm" });
      recorderRef.current = null;
      release();
      resolve(blob);
    };
    rec.stop();
  }), [release]);

  /** Stops everything and throws the recording away. */
  const cancel = useCallback(() => {
    const rec = recorderRef.current;
    if (rec && rec.state !== "inactive") { rec.onstop = null; rec.stop(); }
    recorderRef.current = null;
    chunksRef.current = [];
    release();
  }, [release]);

  return { level, requestMic, start, stop, cancel };
}
