export const DEFAULT_SETTINGS = {
  theme: "dark",
  voiceEnabled: true,
  speechRate: 1,
  englishLevel: "intermediate",
  liveCorrections: true,
};

export function createId() {
  return crypto.randomUUID();
}
