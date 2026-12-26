async function request(path, options = {}) {
  const response = await fetch(path, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || "Request failed.");
  }
  return data;
}

export const api = {
  health: () => request("/api/health"),
  dashboard: () => request("/api/dashboard"),
  history: () => request("/api/history"),
  session: (id) => request(`/api/history/${id}`),
  progress: () => request("/api/progress"),
  getSettings: () => request("/api/settings"),
  saveSettings: (body) =>
    request("/api/settings", { method: "PUT", body: JSON.stringify(body) }),
  startInterview: (body) =>
    request("/api/interview/start", { method: "POST", body: JSON.stringify(body) }),
  answerInterview: (body) =>
    request("/api/interview/answer", { method: "POST", body: JSON.stringify(body) }),
  finishInterview: (sessionId) =>
    request("/api/interview/finish", {
      method: "POST",
      body: JSON.stringify({ sessionId }),
    }),
  retryInterview: (sessionId) =>
    request("/api/interview/retry", {
      method: "POST",
      body: JSON.stringify({ sessionId }),
    }),
  startPractice: (body) =>
    request("/api/practice/start", { method: "POST", body: JSON.stringify(body) }),
  sendPractice: (body) =>
    request("/api/practice/message", { method: "POST", body: JSON.stringify(body) }),
  finishPractice: (sessionId) =>
    request("/api/practice/finish", {
      method: "POST",
      body: JSON.stringify({ sessionId }),
    }),
  transcribe: (body) =>
    request("/api/speech/transcribe", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  search: (query) => request(`/api/search?q=${encodeURIComponent(query)}`),
  question: (sessionId, turnIndex, kind = "question") =>
    request(`/api/questions/${sessionId}/${turnIndex}?kind=${encodeURIComponent(kind)}`),
};
