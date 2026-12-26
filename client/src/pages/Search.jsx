import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api";

export default function Search() {
  const [params] = useSearchParams();
  const query = params.get("q") || "";
  const [results, setResults] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      return undefined;
    }
    setResults(null);
    api.search(query).then(setResults).catch((err) => setError(err.message));
    return undefined;
  }, [query]);

  if (error) return <div className="banner">{error}</div>;

  return (
    <section className="card">
      <p className="muted">Global search</p>
      <h1 className="page-title">Questions</h1>
      <p className="muted" style={{ margin: "12px 0 18px" }}>
        {query ? `Results for “${query}”` : "Type a question in the search box above."}
      </p>
      {!results ? <div className="skeleton">Searching...</div> : null}
      {results && results.length === 0 ? (
        <div className="empty">No matching questions yet. Finish an interview answer, then search again.</div>
      ) : null}
      <div className="session-list">
        {(results || []).map((item) => (
          <Link
            className="session-item"
            key={`${item.sessionId}-${item.turnIndex}-${item.kind}`}
            to={`/questions/${item.sessionId}/${item.turnIndex}?kind=${item.kind}`}
          >
            <div>
              <strong>{item.question}</strong>
              <div className="muted">
                {item.title} · {item.kind === "followup" ? "Follow-up" : "Question"}
                {item.answer ? " · answered" : " · not answered yet"}
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
