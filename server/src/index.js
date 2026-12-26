import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createStore } from "./db/index.js";
import { groqChat, hasGroqKey } from "./groq.js";
import { transcribeAudio } from "./transcribe.js";
import {
  followUpPrompt,
  interviewPlanPrompt,
  interviewReportPrompt,
  practiceOpenPrompt,
  practiceReplyPrompt,
  practiceReportPrompt,
  rightAnswerPrompt,
} from "./prompts.js";
import {
  makeInterviewSession,
  makePracticeSession,
  nowIso,
  publicSession,
  wordCount,
} from "./session.js";
import {
  buildDashboard,
  buildProgress,
  getQuestionDetail,
  reportToText,
  searchQuestions,
  summarizeSession,
} from "./stats.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env") });

const app = express();
const port = Number(process.env.PORT || 5050);

app.use(cors());
app.use(express.json({ limit: "10mb" }));

let store;

function asyncHandler(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

function requireSession(session, type) {
  if (!session) {
    const error = new Error("Session not found.");
    error.status = 404;
    throw error;
  }
  if (type && session.type !== type) {
    const error = new Error("Wrong session type.");
    error.status = 400;
    throw error;
  }
  return session;
}

app.post(
  "/api/speech/transcribe",
  asyncHandler(async (req, res) => {
    const text = await transcribeAudio({
      audio: req.body.audio,
      mimeType: req.body.mimeType,
      prompt: req.body.prompt,
      polish: Boolean(req.body.polish),
    });
    res.json({ text });
  })
);

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    groqConfigured: hasGroqKey(),
    database: store.provider,
  });
});

app.get(
  "/api/dashboard",
  asyncHandler(async (_req, res) => {
    const sessions = await store.listSessions();
    res.json(buildDashboard(sessions));
  })
);

async function makeRightAnswer(session, question, answer) {
  try {
    const result = await groqChat({
      json: true,
      temperature: 0.3,
      messages: rightAnswerPrompt({
        jobTitle: session.config.jobTitle,
        jobDescription: session.config.jobDescription,
        experience: session.config.experience,
        question,
        answer,
      }),
    });
    return String(result.rightAnswer || result.sampleAnswer || "").trim();
  } catch {
    return "";
  }
}

async function ensureRightAnswers(session) {
  if (session.type !== "interview") return session;
  let changed = false;
  for (const turn of session.turns || []) {
    if (turn.answer && !turn.rightAnswer) {
      turn.rightAnswer = await makeRightAnswer(session, turn.question, turn.answer);
      changed = true;
    }
    if (turn.followUp && turn.followUpAnswer && !turn.followUpRightAnswer) {
      turn.followUpRightAnswer = await makeRightAnswer(session, turn.followUp, turn.followUpAnswer);
      changed = true;
    }
  }
  if (changed) {
    session.updatedAt = nowIso();
    await store.saveSession(session);
  }
  return session;
}

app.get(
  "/api/search",
  asyncHandler(async (req, res) => {
    const sessions = await store.listSessions();
    res.json(searchQuestions(sessions, req.query.q));
  })
);

app.get(
  "/api/questions/:sessionId/:turnIndex",
  asyncHandler(async (req, res) => {
    const session = await ensureRightAnswers(
      requireSession(await store.getSession(req.params.sessionId), "interview")
    );
    const detail = getQuestionDetail(session, req.params.turnIndex, req.query.kind);
    if (!detail?.question) {
      const error = new Error("Question not found.");
      error.status = 404;
      throw error;
    }
    res.json(detail);
  })
);

app.get(
  "/api/history",
  asyncHandler(async (_req, res) => {
    const sessions = await store.listSessions();
    res.json(sessions.map(summarizeSession));
  })
);

app.get(
  "/api/history/:id",
  asyncHandler(async (req, res) => {
    const session = await ensureRightAnswers(requireSession(await store.getSession(req.params.id)));
    res.json({
      ...publicSession(session),
      reportText: reportToText(session),
    });
  })
);

app.get(
  "/api/progress",
  asyncHandler(async (_req, res) => {
    const sessions = await store.listSessions();
    res.json(buildProgress(sessions));
  })
);

app.get(
  "/api/settings",
  asyncHandler(async (_req, res) => {
    const settings = await store.getSettings();
    res.json({ ...settings, database: store.provider, groqConfigured: hasGroqKey() });
  })
);

