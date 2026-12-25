const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

export function hasGroqKey() {
  return Boolean(process.env.GROQ_API_KEY && process.env.GROQ_API_KEY !== "your_free_groq_key");
}

function extractJson(text) {
  if (!text) throw new Error("The AI returned an empty response.");
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1));
    }
    throw new Error("The AI response was not valid JSON.");
  }
}

const FALLBACK_MODELS = [
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b",
  "qwen/qwen3.8-27b",
];

function modelCandidates() {
  const preferred = process.env.GROQ_MODEL || FALLBACK_MODELS[0];
  return [preferred, ...FALLBACK_MODELS.filter((model) => model !== preferred)];
}

function isModelUnavailable(message = "") {
  return /does not exist|do not have access|decommissioned|deprecated/i.test(message);
}

async function requestGroq({ model, messages, temperature, json }) {
  const body = { model, temperature, messages };
  if (json) body.response_format = { type: "json_object" };

  const response = await fetch(GROQ_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data?.error?.message || `Groq request failed (${response.status}).`);
    error.status = response.status === 401 ? 401 : 502;
    throw error;
  }

  return data?.choices?.[0]?.message?.content || "";
}

export async function groqChat({ messages, temperature = 0.6, json = false }) {
  if (!hasGroqKey()) {
    const error = new Error("Add your free GROQ_API_KEY in server/.env to start interviews and English practice.");
    error.status = 503;
    throw error;
  }

  let lastError;
  for (const model of modelCandidates()) {
    try {
      const content = await requestGroq({ model, messages, temperature, json });
      return json ? extractJson(content) : content.trim();
    } catch (error) {
      lastError = error;
      if (!isModelUnavailable(error.message)) throw error;
    }
  }

  throw lastError;
}
