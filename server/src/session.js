import { createId } from "./db/defaults.js";

export function nowIso() {
  return new Date().toISOString();
}

export function wordCount(text) {
  return String(text || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

export function publicSession(session) {
  if (!session) return null;
  return session;
}

export function makeInterviewSession(config, plan) {
  const createdAt = nowIso();
  return {
    id: createId(),
    type: "interview",
    status: "active",
    title: config.jobTitle || "Interview practice",
    score: null,
    createdAt,
    updatedAt: createdAt,
    config,
    roleSummary: plan.roleSummary || "",
    questions: plan.questions,
    currentIndex: 0,
    awaitingFollowUp: false,
    turns: plan.questions.map((question) => ({
      id: question.id,
      question: question.text,
      focus: question.focus,
      answer: "",
      rightAnswer: "",
      followUp: "",
      followUpAnswer: "",
      followUpRightAnswer: "",
    })),
    messages: [
      {
        role: "assistant",
        content: plan.questions[0]?.text || "Tell me about yourself.",
        at: createdAt,
      },
    ],
    report: null,
  };
}

export function makePracticeSession(config, opening) {
  const createdAt = nowIso();
  return {
    id: createId(),
    type: "practice",
    status: "active",
    title: config.topic,
    score: null,
    createdAt,
    updatedAt: createdAt,
    config,
    messages: [
      {
        role: "assistant",
        content: opening,
        at: createdAt,
      },
    ],
    report: null,
  };
}
