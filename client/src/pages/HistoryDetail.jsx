import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api";

export default function HistoryDetail() {
  const { id } = useParams();
  const [session, setSession] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.session(id).then(setSession).catch((err) => setError(err.message));
  }, [id]);

  if (error) return <div className="banner">{error}</div>;
  if (!session) return <div className="skeleton">Loading session...</div>;

  const reportPath =
    session.type === "interview" ? `/interview/${session.id}/report` : `/practice/${session.id}/report`;
  const livePath = session.type === "interview" ? `/interview/${session.id}` : `/practice/${session.id}`;

  return (
    <section className="card stack">
      <p className="muted">{session.type}</p>
      <h1 className="page-title">{session.title}</h1>
      <p>Status: {session.status}</p>
      <p>Score: {session.score ?? "Not scored yet"}</p>
      {session.type === "interview" ? (
        <div className="stack">
          {(session.turns || []).map((turn, index) => (
            <article className="question-card stack" key={turn.id || index}>
              <h3>{turn.question}</h3>
              <article className="answer-card yours">
                <strong>Your answer</strong>
                <p>{turn.answer || "No answer yet."}</p>
              </article>
              <article className="answer-card right">
                <strong>Right answer</strong>
                <p>{turn.rightAnswer || "Available after this question is answered."}</p>
              </article>
              {turn.followUp ? (
                <>
                  <h3>{turn.followUp}</h3>
                  <article className="answer-card yours">
                    <strong>Your answer</strong>
                    <p>{turn.followUpAnswer || "No answer yet."}</p>
                  </article>
                  <article className="answer-card right">
                    <strong>Right answer</strong>
                    <p>{turn.followUpRightAnswer || "Available after this follow-up is answered."}</p>
                  </article>
                </>
              ) : null}
            </article>
          ))}
        </div>
      ) : (
        <div className="chat-log">
          {(session.messages || []).map((item, index) => (
            <div key={`${item.at}-${index}`} className={`bubble ${item.role}`}>
              <strong>{item.role === "assistant" ? "Coach" : "You"}</strong>
              <p>{item.content}</p>
            </div>
          ))}
        </div>
      )}
      <div className="hero-actions">
        {session.status === "active" ? (
          <Link className="btn" to={livePath}>Continue</Link>
        ) : (
          <Link className="btn" to={reportPath}>Open report</Link>
        )}
        <Link className="btn ghost" to="/history">Back</Link>
      </div>
    </section>
  );
}
