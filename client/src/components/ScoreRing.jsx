export default function ScoreRing({ score = 0, label = "Score" }) {
  const value = Math.max(0, Math.min(10, Number(score) || 0));
  const radius = 46;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (value / 10) * circumference;

  return (
    <div>
      <svg className="score-ring" viewBox="0 0 120 120">
        <circle cx="60" cy="60" r={radius} stroke="var(--line)" strokeWidth="10" fill="none" />
        <circle
          cx="60"
          cy="60"
          r={radius}
          stroke="var(--accent)"
          strokeWidth="10"
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform="rotate(-90 60 60)"
        />
        <text x="60" y="66" textAnchor="middle" fill="currentColor" fontSize="22">
          {value.toFixed(1)}
        </text>
      </svg>
      <div className="muted">{label}</div>
    </div>
  );
}
