import { useApp } from "../context/AppContext";

export default function Settings() {
  const { settings, updateSettings, setToast } = useApp();

  async function save(patch) {
    try {
      await updateSettings(patch);
      setToast("Settings saved.");
    } catch (error) {
      setToast(error.message);
    }
  }

  return (
    <section className="card">
      <h1 className="page-title">Settings</h1>
      <p className="muted" style={{ margin: "10px 0 20px" }}>
        Database in use: <strong>{settings.database}</strong>. Groq key:{" "}
        <strong>{settings.groqConfigured ? "configured" : "missing"}</strong>
      </p>
      <label className="field">
        Theme
        <select value={settings.theme} onChange={(event) => save({ theme: event.target.value })}>
          <option value="dark">Dark</option>
          <option value="light">Light</option>
        </select>
      </label>
      <label className="row" style={{ marginBottom: 16 }}>
        <input
          type="checkbox"
          checked={settings.voiceEnabled}
          onChange={(event) => save({ voiceEnabled: event.target.checked })}
        />
        Speak questions and replies out loud
      </label>
      <label className="field">
        Speaking rate
        <input
          type="range"
          min="0.7"
          max="1.3"
          step="0.1"
          value={settings.speechRate}
          onChange={(event) => save({ speechRate: Number(event.target.value) })}
        />
      </label>
      <label className="field">
        Default English level
        <select
          value={settings.englishLevel}
          onChange={(event) => save({ englishLevel: event.target.value })}
        >
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
          <option value="advanced">Advanced</option>
        </select>
      </label>
      <label className="row">
        <input
          type="checkbox"
          checked={settings.liveCorrections}
          onChange={(event) => save({ liveCorrections: event.target.checked })}
        />
        Show live English corrections by default
      </label>
    </section>
  );
}
