import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { api } from "../api";

export default function QuestionDetail() {
  const { sessionId, turnIndex } = useParams();
  const [params] = useSearchParams();
  const kind = params.get("kind") || "question";
  const [item, setItem] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.question(sessionId, turnIndex, kind).then(setItem).catch((err) => setError(err.message));
  }, [sessionId, turnIndex, kind]);

  if (error) return <div className="banner">{error}</div>;
  if (!item) return <div className="skeleton">Loading question...</div>;

  return (
    <section className="card stack">
      <p className="muted">{item.title}</p>
      <h1 className="page-title">{item.question}</h1>
      <article className="answer-card yours">
        <strong>Your answer</strong>
        <p>{item.answer || "You have not answered this question yet."}</p>
      </article>
      <article className="answer-card right">
        <strong>Right answer</strong>
        <p>{item.rightAnswer || "A right answer will appear after you answer this question."}</p>
      </article>
      <div className="hero-actions">
        <Link className="btn ghost" to="/search">Back to search</Link>
        <Link className="btn secondary" to={`/history/${item.sessionId}`}>Open session</Link>
      </div>
    </section>
  );
}
