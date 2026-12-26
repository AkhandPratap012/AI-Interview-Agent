export function interviewPlanPrompt({ jobTitle, jobDescription, experience, interviewType, questionCount }) {
  return [
    {
      role: "system",
      content:
        "You are an expert interviewer. Create a realistic interview plan. Return JSON only.",
    },
    {
      role: "user",
      content: `Create ${questionCount} interview questions.
Job title: ${jobTitle || "Not specified"}
Job description: ${jobDescription || "Not specified"}
Experience level: ${experience}
Interview type: ${interviewType}

Rules:
- Mix opening, core, and closing questions for this job.
- For technical interviews, ask role-relevant technical questions.
- For HR interviews, ask behavioral and motivation questions.
- For mixed interviews, combine both.
- Questions must be clear and spoken-friendly.

Return JSON:
{
  "roleSummary": "one sentence about the role",
  "questions": [
    { "id": "q1", "text": "question text", "focus": "skill or topic" }
  ]
}`,
    },
  ];
}

export function rightAnswerPrompt({ jobTitle, jobDescription, experience, question, answer }) {
  return [
    {
      role: "system",
      content:
        "You are an expert interview coach. Write one strong sample answer the candidate can learn from. Return JSON only.",
    },
    {
      role: "user",
      content: `Job title: ${jobTitle || "Not specified"}
Job description: ${jobDescription || "Not specified"}
Experience: ${experience || "mid"}
Question: ${question}
Candidate answer: ${answer || "(no answer)"}

Write a clear right answer in spoken English, about 70-130 words.
Keep it realistic for this experience level.
Do not mention scores.

Return JSON: { "rightAnswer": "sample answer text" }`,
    },
  ];
}

export function followUpPrompt({ jobTitle, question, answer }) {
  return [
    {
      role: "system",
      content:
        "You are a professional interviewer. Ask one short follow-up. Return JSON only.",
    },
    {
      role: "user",
      content: `Job: ${jobTitle}
Question: ${question}
Candidate answer: ${answer}

Ask one follow-up that probes a missing detail. Do not give the correct answer.
Return JSON: { "followUp": "question text" }`,
    },
  ];
}

export function interviewReportPrompt(session) {
  const transcript = session.turns
    .map(
      (turn, index) =>
        `Q${index + 1} (${turn.focus || "general"}): ${turn.question}\nAnswer: ${turn.answer || "(no answer)"}${
          turn.followUp ? `\nFollow-up: ${turn.followUp}\nFollow-up answer: ${turn.followUpAnswer || "(no answer)"}` : ""
        }`
    )
    .join("\n\n");

  return [
    {
      role: "system",
      content:
        "You are a strict but supportive interview coach and English communication coach. Score fairly. Return JSON only.",
    },
    {
      role: "user",
      content: `Evaluate this interview.
Job title: ${session.config.jobTitle}
Job description: ${session.config.jobDescription || "Not specified"}
Experience: ${session.config.experience}
Interview type: ${session.config.interviewType}

Transcript:
${transcript}

Return JSON:
{
  "overallScore": 0-10,
  "jobFitSummary": "paragraph",
  "strengths": ["..."],
  "improvements": ["..."],
  "practicePlan": ["..."],
  "english": {
    "score": 0-10,
    "fluency": 0-10,
    "grammar": 0-10,
    "vocabulary": 0-10,
    "clarity": 0-10,
    "fillerWords": ["um", "like"],
    "notes": ["..."],
    "corrections": [
      { "said": "...", "better": "...", "why": "..." }
    ]
  },
  "questions": [
    {
      "question": "...",
      "answer": "...",
      "score": 0-10,
      "good": "...",
      "missing": "...",
      "sampleAnswer": "..."
    }
  ]
}`,
    },
  ];
}

export function practiceOpenPrompt({ topic, level }) {
  return [
    {
      role: "system",
      content: `You are a friendly English conversation partner. Speak at ${level} level. Keep replies short and natural. Ask one follow-up question. Return JSON only.`,
    },
    {
      role: "user",
      content: `Start a normal conversation about: ${topic}
Return JSON: { "reply": "opening message with a question" }`,
    },
  ];
}

export function practiceReplyPrompt({ topic, level, liveCorrections, history, userMessage }) {
  const transcript = history
    .map((item) => `${item.role === "assistant" ? "Partner" : "Learner"}: ${item.content}`)
    .join("\n");

  return [
    {
      role: "system",
      content: `You are a friendly English conversation partner. Speak at ${level} level. Continue a natural conversation about ${topic}. Return JSON only.`,
    },
    {
      role: "user",
      content: `Conversation so far:
${transcript}

Learner just said: ${userMessage}

Reply naturally in 1-3 sentences and ask one follow-up question.
${
  liveCorrections
    ? "If the learner made a clear English mistake, include one short correction. If the English is already fine, set correction to null."
    : "Set correction to null."
}

Return JSON:
{
  "reply": "your conversation reply",
  "correction": null or { "said": "...", "better": "...", "why": "..." }
}`,
    },
  ];
}

export function practiceReportPrompt(session) {
  const transcript = session.messages
    .map((item) => `${item.role === "assistant" ? "Partner" : "Learner"}: ${item.content}`)
    .join("\n");

  return [
    {
      role: "system",
      content:
        "You are an English communication coach. Review the learner's spoken or typed English. Return JSON only.",
    },
    {
      role: "user",
      content: `Topic: ${session.config.topic}
Level: ${session.config.level}

Transcript:
${transcript}

Return JSON:
{
  "overallScore": 0-10,
  "fluency": 0-10,
  "grammar": 0-10,
  "vocabulary": 0-10,
  "clarity": 0-10,
  "summary": "paragraph",
  "corrections": [
    { "said": "...", "better": "...", "why": "..." }
  ],
  "betterPhrases": [
    { "idea": "...", "better": "..." }
  ],
  "newPhrases": [
    { "phrase": "...", "meaning": "..." }
  ],
  "fillerNotes": ["..."],
  "speakingTips": ["..."],
  "practicePlan": ["..."]
}`,
    },
  ];
}
