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

function mergeFloat32(chunks) {
  const length = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const merged = new Float32Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }
  return merged;
}

function encodeWav(samples, sampleRate) {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  function writeString(offset, value) {
    for (let i = 0; i < value.length; i += 1) {
      view.setUint8(offset + i, value.charCodeAt(i));
    }
  }

  writeString(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, "data");
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i += 1) {
    const clipped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clipped < 0 ? clipped * 0x8000 : clipped * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: "audio/wav" });
}

function rmsLevel(samples) {
  let sum = 0;
  for (let i = 0; i < samples.length; i += 1) {
    sum += samples[i] * samples[i];
  }
  return Math.min(1, Math.sqrt(sum / Math.max(1, samples.length)) * 6);
}

export function useSpeech({ enabled = true, rate = 1 } = {}) {
  const streamRef = useRef(null);
  const audioContextRef = useRef(null);
  const processorRef = useRef(null);
  const sourceRef = useRef(null);
  const muteRef = useRef(null);
  const shouldListenRef = useRef(false);
  const prefixRef = useRef("");
  const spokenRef = useRef("");
  const interimRef = useRef("");
  const transcriptRef = useRef("");
  const utteranceChunksRef = useRef([]);
  const utteranceSpeechRef = useRef(false);
  const silenceMsRef = useRef(0);
  const utteranceMsRef = useRef(0);
  const sendingRef = useRef(Promise.resolve());
  const lastPartialAtRef = useRef(0);
  const utteranceIdRef = useRef(0);

  const [listening, setListening] = useState(false);
  const [supported, setSupported] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [error, setError] = useState("");
  const [level, setLevel] = useState(0);
  const [transcribing, setTranscribing] = useState(false);

  useEffect(() => {
    setSupported(Boolean(navigator.mediaDevices?.getUserMedia && (window.AudioContext || window.webkitAudioContext)));
  }, []);

  const publishTranscript = useCallback(() => {
    const next = joinText(joinText(prefixRef.current, spokenRef.current), interimRef.current);
    transcriptRef.current = next;
    setTranscript(next);
  }, []);

  const stopGraph = useCallback(() => {
    try {
      processorRef.current?.disconnect();
    } catch {
      // already disconnected
    }
    try {
      sourceRef.current?.disconnect();
    } catch {
      // already disconnected
    }
    try {
      muteRef.current?.disconnect();
    } catch {
      // already disconnected
    }
    processorRef.current = null;
    sourceRef.current = null;
    muteRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    audioContextRef.current?.close().catch(() => {});
    audioContextRef.current = null;
    setLevel(0);
  }, []);

  const transcribeBlob = useCallback(async (blob, { polish = false } = {}) => {
    if (!blob || blob.size < 1200) return "";
    const audio = await blobToBase64(blob);
    const result = await api.transcribe({
      audio,
      mimeType: "audio/wav",
      prompt: joinText(prefixRef.current, spokenRef.current).slice(-400),
      polish,
    });
    const cleaned = String(result.text || "")
      .replace(/^(thank you\.?|thanks for watching\.?|you|bye\.?)$/i, "")
      .replace(/^[\s.]+|[\s.]+$/g, "")
      .trim();
    if (!cleaned || cleaned.length < 2) return "";
    return cleaned;
  }, []);

  const flushUtterance = useCallback(
    async ({ partial = false, polish = false } = {}) => {
      const chunks = utteranceChunksRef.current;
      const sampleRate = audioContextRef.current?.sampleRate || 16000;
      const hadSpeech = utteranceSpeechRef.current && utteranceMsRef.current >= 350;
      if (!chunks.length || !hadSpeech) {
        if (!partial) {
          utteranceChunksRef.current = [];
          utteranceSpeechRef.current = false;
          silenceMsRef.current = 0;
          utteranceMsRef.current = 0;
          interimRef.current = "";
          publishTranscript();
        }
        return;
      }

      const samples = mergeFloat32(chunks);
      const utteranceId = utteranceIdRef.current;
      if (!partial) {
        utteranceIdRef.current += 1;
        utteranceChunksRef.current = [];
        utteranceSpeechRef.current = false;
        silenceMsRef.current = 0;
        utteranceMsRef.current = 0;
      }

      const blob = encodeWav(samples, sampleRate);
      const task = (async () => {
        setTranscribing(true);
        try {
          const text = await transcribeBlob(blob, { polish });
          if (!text) return;
          if (partial) {
            if (utteranceId !== utteranceIdRef.current || !shouldListenRef.current) return;
            interimRef.current = text;
          } else {
            spokenRef.current = joinText(spokenRef.current, text);
            interimRef.current = "";
          }
          publishTranscript();
          setError("");
        } catch (err) {
          setError(err.message || "Could not convert speech to text. Try again.");
        } finally {
          setTranscribing(false);
        }
      })();

      sendingRef.current = sendingRef.current.then(() => task).catch(() => {});
      await sendingRef.current;
    },
    [publishTranscript, transcribeBlob]
  );

  const stopListening = useCallback(async () => {
    shouldListenRef.current = false;
    if (processorRef.current) {
      processorRef.current.onaudioprocess = null;
    }
    await flushUtterance({ partial: false, polish: true });
    await sendingRef.current;
    stopGraph();
    setListening(false);
    return transcriptRef.current;
  }, [flushUtterance, stopGraph]);

  const startListening = useCallback(
    async (existingText = "") => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError("Voice answers need Chrome or Edge with microphone access.");
        return;
      }

      window.speechSynthesis?.cancel();
      await stopListening();
      setError("");
      prefixRef.current = String(existingText || "").trim();
      spokenRef.current = "";
      interimRef.current = "";
      transcriptRef.current = prefixRef.current;
      setTranscript(prefixRef.current);
      utteranceChunksRef.current = [];
      utteranceSpeechRef.current = false;
      silenceMsRef.current = 0;
      utteranceMsRef.current = 0;
      lastPartialAtRef.current = 0;

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
            channelCount: 1,
          },
        });
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        const audioContext = new AudioCtx();
        if (audioContext.state === "suspended") await audioContext.resume();
        const source = audioContext.createMediaStreamSource(stream);
        const processor = audioContext.createScriptProcessor(4096, 1, 1);
        const mute = audioContext.createGain();
        mute.gain.value = 0;

        processor.onaudioprocess = (event) => {
          if (!shouldListenRef.current) return;
          const input = event.inputBuffer.getChannelData(0);
          const copy = new Float32Array(input.length);
          copy.set(input);
          const nextLevel = rmsLevel(copy);
          setLevel(nextLevel);

          const frameMs = (copy.length / audioContext.sampleRate) * 1000;
          if (window.speechSynthesis?.speaking) {
            setLevel(0);
            return;
          }
          const speakingNow = nextLevel > 0.05;

          if (speakingNow) {
            utteranceSpeechRef.current = true;
            silenceMsRef.current = 0;
            utteranceChunksRef.current.push(copy);
            utteranceMsRef.current += frameMs;
          } else if (utteranceSpeechRef.current) {
            utteranceChunksRef.current.push(copy);
            utteranceMsRef.current += frameMs;
            silenceMsRef.current += frameMs;
          }

          const now = Date.now();
          if (
            utteranceSpeechRef.current &&
            utteranceMsRef.current >= 3500 &&
            now - lastPartialAtRef.current > 2800
          ) {
            lastPartialAtRef.current = now;
            flushUtterance({ partial: true });
          }

          if (utteranceSpeechRef.current && silenceMsRef.current >= 850) {
            flushUtterance({ partial: false });
          }
        };

        source.connect(processor);
        processor.connect(mute);
        mute.connect(audioContext.destination);

        streamRef.current = stream;
        audioContextRef.current = audioContext;
        sourceRef.current = source;
        processorRef.current = processor;
        muteRef.current = mute;
        shouldListenRef.current = true;
        setListening(true);
      } catch (err) {
        shouldListenRef.current = false;
        setListening(false);
        stopGraph();
        setError(
          err?.name === "NotAllowedError"
            ? "Microphone permission is blocked. Allow the mic in the browser."
            : "Could not open the microphone. Check your Mac sound input."
        );
      }
    },
    [flushUtterance, stopGraph, stopListening]
  );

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
    transcribing,
    setTranscript,
    startListening,
    stopListening,
    speak,
  };
}
