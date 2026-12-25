import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api";

function joinText(prefix, spoken) {
  return [prefix, spoken].map((part) => String(part || "").trim()).filter(Boolean).join(" ");
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || "");
      resolve(result.includes(",") ? result.split(",")[1] : result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function pickMimeType() {
  const types = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"];
  return types.find((type) => window.MediaRecorder?.isTypeSupported?.(type)) || "";
}

export function useSpeech({ enabled = true, rate = 1 } = {}) {
  const streamRef = useRef(null);
  const recorderRef = useRef(null);
  const audioContextRef = useRef(null);
  const analyserRef = useRef(null);
  const meterTimerRef = useRef(null);
  const chunkTimerRef = useRef(null);
  const shouldListenRef = useRef(false);
  const prefixRef = useRef("");
  const spokenRef = useRef("");
  const chunksRef = useRef([]);
  const sendingRef = useRef(Promise.resolve());
  const transcriptRef = useRef("");
  const peakLevelRef = useRef(0);

  const [listening, setListening] = useState(false);
  const [supported, setSupported] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [error, setError] = useState("");
  const [level, setLevel] = useState(0);

  useEffect(() => {
    setSupported(Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder));
  }, []);

  const stopMeter = useCallback(() => {
    if (meterTimerRef.current) cancelAnimationFrame(meterTimerRef.current);
    meterTimerRef.current = null;
    setLevel(0);
  }, []);

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    audioContextRef.current?.close().catch(() => {});
    audioContextRef.current = null;
    analyserRef.current = null;
  }, []);

  const publishTranscript = useCallback(() => {
    const next = joinText(prefixRef.current, spokenRef.current);
    transcriptRef.current = next;
    setTranscript(next);
  }, []);

  const sendChunk = useCallback(async (blob) => {
    const peak = peakLevelRef.current;
    peakLevelRef.current = 0;
    if (!blob || blob.size < 800 || peak < 0.08) return;
    const task = (async () => {
      try {
        const audio = await blobToBase64(blob);
        const result = await api.transcribe({ audio, mimeType: blob.type || "audio/webm" });
        const cleaned = String(result.text || "")
          .replace(/^(thank you\.?|thanks for watching\.?|you)$/i, "")
          .trim();
        if (cleaned) {
          spokenRef.current = joinText(spokenRef.current, cleaned);
          publishTranscript();
          setError("");
        }
      } catch (err) {
        setError(err.message || "Could not convert speech to text. Try again.");
      }
    })();
    sendingRef.current = task;
    await task;
  }, [publishTranscript]);

  const startRecorder = useCallback(() => {
    const stream = streamRef.current;
    if (!stream || !shouldListenRef.current) return;

    const mimeType = pickMimeType();
    const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    chunksRef.current = [];
    recorder.ondataavailable = (event) => {
      if (event.data?.size) chunksRef.current.push(event.data);
    };
    recorder.onstop = async () => {
      const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
      chunksRef.current = [];
      await sendChunk(blob);
      if (shouldListenRef.current) startRecorder();
    };
    recorderRef.current = recorder;
    recorder.start();
    chunkTimerRef.current = setTimeout(() => {
      if (recorder.state === "recording") recorder.stop();
    }, 2800);
  }, [sendChunk]);

  const startMeter = useCallback(() => {
    const analyser = analyserRef.current;
    if (!analyser) return;
    const data = new Uint8Array(analyser.fftSize);
    const tick = () => {
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i += 1) {
        const value = (data[i] - 128) / 128;
        sum += value * value;
      }
      const nextLevel = Math.min(1, Math.sqrt(sum / data.length) * 4);
      peakLevelRef.current = Math.max(peakLevelRef.current, nextLevel);
      setLevel(nextLevel);
      meterTimerRef.current = requestAnimationFrame(tick);
    };
    tick();
  }, []);

  const stopListening = useCallback(async () => {
    shouldListenRef.current = false;
    if (chunkTimerRef.current) clearTimeout(chunkTimerRef.current);
    chunkTimerRef.current = null;
    const recorder = recorderRef.current;
    recorderRef.current = null;
    if (recorder && recorder.state === "recording") {
      await new Promise((resolve) => {
        const previous = recorder.onstop;
        recorder.onstop = async (event) => {
          await previous?.(event);
          resolve();
        };
        recorder.stop();
      });
    } else {
      await sendingRef.current;
    }
    stopMeter();
    stopStream();
    setListening(false);
    return transcriptRef.current;
  }, [stopMeter, stopStream]);

  const startListening = useCallback(async (existingText = "") => {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setError("Voice answers need Chrome or Edge with microphone access.");
      return;
    }

    window.speechSynthesis?.cancel();
    await stopListening();
    setError("");
    prefixRef.current = String(existingText || "").trim();
    spokenRef.current = "";
    transcriptRef.current = prefixRef.current;
    setTranscript(prefixRef.current);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;
      const audioContext = new AudioContext();
      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);
      audioContextRef.current = audioContext;
      analyserRef.current = analyser;
      shouldListenRef.current = true;
      setListening(true);
      startMeter();
      startRecorder();
    } catch (err) {
      shouldListenRef.current = false;
      setListening(false);
      setError(
        err?.name === "NotAllowedError"
          ? "Microphone permission is blocked. Allow the mic in the browser."
          : "Could not open the microphone. Check your Mac sound input."
      );
    }
  }, [startMeter, startRecorder, stopListening]);

  const speak = useCallback(
    (text, onEnd) => {
      if (!enabled || !text || !window.speechSynthesis) {
        onEnd?.();
        return;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = rate;
      utterance.lang = "en-IN";
      utterance.onend = () => onEnd?.();
      utterance.onerror = () => onEnd?.();
      window.speechSynthesis.speak(utterance);
    },
    [enabled, rate]
  );

  useEffect(() => () => stopListening(), [stopListening]);

  return {
    supported,
    listening,
    transcript,
    error,
    level,
    setTranscript,
    startListening,
    stopListening,
    speak,
  };
}
