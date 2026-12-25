import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import ScoreRing from "../components/ScoreRing";
import { useApp } from "../context/AppContext";

export default function Dashboard() {
  const { health, settings } = useApp();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.dashboard().then(setData).catch((err) => setError(err.message));
  }, []);

  if (error) return <div className="banner">{error}</div>;
  if (!data) return <div className="skeleton">Loading dashboard...</div>;

  return (
    <div className="stack">
      {!settings.groqConfigured && (
        <div className="banner">
          Add your free Groq API key in <code>server/.env</code> to start live interviews and English practice.
        </div>
      )}
      <section className="card">
        <p className="muted">Welcome back</p>
        <h1 className="page-title">Train for the interview. Speak better English.</h1>
        <p className="muted" style={{ margin: "12px 0 18px" }}>
          Practice any job interview or hold a normal conversation on any topic. You can speak or type.
        </p>
        <div className="hero-actions">
          <Link className="btn" to="/interview">Start interview</Link>
          <Link className="btn secondary" to="/practice">Practice English</Link>
        </div>
      </section>

      <section className="grid stats-grid">
        <article className="card">
          <div className="muted">Sessions</div>
          <div className="stat-value">{data.totals.sessions}</div>
        </article>
        <article className="card">
          <div className="muted">Interviews</div>
          <div className="stat-value">{data.totals.interviews}</div>
        </article>
        <article className="card">
          <div className="muted">English chats</div>
          <div className="stat-value">{data.totals.practices}</div>
        </article>
        <article className="card">
          <div className="muted">Streak</div>
          <div className="stat-value">{data.totals.streak} days</div>
        </article>
      </section>

      <section className="grid two-col">
        <article className="card">
          <h2>Recent sessions</h2>
          <div className="session-list" style={{ marginTop: 16 }}>
            {data.recent.length === 0 && <div className="empty">No sessions yet. Start your first practice.</div>}
            {data.recent.map((session) => (
              <Link className="session-item" key={session.id} to={`/history/${session.id}`}>
                <div>
                  <strong>{session.title}</strong>
                  <div className="muted">{session.type} · {session.status}</div>
                </div>
                <span>{session.score ?? "—"}</span>
              </Link>
            ))}
          </div>
        </article>
        <article className="card stack">
          <ScoreRing score={data.averages.interview} label="Average interview score" />
          <ScoreRing score={data.averages.english} label="Average English score" />
          <div>
            <h3>Weak areas</h3>
            {data.weakAreas.length === 0 ? (
              <p className="muted">Finish an interview to see weak questions here.</p>
            ) : (
              <ul>
                {data.weakAreas.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
          </div>
          <p className="muted">Database: {health?.database || settings.database}</p>
        </article>
      </section>
    </div>
  );
}
