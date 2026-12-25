# Interview Coach

A free local app that can:

- Interview you for **any job**
- Practice **English conversation** on any topic
- Give scores, improvement notes, sample answers, and English corrections

You can speak with the microphone or type your answers.

## What we use

- React + Vite dashboard
- Node.js + Express API
- Groq free API for the AI interviewer and English coach
- Browser speech recognition and speech playback
- MongoDB **or** PostgreSQL, with local JSON fallback if no database URL is set

## 1. Get a free Groq key

1. Open [https://console.groq.com](https://console.groq.com)
2. Create a free account
3. Create an API key
4. Paste it into `server/.env`:

```
GROQ_API_KEY=your_real_key_here
```

No payment is required for the free Groq key.

## 2. Optional database setup

The app works with no database. Sessions are then saved in `server/data/store.json`.

### MongoDB

```
MONGODB_URI=mongodb://127.0.0.1:27017/interview_agent
```

### PostgreSQL

```
DATABASE_URL=postgres://postgres:postgres@127.0.0.1:5432/interview_agent
```

If both URLs are present, MongoDB is used unless you set:

```
DB_PROVIDER=postgres
```

## 3. Install and run

```bash
cd AI-Interview-Agent
npm run install:all
```

Start the API:

```bash
npm run server
```

Start the website in a second terminal:

```bash
npm run client
```

Open [http://localhost:5173](http://localhost:5173) in Chrome or Edge and allow the microphone.

## How to use it

1. Open the dashboard
2. Start an interview with a job title or job description
3. Or start English practice and talk about any topic
4. End the session to get feedback
5. Check History and Progress later

## Notes

- Voice works best in Chrome or Edge
- If Groq is missing, the dashboard still opens, but live AI sessions will ask you to add the key
- Add either MongoDB or PostgreSQL if you want a real database
