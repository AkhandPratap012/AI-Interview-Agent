import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import { useApp } from "../context/AppContext";
import { useSilenceSubmit } from "../hooks/useSilenceSubmit";
import { useSpeech } from "../hooks/useSpeech";

export default function InterviewRoom() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { settings, setToast } = useApp();
  const speech = useSpeech({ enabled: settings.voiceEnabled, rate: settings.speechRate });
  const speechRef = useRef(speech);
  speechRef.current = speech;
  const [session, setSession] = useState(location.state || null);
  const [answer, setAnswer] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [busy, setBusy] = useState(false);
  const submitRef = useRef(() => {});

  useEffect(() => {
    if (!session) {
      api.session(id).then(setSession).catch((error) => setToast(error.message));
    }
  }, [id, session, setToast]);

  useEffect(() => {
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  const prompt = useMemo(() => {
    if (!session) return "";
    const lastAssistant = [...session.messages].reverse().find((item) => item.role === "assistant");
    return lastAssistant?.content || "";
  }, [session]);

  useEffect(() => {
    if (!prompt) return undefined;
    const voice = speechRef.current;
    voice.stopListening();
    setAnswer("");
    voice.setTranscript("");
    voice.speak(prompt, () => {
      speechRef.current.startListening("");
    });
    return () => speechRef.current.stopListening();
  }, [prompt]);

  useEffect(() => {
    if (speech.listening) setAnswer(speech.transcript);
  }, [speech.listening, speech.transcript]);

  async function submit(text = answer) {
    const spoken = text === answer ? (await speech.stopListening()) || text : text;
    if (!String(spoken || "").trim()) return;
    if (text !== answer) await speech.stopListening();
    setBusy(true);
    try {
      const result = await api.answerInterview({ sessionId: id, answer: spoken });
      setSession(result.session);
      setAnswer("");
      speech.setTranscript("");
      if (result.done) {
        const finished = await api.finishInterview(id);
        navigate(`/interview/${id}/report`, { state: finished });
      }
    } catch (error) {
      setToast(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function endInterview() {
    speech.stopListening();
    setBusy(true);
    try {
      const finished = await api.finishInterview(id);
      navigate(`/interview/${id}/report`, { state: finished });
    } catch (error) {
      setToast(error.message);
    } finally {
      setBusy(false);
    }
  }

  submitRef.current = () => submit();
  const silenceLeft = useSilenceSubmit({
    enabled: Boolean(session) && !busy,
    text: answer,
    speaking: (speech.level || 0) > 0.08,
    busy,
    onSubmit: () => submitRef.current(),
  });

  if (!session) return <div className="skeleton">Loading interview...</div>;

  const minutes = String(Math.floor(seconds / 60)).padStart(2, "0");
  const rest = String(seconds % 60).padStart(2, "0");

  return (
    <div className="room">
      <section className="card prompt-card">
        <div>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <span className="chip">Question {Math.min(session.currentIndex + 1, session.turns.length)} / {session.turns.length}</span>
            <span className="chip">{minutes}:{rest}</span>
          </div>
          <h1 className="page-title" style={{ marginTop: 18 }}>{prompt}</h1>
        </div>
        <div className="composer">
          <textarea
            value={answer}
            onChange={(event) => setAnswer(event.target.value)}
            placeholder="Speak or type your answer..."
          />
          <div className="stack">
            <button
              className={`mic-btn ${speech.listening ? "listening" : ""}`}
              type="button"
              onClick={() =>
                speech.listening ? speech.stopListening() : speech.startListening(answer)
              }
            >
              {speech.listening ? "Stop" : "Mic"}
            </button>
            <span className="muted">{speech.listening ? "Listening... speak now" : "Mic off"}</span>
            <div className="level-meter" aria-hidden="true">
              <span style={{ width: `${Math.round((speech.level || 0) * 100)}%` }} />
            </div>
            {speech.error ? <span className="muted">{speech.error}</span> : null}
            <button className="btn" disabled={busy} onClick={() => submit()}>
              Send
            </button>
            <span className="muted">
              {answer.trim()
                ? `Auto send in ${silenceLeft}s`
                : "Speak or type, then wait 10s or click Send"}
            </span>
          </div>
        </div>
      </section>
      <aside className="card stack">
        <h2>Live transcript</h2>
        <div className="chat-log">
          {session.messages.map((item, index) => (
            <div key={`${item.at}-${index}`} className={`bubble ${item.role}`}>
              <strong>{item.role === "assistant" ? "Interviewer" : "You"}</strong>
              <p>{item.content}</p>
            </div>
          ))}
        </div>
        <button className="btn secondary" disabled={busy} onClick={() => submit("I would like to skip this question.")}>
          Skip question
        </button>
        <button className="btn ghost" disabled={busy} onClick={endInterview}>
          End and get feedback
        </button>
      </aside>
    </div>
  );
}
