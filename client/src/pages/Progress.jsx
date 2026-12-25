import { useEffect, useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../api";

function formatDate(value) {
  return new Date(value).toLocaleDateString();
}

export default function Progress() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.progress().then(setData).catch((err) => setError(err.message));
  }, []);

  if (error) return <div className="banner">{error}</div>;
  if (!data) return <div className="skeleton">Loading progress...</div>;

  const interviewData = data.interview.map((item) => ({
    ...item,
    date: formatDate(item.date),
  }));
  const practiceData = data.practice.map((item) => ({
    ...item,
    date: formatDate(item.date),
  }));

  return (
    <div className="stack">
      <section className="card">
        <h1 className="page-title">Progress</h1>
        <p className="muted">Track interview scores and English communication over time.</p>
      </section>
      <section className="card" style={{ height: 340 }}>
        <h2>Interview scores</h2>
        {interviewData.length === 0 ? (
          <div className="empty">Complete an interview to see this chart.</div>
        ) : (
          <ResponsiveContainer width="100%" height="85%">
            <LineChart data={interviewData}>
              <CartesianGrid stroke="var(--line)" />
              <XAxis dataKey="date" />
              <YAxis domain={[0, 10]} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="score" stroke="#3ee0b2" strokeWidth={3} />
              <Line type="monotone" dataKey="english" stroke="#f0b45a" strokeWidth={3} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </section>
      <section className="card" style={{ height: 340 }}>
        <h2>English practice scores</h2>
        {practiceData.length === 0 ? (
          <div className="empty">Complete an English chat to see this chart.</div>
        ) : (
          <ResponsiveContainer width="100%" height="85%">
            <LineChart data={practiceData}>
              <CartesianGrid stroke="var(--line)" />
              <XAxis dataKey="date" />
              <YAxis domain={[0, 10]} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="score" stroke="#3ee0b2" strokeWidth={3} />
              <Line type="monotone" dataKey="grammar" stroke="#f0b45a" strokeWidth={3} />
              <Line type="monotone" dataKey="fluency" stroke="#7aa7ff" strokeWidth={3} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </section>
    </div>
  );
}
