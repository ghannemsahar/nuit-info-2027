import { useCallback, useEffect, useRef, useState } from "react";
import { getScreen } from "./api";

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

  const toggle = useCallback((id, text, audioUrl, lang = "en-US") => {
    if (speakingId === id) { stop(); return; }
    stop();
    const mine = token.current;
    const done = () => { if (token.current === mine) stop(); };
    setSpeakingId(id);
    const speak = () => {
      if (!("speechSynthesis" in window)) { done(); return; }
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang; u.rate = 0.95; u.onend = done; u.onerror = done;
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

/* ---- pairing: an AI guide (through the MCP server) can move this page and tell the visitor what it did ---- */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => ALPHABET[b % ALPHABET.length]).join("");

export function usePairing(onEvent) {
  const [on, setOn] = useState(false);
  const [code] = useState(newCode);
  const seen = useRef({ seq: null, nseq: null });

  useEffect(() => {
    if (!on) { seen.current = { seq: null, nseq: null }; return; }
    let live = true;
    const poll = () => {
      if (document.hidden) return;
      getScreen(code).then((s) => {
        if (!live) return;
        const p = seen.current;
        if (p.seq === null) { seen.current = { seq: s.seq, nseq: s.notice_seq }; return; }
        if (s.seq !== p.seq && s.year) { p.seq = s.seq; onEvent({ type: "travel", year: s.year }); }
        if (s.notice_seq !== p.nseq && s.notice) { p.nseq = s.notice_seq; onEvent({ type: "notice", ...s.notice }); }
      }).catch(() => {});
    };
    poll();
    const id = setInterval(poll, 1500);
    return () => { live = false; clearInterval(id); };
  }, [on, code, onEvent]);

  return { on, setOn, code };
}
