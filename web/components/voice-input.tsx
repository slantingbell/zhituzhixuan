"use client";

import { useEffect, useRef, useState } from "react";

type AnyRec = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((e: any) => void) | null;
  onerror: ((e: any) => void) | null;
  onend: (() => void) | null;
};

export function MicButton({
  onText,
  className = "",
}: {
  onText: (text: string) => void;
  className?: string;
}) {
  const [supported, setSupported] = useState(true);
  const [listening, setListening] = useState(false);
  const recRef = useRef<AnyRec | null>(null);

  useEffect(() => {
    const w = window as any;
    if (!w.SpeechRecognition && !w.webkitSpeechRecognition) setSupported(false);
    return () => {
      try {
        recRef.current?.stop();
      } catch {
        /* ignore */
      }
    };
  }, []);

  const start = () => {
    if (listening) return;
    const w = window as any;
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) {
      window.alert("当前浏览器不支持语音输入。可以改用 Edge，或直接打字。");
      return;
    }
    const rec: AnyRec = new Ctor();
    rec.lang = "zh-CN";
    rec.interimResults = false;
    rec.continuous = false;
    rec.onresult = (e: any) => {
      let text = "";
      for (let i = e.resultIndex; i < e.results.length; i += 1) {
        if (e.results[i].isFinal) text += e.results[i][0].transcript;
      }
      if (text.trim()) onText(text.trim());
    };
    rec.onerror = (e: any) => {
      setListening(false);
      if (e.error === "not-allowed") {
        window.alert("麦克风没有权限。请允许麦克风，或改用文字输入。");
      } else if (e.error === "network") {
        window.alert("语音服务连不上。可以改用 Edge，或直接输入。");
      } else if (e.error !== "aborted") {
        window.alert("语音输入失败，请重试，或直接输入。");
      }
    };
    rec.onend = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    try {
      rec.start();
    } catch {
      setListening(false);
    }
  };

  return (
    <button
      type="button"
      onClick={start}
      title="语音输入：录音由浏览器厂商的语音服务处理，我们不保存"
      aria-label="语音输入"
      disabled={!supported}
      className={`inline-flex items-center gap-1.5 text-[11px] px-2.5 py-1.5 rounded-[7px] border border-[var(--line-strong)] bg-white/55 hover:border-[var(--teal)] disabled:opacity-45 disabled:cursor-not-allowed ${
        listening ? "text-[var(--clay)] border-[var(--clay)]" : "text-[var(--ink-2)]"
      } ${className}`}
    >
      <span className={`dot ${listening ? "text-[var(--clay)]" : "text-[var(--teal)]"}`} />
      {listening ? "正在听…" : "语音输入"}
    </button>
  );
}
