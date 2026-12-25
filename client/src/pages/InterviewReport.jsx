import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import ScoreRing from "../components/ScoreRing";
import { useApp } from "../context/AppContext";

export default function InterviewReport() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { setToast } = useApp();
  const [session, setSession] = useState(location.state || null);

  useEffect(() => {
    if (!session?.report) {
      api.session(id).then(setSession).catch((error) => setToast(error.message));
    }
  }, [id, session, setToast]);

  if (!session?.report) return <div className="skeleton">Loading report...</div>;
  const report = session.report;

  async function copyReport() {
    await navigator.clipboard.writeText(session.reportText || "");
    setToast("Report copied.");
  }

  function downloadReport() {
    const blob = new Blob([session.reportText || ""], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${session.title}-report.txt`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function retryWeak() {
    try {
      const next = await api.retryInterview(id);
      navigate(`/interview/${next.id}`, { state: next });
    } catch (error) {
      setToast(error.message);
    }
  }

  return (
    <div className="stack">
      <section className="card row" style={{ justifyContent: "space-between" }}>
        <div>
          <p className="muted">Interview report</p>
          <h1 className="page-title">{session.title}</h1>
          <p style={{ marginTop: 12 }}>{report.jobFitSummary}</p>
        </div>
        <ScoreRing score={report.overallScore} label="Overall score" />
      </section>
      <section className="grid two-col">
        <article className="card">
          <h2>What to improve</h2>
          <ul>{(report.improvements || []).map((item) => <li key={item}>{item}</li>)}</ul>
          <h3>Practice plan</h3>
          <ul>{(report.practicePlan || []).map((item) => <li key={item}>{item}</li>)}</ul>
        </article>
        <article className="card">
          <h2>English communication</h2>
          <p>Score: {report.english?.score ?? "—"}/10</p>
          <ul>{(report.english?.notes || []).map((item) => <li key={item}>{item}</li>)}</ul>
          {(report.english?.corrections || []).map((item) => (
            <div className="correction" key={item.said}>
              <div>{item.said}</div>
              <strong>{item.better}</strong>
            </div>
          ))}
        </article>
      </section>
      <section className="stack">
        {(report.questions || []).map((item) => (
          <article className="card question-card" key={item.question}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <h3>{item.question}</h3>
              <span className="chip">{item.score}/10</span>
            </div>
            <p className="muted">Your answer: {item.answer}</p>
            <p>Good: {item.good}</p>
            <p>Missing: {item.missing}</p>
            <p>Better answer: {item.sampleAnswer}</p>
          </article>
        ))}
      </section>
      <div className="hero-actions">
        <button className="btn" onClick={retryWeak}>Retry weak questions</button>
        <button className="btn secondary" onClick={copyReport}>Copy report</button>
        <button className="btn ghost" onClick={downloadReport}>Download report</button>
        <Link className="btn ghost" to="/">Back to dashboard</Link>
      </div>
    </div>
  );
}
