import { groqChat, hasGroqKey } from "./groq.js";

const GROQ_TRANSCRIBE_URL = "https://api.groq.com/openai/v1/audio/transcriptions";
const WHISPER_MODELS = ["whisper-large-v3", "whisper-large-v3-turbo"];

function extensionFor(mimeType = "") {
  if (mimeType.includes("wav")) return "wav";
  if (mimeType.includes("mp4") || mimeType.includes("m4a")) return "mp4";
  if (mimeType.includes("mpeg") || mimeType.includes("mp3")) return "mp3";
  if (mimeType.includes("ogg")) return "ogg";
  return "webm";
}

function whisperModels() {
  const preferred = process.env.GROQ_WHISPER_MODEL;
  if (!preferred) return WHISPER_MODELS;
  return [preferred, ...WHISPER_MODELS.filter((model) => model !== preferred)];
}

async function requestWhisper({ buffer, type, prompt, model }) {
  const form = new FormData();
  form.append("file", new Blob([buffer], { type }), `speech.${extensionFor(type)}`);
  form.append("model", model);
  form.append("language", "en");
  form.append("response_format", "json");
  form.append("temperature", "0");
  if (prompt) form.append("prompt", String(prompt).slice(0, 800));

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

async function polishTranscript(text, prompt) {
  if (!text) return "";
  try {
    const result = await groqChat({
      json: true,
      temperature: 0,
      messages: [
        {
          role: "system",
          content:
            "You fix speech-to-text mistakes. Keep the speaker's meaning, first person, and original ideas. Return JSON only.",
        },
        {
          role: "user",
          content: `Previous context: ${prompt || "Interview or English practice answer"}
Raw transcript: ${text}

Fix only misheard words, missing words, and punctuation.
Do not add new experience or rewrite the answer into a better interview response.
If the transcript is already clear, return it unchanged.

Return JSON: { "text": "corrected transcript" }`,
        },
      ],
    });
    return String(result.text || text).trim() || text;
  } catch {
    return text;
  }
}

export async function transcribeAudio({ audio, mimeType, prompt, polish = false }) {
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

  const type = mimeType || "audio/wav";
  let lastError;
  let text = "";

  for (const model of whisperModels()) {
    try {
      text = await requestWhisper({ buffer, type, prompt, model });
      lastError = null;
      break;
    } catch (error) {
      lastError = error;
    }
  }

  if (lastError) throw lastError;
  if (!text) return "";
  return polish ? polishTranscript(text, prompt) : text;
}
