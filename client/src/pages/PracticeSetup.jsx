import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import { useApp } from "../context/AppContext";

const topics = [
  "Daily routine",
  "Work and career",
  "Travel",
  "Hobbies",
  "Movies and shows",
  "Food",
  "Current events",
  "Small talk",
];

export default function PracticeSetup() {
  const navigate = useNavigate();
  const { settings, setToast } = useApp();
  const [topic, setTopic] = useState("Daily routine");
  const [customTopic, setCustomTopic] = useState("");
  const [level, setLevel] = useState(settings.englishLevel || "intermediate");
  const [liveCorrections, setLiveCorrections] = useState(settings.liveCorrections);
  const [loading, setLoading] = useState(false);

  async function start() {
    setLoading(true);
    try {
      const session = await api.startPractice({
        topic: customTopic.trim() || topic,
        level,
        liveCorrections,
      });
      navigate(`/practice/${session.id}`, { state: session });
    } catch (error) {
      setToast(error.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="card">
      <h1 className="page-title">English practice</h1>
      <p className="muted" style={{ margin: "10px 0 20px" }}>
        Talk about any topic. The coach will keep the conversation going and help you improve.
      </p>
      <div className="chip-row" style={{ marginBottom: 18 }}>
        {topics.map((item) => (
          <button
            key={item}
            type="button"
            className={`chip ${topic === item && !customTopic ? "active" : ""}`}
            onClick={() => {
              setTopic(item);
              setCustomTopic("");
            }}
          >
            {item}
          </button>
        ))}
      </div>
      <label className="field">
        Or type your own topic
        <input
          value={customTopic}
          onChange={(event) => setCustomTopic(event.target.value)}
          placeholder="My first day at work, cricket, a movie I liked..."
        />
      </label>
      <label className="field">
        English level
        <select value={level} onChange={(event) => setLevel(event.target.value)}>
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
          <option value="advanced">Advanced</option>
        </select>
      </label>
      <label className="row" style={{ marginBottom: 18 }}>
        <input
          type="checkbox"
          checked={liveCorrections}
          onChange={(event) => setLiveCorrections(event.target.checked)}
        />
        Show gentle corrections during the chat
      </label>
      <button className="btn" disabled={loading} onClick={start}>
        {loading ? "Starting conversation..." : "Start talking"}
      </button>
    </section>
  );
}
