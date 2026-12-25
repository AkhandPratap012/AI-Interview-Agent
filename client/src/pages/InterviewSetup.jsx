import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import { useApp } from "../context/AppContext";

export default function InterviewSetup() {
  const navigate = useNavigate();
  const { setToast } = useApp();
  const [form, setForm] = useState({
    jobTitle: "",
    jobDescription: "",
    experience: "mid",
    interviewType: "mixed",
    questionCount: 5,
  });
  const [loading, setLoading] = useState(false);

  async function onSubmit(event) {
    event.preventDefault();
    setLoading(true);
    try {
      const session = await api.startInterview(form);
      navigate(`/interview/${session.id}`, { state: session });
    } catch (error) {
      setToast(error.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="card" onSubmit={onSubmit}>
      <h1 className="page-title">Interview setup</h1>
      <p className="muted" style={{ margin: "10px 0 20px" }}>
        Enter any job title or paste a full job description.
      </p>
      <label className="field">
        Job title
        <input
          value={form.jobTitle}
          onChange={(event) => setForm({ ...form, jobTitle: event.target.value })}
          placeholder="Frontend Developer, Nurse, Sales Manager..."
        />
      </label>
      <label className="field">
        Job description
        <textarea
          value={form.jobDescription}
          onChange={(event) => setForm({ ...form, jobDescription: event.target.value })}
          placeholder="Paste the job description here if you have one."
        />
      </label>
      <div className="grid two-col">
        <label className="field">
          Experience
          <select
            value={form.experience}
            onChange={(event) => setForm({ ...form, experience: event.target.value })}
          >
            <option value="junior">Junior</option>
            <option value="mid">Mid-level</option>
            <option value="senior">Senior</option>
          </select>
        </label>
        <label className="field">
          Interview type
          <select
            value={form.interviewType}
            onChange={(event) => setForm({ ...form, interviewType: event.target.value })}
          >
            <option value="hr">HR / behavioral</option>
            <option value="technical">Technical</option>
            <option value="mixed">Mixed</option>
          </select>
        </label>
      </div>
      <label className="field">
        Number of questions
        <input
          type="number"
          min="3"
          max="10"
          value={form.questionCount}
          onChange={(event) => setForm({ ...form, questionCount: event.target.value })}
        />
      </label>
      <button className="btn" disabled={loading}>
        {loading ? "Preparing interviewer..." : "Start interview"}
      </button>
    </form>
  );
}
