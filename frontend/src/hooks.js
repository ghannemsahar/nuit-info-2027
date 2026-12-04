import { useCallback, useEffect, useRef, useState } from "react";

/* ---- visitor preferences (localStorage can be blocked, so every access is guarded) ---- */
const read = (k, d) => {
  try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; }
};
const write = (k, v) => {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ }
};

export function usePrefs() {
  const [prefs, setPrefs] = useState(() => ({
    size: read("size", 1),
    hc: read("hc", false),
    plain: read("plain", false),
    calm: read("calm", window.matchMedia("(prefers-reduced-motion: reduce)").matches),
  }));
  useEffect(() => {
    const root = document.documentElement;
    root.style.fontSize = 16 * prefs.size + "px";
    root.classList.toggle("hc", prefs.hc);
    root.classList.toggle("calm", prefs.calm);
  }, [prefs]);
  const setPref = useCallback((key, value) => {
    write(key, value);
    setPrefs((p) => ({ ...p, [key]: value }));
  }, []);
  return [prefs, setPref];
}

/* ---- read-aloud: a recorded audio_url if the exhibit has one, otherwise the browser voice ---- */
export function useSpeech() {
  const [speakingId, setSpeakingId] = useState(null);
  const audio = useRef(null);
  const token = useRef(0); // ignores "ended" events from a voice we already replaced

  const stop = useCallback(() => {
    token.current++;
    window.speechSynthesis?.cancel();
    audio.current?.pause();
    audio.current = null;
    setSpeakingId(null);
  }, []);

  const toggle = useCallback((id, text, audioUrl) => {
    if (speakingId === id) { stop(); return; }
    stop();
    const mine = token.current;
    const done = () => { if (token.current === mine) stop(); };
    setSpeakingId(id);
    const speak = () => {
      if (!("speechSynthesis" in window)) { done(); return; }
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "en-US"; u.rate = 0.95; u.onend = done; u.onerror = done;
      window.speechSynthesis.speak(u);
    };
    if (audioUrl) {
      const a = new Audio(audioUrl);
      audio.current = a; a.onended = done;
      a.play().catch(speak);
    } else speak();
  }, [speakingId, stop]);

  useEffect(() => stop, [stop]);
  return { speakingId, toggle, stop };
}
