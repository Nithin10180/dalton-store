"use client";

import React, { useRef, useState } from "react";
import { Mic, MicOff } from "lucide-react";
import { LANG_LABELS } from "@/lib/i18n";
import { useLanguage } from "./LanguageProvider";
import { useStore } from "./StoreProvider";

interface SpeechResultLike {
  results: { [index: number]: { [index: number]: { transcript: string } } };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechResultLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

type SpeechCtor = new () => SpeechRecognitionLike;

/**
 * Free browser Web Speech API voice search trigger (zero paid speech APIs).
 * Safely explains when the browser does not support voice recognition.
 */
export function VoiceSearchButton({
  onTranscript,
}: {
  onTranscript: (text: string) => void;
}) {
  const { lang } = useLanguage();
  const { showToast } = useStore();
  const [listening, setListening] = useState(false);
  const recRef = useRef<SpeechRecognitionLike | null>(null);

  const toggle = () => {
    if (listening && recRef.current) {
      recRef.current.stop();
      setListening(false);
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: SpeechCtor;
      webkitSpeechRecognition?: SpeechCtor;
    };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) {
      showToast("Voice search is not supported in this browser — type or use image search.");
      return;
    }

    try {
      const rec = new Ctor();
      rec.lang = LANG_LABELS[lang].speechLocale;
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (evt) => {
        const transcript = evt.results?.[0]?.[0]?.transcript?.trim();
        if (transcript) {
          onTranscript(transcript);
          showToast(`Heard: "${transcript}"`);
        }
      };
      rec.onerror = () => {
        setListening(false);
        showToast("Voice capture cancelled or microphone denied.");
      };
      rec.onend = () => setListening(false);
      recRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      showToast("Could not start microphone voice search.");
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={listening ? "Stop voice search" : "Voice search"}
      aria-pressed={listening}
      title={listening ? "Listening…" : "Search by voice (Web Speech API)"}
      className={`rounded-full p-1.5 transition-colors ${
        listening
          ? "bg-[#ffda24] text-[#191a16]"
          : "text-[#5c5f58] hover:bg-[#e5e6e1] hover:text-[#191a16]"
      }`}
    >
      {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
    </button>
  );
}
