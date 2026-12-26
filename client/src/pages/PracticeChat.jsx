import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import { useApp } from "../context/AppContext";
import { useSilenceSubmit } from "../hooks/useSilenceSubmit";
import { useSpeech } from "../hooks/useSpeech";

export default function PracticeChat() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { settings, setToast } = useApp();
  const speech = useSpeech({ enabled: settings.voiceEnabled, rate: settings.speechRate });
  const speechRef = useRef(speech);
  speechRef.current = speech;
  const [session, setSession] = useState(location.state || null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const sendRef = useRef(() => {});

  useEffect(() => {
    if (!session) {
      api.session(id).then(setSession).catch((error) => setToast(error.message));
    }
  }, [id, session, setToast]);

  useEffect(() => {
    const last = session?.messages?.at(-1);
    if (last?.role !== "assistant") return undefined;
    const voice = speechRef.current;
    voice.stopListening();
    voice.speak(last.content, () => {
      setTimeout(() => speechRef.current.startListening(""), 450);
    });
    return () => speechRef.current.stopListening();
  }, [session?.messages?.length]);

  useEffect(() => {
    if (speech.listening) setMessage(speech.transcript);
  }, [speech.listening, speech.transcript]);

  async function send() {
    const wasListening = speech.listening;
    const micText = await speech.stopListening();
    const spoken = wasListening ? micText || message : message;
    if (!String(spoken || "").trim()) return;
    setBusy(true);
    try {
      const result = await api.sendPractice({ sessionId: id, message: spoken });
      setSession(result.session);
      setMessage("");
      speech.setTranscript("");
    } catch (error) {
      setToast(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function finish() {
    speech.stopListening();
    setBusy(true);
    try {
      const finished = await api.finishPractice(id);
      navigate(`/practice/${id}/report`, { state: finished });
    } catch (error) {
      setToast(error.message);
    } finally {
      setBusy(false);
    }
  }

  sendRef.current = send;
  const silenceLeft = useSilenceSubmit({
    enabled: Boolean(session) && !busy,
    text: message,
    speaking: (speech.level || 0) > 0.05 || speech.transcribing,
    busy,
    onSubmit: () => sendRef.current(),
  });

  if (!session) return <div className="skeleton">Loading conversation...</div>;

  return (
    <div className="room">
      <section className="card stack">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <div>
            <p className="muted">English conversation</p>
            <h1 className="page-title">{session.title}</h1>
          </div>
          <span className="chip">{session.config.level}</span>
        </div>
        <div className="chat-log">
          {session.messages.map((item, index) => (
            <div key={`${item.at}-${index}`} className={`bubble ${item.role}`}>
              <strong>{item.role === "assistant" ? "Coach" : "You"}</strong>
              <p>{item.content}</p>
              {item.correction ? (
                <div className="correction">
                  Try: <strong>{item.correction.better}</strong>
                  <div className="muted">{item.correction.why}</div>
                </div>
              ) : null}
            </div>
          ))}
        </div>
        <div className="composer">
          <textarea
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            placeholder="Speak or type your reply..."
          />
          <div className="stack">
            <button
              className={`mic-btn ${speech.listening ? "listening" : ""}`}
              type="button"
              onClick={() =>
                speech.listening ? speech.stopListening() : speech.startListening(message)
              }
            >
              {speech.listening ? "Stop" : "Mic"}
            </button>
            <span className="muted">
              {speech.transcribing
                ? "Writing your words..."
                : speech.listening
                  ? "Listening... speak now"
                  : "Mic off"}
            </span>
            <div className="level-meter" aria-hidden="true">
              <span style={{ width: `${Math.round((speech.level || 0) * 100)}%` }} />
            </div>
            {speech.error ? <span className="muted">{speech.error}</span> : null}
            <button className="btn" disabled={busy} onClick={send}>Send</button>
            <span className="muted">
              {message.trim()
                ? `Auto send in ${silenceLeft}s`
                : "Speak or type, then wait 10s or click Send"}
            </span>
          </div>
        </div>
      </section>
      <aside className="card stack">
        <h2>How this works</h2>
        <p className="muted">
          Talk naturally. The coach replies like a person and asks follow-up questions.
          End the chat when you want your English report.
        </p>
        <button className="btn ghost" disabled={busy} onClick={finish}>
          End and get feedback
        </button>
      </aside>
    </div>
  );
}