app.put(
  "/api/settings",
  asyncHandler(async (req, res) => {
    const current = await store.getSettings();
    const next = await store.saveSettings({ ...current, ...req.body });
    res.json({ ...next, database: store.provider, groqConfigured: hasGroqKey() });
  })
);

app.post(
  "/api/interview/start",
  asyncHandler(async (req, res) => {
    const config = {
      jobTitle: String(req.body.jobTitle || "").trim(),
      jobDescription: String(req.body.jobDescription || "").trim(),
      experience: req.body.experience || "mid",
      interviewType: req.body.interviewType || "mixed",
      questionCount: Math.min(10, Math.max(3, Number(req.body.questionCount) || 5)),
    };

    if (!config.jobTitle && !config.jobDescription) {
      const error = new Error("Enter a job title or paste a job description.");
      error.status = 400;
      throw error;
    }

    const plan = await groqChat({
      json: true,
      temperature: 0.5,
      messages: interviewPlanPrompt(config),
    });

    const questions = (plan.questions || [])
      .filter((item) => item?.text)
      .slice(0, config.questionCount)
      .map((item, index) => ({
        id: item.id || `q${index + 1}`,
        text: item.text,
        focus: item.focus || "general",
      }));

    if (!questions.length) {
      const error = new Error("The interviewer could not create questions. Try again.");
      error.status = 502;
      throw error;
    }

    const session = makeInterviewSession(config, {
      roleSummary: plan.roleSummary,
      questions,
    });
    await store.saveSession(session);
    res.json(publicSession(session));
  })
);

app.post(
  "/api/interview/answer",
  asyncHandler(async (req, res) => {
    const session = requireSession(await store.getSession(req.body.sessionId), "interview");
    if (session.status !== "active") {
      const error = new Error("This interview is already finished.");
      error.status = 400;
      throw error;
    }

    const answer = String(req.body.answer || "").trim();
    if (!answer) {
      const error = new Error("Please speak or type an answer.");
      error.status = 400;
      throw error;
    }

    const turn = session.turns[session.currentIndex];
    session.messages.push({ role: "user", content: answer, at: nowIso() });

    if (session.awaitingFollowUp) {
      turn.followUpAnswer = answer;
      turn.followUpRightAnswer = await makeRightAnswer(session, turn.followUp, answer);
      session.awaitingFollowUp = false;
      session.currentIndex += 1;
    } else {
      turn.answer = answer;
      const shouldFollowUp = wordCount(answer) < 40;
      const rightAnswerPromise = makeRightAnswer(session, turn.question, answer);
      if (shouldFollowUp) {
        const [follow, rightAnswer] = await Promise.all([
          groqChat({
            json: true,
            temperature: 0.4,
            messages: followUpPrompt({
              jobTitle: session.config.jobTitle,
              question: turn.question,
              answer,
            }),
          }),
          rightAnswerPromise,
        ]);
        turn.rightAnswer = rightAnswer;
        turn.followUp = follow.followUp || "Can you give a specific example?";
        session.awaitingFollowUp = true;
        session.messages.push({ role: "assistant", content: turn.followUp, at: nowIso() });
        session.updatedAt = nowIso();
        await store.saveSession(session);
        return res.json({
          session: publicSession(session),
          done: false,
          prompt: turn.followUp,
          kind: "followup",
          question: turn.question,
          yourAnswer: answer,
          rightAnswer: turn.rightAnswer,
        });
      }
      turn.rightAnswer = await rightAnswerPromise;
      session.currentIndex += 1;
    }

    const done = session.currentIndex >= session.turns.length;
    let prompt = "";
    if (!done) {
      prompt = session.turns[session.currentIndex].question;
      session.messages.push({ role: "assistant", content: prompt, at: nowIso() });
    }

    session.updatedAt = nowIso();
    await store.saveSession(session);
    const answeredFollowUp = Boolean(turn.followUpAnswer) && turn.followUpAnswer === answer;
    res.json({
      session: publicSession(session),
      done,
      prompt,
      kind: done ? "complete" : "question",
      question: answeredFollowUp ? turn.followUp : turn.question,
      yourAnswer: answer,
      rightAnswer: answeredFollowUp ? turn.followUpRightAnswer : turn.rightAnswer,
    });
  })
);

