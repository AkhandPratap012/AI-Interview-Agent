function average(values) {
  if (!values.length) return 0;
  return Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10;
}

function dayKey(date) {
  return new Date(date).toISOString().slice(0, 10);
}

export function buildDashboard(sessions) {
  const completed = sessions.filter((session) => session.status === "completed");
  const interviews = completed.filter((session) => session.type === "interview");
  const practices = completed.filter((session) => session.type === "practice");

  const days = new Set(completed.map((session) => dayKey(session.updatedAt)));
  let streak = 0;
  const cursor = new Date();
  while (days.has(cursor.toISOString().slice(0, 10))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  const weakAreas = [];
  for (const session of interviews) {
    for (const item of session.report?.questions || []) {
      if ((item.score ?? 10) <= 6) {
        weakAreas.push(item.question);
      }
    }
  }

  return {
    totals: {
      sessions: completed.length,
      interviews: interviews.length,
      practices: practices.length,
      streak,
    },
    averages: {
      interview: average(interviews.map((session) => session.score || 0)),
      english: average(
        [...interviews, ...practices].map((session) =>
          session.type === "practice"
            ? session.score || 0
            : session.report?.english?.score || session.score || 0
        )
      ),
    },
    recent: sessions.slice(0, 6).map(summarizeSession),
    weakAreas: [...new Set(weakAreas)].slice(0, 5),
  };
}

export function buildProgress(sessions) {
  const completed = sessions
    .filter((session) => session.status === "completed")
    .sort((a, b) => new Date(a.updatedAt) - new Date(b.updatedAt));

  return {
    interview: completed
      .filter((session) => session.type === "interview")
      .map((session) => ({
        id: session.id,
        date: session.updatedAt,
        title: session.title,
        score: session.score || 0,
        english: session.report?.english?.score || 0,
      })),
    practice: completed
      .filter((session) => session.type === "practice")
      .map((session) => ({
        id: session.id,
        date: session.updatedAt,
        title: session.title,
        score: session.score || 0,
        fluency: session.report?.fluency || 0,
        grammar: session.report?.grammar || 0,
        vocabulary: session.report?.vocabulary || 0,
        clarity: session.report?.clarity || 0,
      })),
  };
}

function matchesQuery(value, query) {
  return String(value || "")
    .toLowerCase()
    .includes(query);
}

export function searchQuestions(sessions, rawQuery) {
  const query = String(rawQuery || "").trim().toLowerCase();
  if (!query) return [];

  const results = [];
  for (const session of sessions) {
    if (session.type !== "interview") continue;
    for (const [turnIndex, turn] of (session.turns || []).entries()) {
      if (
        matchesQuery(turn.question, query) ||
        matchesQuery(turn.answer, query) ||
        matchesQuery(turn.rightAnswer, query) ||
        matchesQuery(session.title, query)
      ) {
        results.push({
          sessionId: session.id,
          turnIndex,
          kind: "question",
          question: turn.question,
          answer: turn.answer || "",
          rightAnswer: turn.rightAnswer || "",
          title: session.title,
          status: session.status,
          updatedAt: session.updatedAt,
        });
      }

      if (
        turn.followUp &&
        (matchesQuery(turn.followUp, query) ||
          matchesQuery(turn.followUpAnswer, query) ||
          matchesQuery(turn.followUpRightAnswer, query) ||
          matchesQuery(session.title, query))
      ) {
        results.push({
          sessionId: session.id,
          turnIndex,
          kind: "followup",
          question: turn.followUp,
          answer: turn.followUpAnswer || "",
          rightAnswer: turn.followUpRightAnswer || "",
          title: session.title,
          status: session.status,
          updatedAt: session.updatedAt,
        });
      }
    }
  }

  return results.slice(0, 40);
}

export function getQuestionDetail(session, turnIndex, kind = "question") {
  const turn = session?.turns?.[Number(turnIndex)];
  if (!session || session.type !== "interview" || !turn) return null;
  const followUp = kind === "followup";
  return {
    sessionId: session.id,
    turnIndex: Number(turnIndex),
    kind: followUp ? "followup" : "question",
    title: session.title,
    jobTitle: session.config?.jobTitle || session.title,
    question: followUp ? turn.followUp : turn.question,
    answer: followUp ? turn.followUpAnswer : turn.answer,
    rightAnswer: followUp ? turn.followUpRightAnswer : turn.rightAnswer,
    status: session.status,
    updatedAt: session.updatedAt,
  };
}

export function summarizeSession(session) {
  return {
    id: session.id,
    type: session.type,
    status: session.status,
    title: session.title,
    score: session.score,
    createdAt: session.createdAt,
    updatedAt: session.updatedAt,
  };
}

export function reportToText(session) {
  if (!session?.report) return "No report yet.";
  if (session.type === "interview") {
    const report = session.report;
    const lines = [
      `Interview report: ${session.title}`,
      `Overall score: ${report.overallScore}/10`,
      "",
      report.jobFitSummary,
      "",
      "Improvements:",
      ...(report.improvements || []).map((item) => `- ${item}`),
      "",
      "Questions:",
    ];
    for (const item of report.questions || []) {
      lines.push(`Q: ${item.question}`);
      lines.push(`Score: ${item.score}/10`);
      lines.push(`Your answer: ${item.answer}`);
      lines.push(`Better answer: ${item.sampleAnswer}`);
      lines.push("");
    }
    return lines.join("\n");
  }

  const report = session.report;
  return [
    `English practice report: ${session.title}`,
    `Overall score: ${report.overallScore}/10`,
    report.summary,
    "",
    "Corrections:",
    ...(report.corrections || []).map((item) => `- ${item.said} → ${item.better}`),
  ].join("\n");
}
