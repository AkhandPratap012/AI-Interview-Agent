import { hasGroqKey } from "./groq.js";

const GROQ_TRANSCRIBE_URL = "https://api.groq.com/openai/v1/audio/transcriptions";

function extensionFor(mimeType = "") {
  if (mimeType.includes("mp4") || mimeType.includes("m4a")) return "mp4";
  if (mimeType.includes("mpeg") || mimeType.includes("mp3")) return "mp3";
  if (mimeType.includes("wav")) return "wav";
  if (mimeType.includes("ogg")) return "ogg";
  return "webm";
}

export async function transcribeAudio({ audio, mimeType }) {
  if (!hasGroqKey()) {
    const error = new Error("Add your free GROQ_API_KEY in server/.env to use voice answers.");
    error.status = 503;
    throw error;
  }

  if (!audio) {
    const error = new Error("No audio received.");
    error.status = 400;
    throw error;
  }

  const buffer = Buffer.from(audio, "base64");
  if (!buffer.length) {
    const error = new Error("Empty audio received.");
    error.status = 400;
    throw error;
  }

  const type = mimeType || "audio/webm";
  const form = new FormData();
  form.append("file", new Blob([buffer], { type }), `speech.${extensionFor(type)}`);
  form.append("model", process.env.GROQ_WHISPER_MODEL || "whisper-large-v3-turbo");
  form.append("language", "en");
  form.append("response_format", "json");

  const response = await fetch(GROQ_TRANSCRIBE_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
    body: form,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data?.error?.message || "Could not transcribe audio.");
    error.status = 502;
    throw error;
  }

  return String(data.text || "").trim();
}
