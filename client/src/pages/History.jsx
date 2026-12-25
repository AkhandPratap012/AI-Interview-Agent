import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";

export default function History() {
  const [sessions, setSessions] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.history().then(setSessions).catch((err) => setError(err.message));
  }, []);

  if (error) return <div className="banner">{error}</div>;
  if (!sessions) return <div className="skeleton">Loading history...</div>;

  return (
    <section className="card">
      <h1 className="page-title">History</h1>
      <div className="session-list" style={{ marginTop: 18 }}>
        {sessions.length === 0 && <div className="empty">No saved sessions yet.</div>}
        {sessions.map((session) => (
          <Link className="session-item" key={session.id} to={`/history/${session.id}`}>
            <div>
              <strong>{session.title}</strong>
              <div className="muted">
                {session.type} · {session.status} · {new Date(session.updatedAt).toLocaleString()}
              </div>
            </div>
            <span>{session.score ?? "—"}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
