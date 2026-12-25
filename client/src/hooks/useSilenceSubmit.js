import { useEffect, useRef, useState } from "react";

const SILENCE_SECONDS = 10;

export function useSilenceSubmit({ enabled, text, speaking, busy, onSubmit }) {
  const [remaining, setRemaining] = useState(SILENCE_SECONDS);
  const [quiet, setQuiet] = useState(true);
  const onSubmitRef = useRef(onSubmit);
  onSubmitRef.current = onSubmit;

  useEffect(() => {
    if (speaking) {
      setQuiet(false);
      return undefined;
    }
    const timer = setTimeout(() => setQuiet(true), 800);
    return () => clearTimeout(timer);
  }, [speaking]);

  useEffect(() => {
    setRemaining(SILENCE_SECONDS);
  }, [enabled, text, quiet, busy]);

  useEffect(() => {
    if (!enabled || busy || !quiet) return undefined;

    const timer = setInterval(() => {
      setRemaining((value) => {
        if (value > 1) return value - 1;
        if (String(text || "").trim()) {
          onSubmitRef.current?.();
        }
        return SILENCE_SECONDS;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [enabled, busy, quiet, text]);

  return remaining;
}
