import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { api } from "../api";
import ScoreRing from "../components/ScoreRing";
import { useApp } from "../context/AppContext";

export default function PracticeReport() {
  const { id } = useParams();
  const location = useLocation();
  const { setToast } = useApp();
  const [session, setSession] = useState(location.state || null);

  useEffect(() => {
    if (!session?.report) {
      api.session(id).then(setSession).catch((error) => setToast(error.message));
    }
  }, [id, session, setToast]);

  if (!session?.report) return <div className="skeleton">Loading English report...</div>;
  const report = session.report;

  async function copyReport() {
    await navigator.clipboard.writeText(session.reportText || "");
    setToast("Report copied.");
  }

  return (
    <div className="stack">
      <section className="card row" style={{ justifyContent: "space-between" }}>
        <div>
          <p className="muted">English report</p>
          <h1 className="page-title">{session.title}</h1>
          <p style={{ marginTop: 12 }}>{report.summary}</p>
        </div>
        <ScoreRing score={report.overallScore} label="Overall English" />
      </section>
      <section className="grid stats-grid">
        <article className="card"><div className="muted">Fluency</div><div className="stat-value">{report.fluency}</div></article>
        <article className="card"><div className="muted">Grammar</div><div className="stat-value">{report.grammar}</div></article>
        <article className="card"><div className="muted">Vocabulary</div><div className="stat-value">{report.vocabulary}</div></article>
        <article className="card"><div className="muted">Clarity</div><div className="stat-value">{report.clarity}</div></article>
      </section>
      <section className="grid two-col">
        <article className="card">
          <h2>Corrections</h2>
          {(report.corrections || []).map((item) => (
            <div className="correction" key={item.said}>
              <div>{item.said}</div>
              <strong>{item.better}</strong>
              <div className="muted">{item.why}</div>
            </div>
          ))}
        </article>
        <article className="card">
          <h2>Better phrases</h2>
          {(report.betterPhrases || []).map((item) => (
            <p key={item.idea}>{item.idea}: <strong>{item.better}</strong></p>
          ))}
          <h3>New phrases</h3>
          {(report.newPhrases || []).map((item) => (
            <p key={item.phrase}>{item.phrase} — {item.meaning}</p>
          ))}
        </article>
      </section>
      <section className="card">
        <h2>Speaking tips</h2>
        <ul>{(report.speakingTips || []).map((item) => <li key={item}>{item}</li>)}</ul>
        <h3>Practice plan</h3>
        <ul>{(report.practicePlan || []).map((item) => <li key={item}>{item}</li>)}</ul>
      </section>
      <div className="hero-actions">
        <button className="btn" onClick={copyReport}>Copy report</button>
        <Link className="btn secondary" to="/practice">Practice again</Link>
        <Link className="btn ghost" to="/">Dashboard</Link>
      </div>
    </div>
  );
}