app.post(
  "/api/interview/finish",
  asyncHandler(async (req, res) => {
    const session = requireSession(await store.getSession(req.body.sessionId), "interview");
    const report = await groqChat({
      json: true,
      temperature: 0.3,
      messages: interviewReportPrompt(session),
    });
    session.report = report;
    session.score = Number(report.overallScore) || 0;
    session.status = "completed";
    session.updatedAt = nowIso();
    await store.saveSession(session);
    res.json({
      ...publicSession(session),
      reportText: reportToText(session),
    });
  })
);

app.post(
  "/api/interview/retry",
  asyncHandler(async (req, res) => {
    const previous = requireSession(await store.getSession(req.body.sessionId), "interview");
    const weak = (previous.report?.questions || [])
      .filter((item) => (item.score ?? 10) <= 6)
      .map((item, index) => ({
        id: `retry-${index + 1}`,
        text: item.question,
        focus: "retry",
      }));

    if (!weak.length) {
      const error = new Error("No weak questions to retry. Great work.");
      error.status = 400;
      throw error;
    }

    const session = makeInterviewSession(
      { ...previous.config, questionCount: weak.length, retryOf: previous.id },
      { roleSummary: previous.roleSummary, questions: weak }
    );
    session.title = `Retry: ${previous.title}`;
    await store.saveSession(session);
    res.json(publicSession(session));
  })
);

app.post(
  "/api/practice/start",
  asyncHandler(async (req, res) => {
    const settings = await store.getSettings();
    const config = {
      topic: String(req.body.topic || "").trim() || "daily life",
      level: req.body.level || settings.englishLevel || "intermediate",
      liveCorrections:
        typeof req.body.liveCorrections === "boolean"
          ? req.body.liveCorrections
          : settings.liveCorrections,
    };

    const opening = await groqChat({
      json: true,
      temperature: 0.7,
      messages: practiceOpenPrompt(config),
    });

    const session = makePracticeSession(config, opening.reply || `Let's talk about ${config.topic}. How was your day?`);
    await store.saveSession(session);
    res.json(publicSession(session));
  })
);

app.post(
  "/api/practice/message",
  asyncHandler(async (req, res) => {
    const session = requireSession(await store.getSession(req.body.sessionId), "practice");
    if (session.status !== "active") {
      const error = new Error("This conversation is already finished.");
      error.status = 400;
      throw error;
    }

    const message = String(req.body.message || "").trim();
    if (!message) {
      const error = new Error("Please speak or type a message.");
      error.status = 400;
      throw error;
    }

    session.messages.push({ role: "user", content: message, at: nowIso() });
    const result = await groqChat({
      json: true,
      temperature: 0.7,
      messages: practiceReplyPrompt({
        topic: session.config.topic,
        level: session.config.level,
        liveCorrections: session.config.liveCorrections,
        history: session.messages,
        userMessage: message,
      }),
    });

    const reply = result.reply || "That is interesting. Can you tell me more?";
    const correction = session.config.liveCorrections ? result.correction || null : null;
    session.messages.push({
      role: "assistant",
      content: reply,
      correction,
      at: nowIso(),
    });
    session.updatedAt = nowIso();
    await store.saveSession(session);
    res.json({ session: publicSession(session), reply, correction });
  })
);

app.post(
  "/api/practice/finish",
  asyncHandler(async (req, res) => {
    const session = requireSession(await store.getSession(req.body.sessionId), "practice");
    const report = await groqChat({
      json: true,
      temperature: 0.3,
      messages: practiceReportPrompt(session),
    });
    session.report = report;
    session.score = Number(report.overallScore) || 0;
    session.status = "completed";
    session.updatedAt = nowIso();
    await store.saveSession(session);
    res.json({
      ...publicSession(session),
      reportText: reportToText(session),
    });
  })
);

app.use((error, _req, res, _next) => {
  const status = error.status || 500;
  res.status(status).json({ error: error.message || "Something went wrong." });
});

const clientDist = path.resolve(__dirname, "../../client/dist");
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/^(?!\/api).*/, (_req, res) => {
    res.sendFile(path.join(clientDist, "index.html"));
  });
}

store = await createStore();
app.listen(port, "0.0.0.0", () => {
  console.log(`Interview agent running on http://localhost:${port}`);
  console.log(`Database: ${store.provider}`);
  console.log(`Groq key: ${hasGroqKey() ? "configured" : "missing"}`);
});
