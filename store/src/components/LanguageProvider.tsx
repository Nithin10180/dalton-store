"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { LANG_LABELS, STRINGS, type LangCode, type LangStrings } from "@/lib/i18n";

const STORAGE_KEY = "dalton.lang";

interface LanguageContextValue {
  lang: LangCode;
  t: LangStrings;
  setLang: (code: LangCode) => void;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: "en",
  t: STRINGS.en,
  setLang: () => {},
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<LangCode>("en");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) as LangCode | null;
      if (saved === "en" || saved === "kn" || saved === "hi") {
        setLangState(saved);
        document.documentElement.lang = saved === "en" ? "en-IN" : `${saved}-IN`;
      }
    } catch {
      // ignore storage failures
    }
  }, []);

  const setLang = useCallback((code: LangCode) => {
    setLangState(code);
    try {
      localStorage.setItem(STORAGE_KEY, code);
      document.documentElement.lang = code === "en" ? "en-IN" : `${code}-IN`;
    } catch {
      // ignore
    }
  }, []);

  return (
    <LanguageContext.Provider value={{ lang, t: STRINGS[lang], setLang }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}

export function LanguageSwitcher() {
  const { lang, setLang } = useLanguage();
  return (
    <div
      role="group"
      aria-label="Choose display language"
      className="inline-flex shrink-0 items-center rounded-lg border border-[#d6c97a] bg-white/70 p-0.5 text-[10px] font-extrabold"
    >
      {(["en", "kn", "hi"] as LangCode[]).map((code) => (
        <button
          key={code}
          type="button"
          onClick={() => setLang(code)}
          aria-pressed={lang === code}
          title={LANG_LABELS[code].name}
          className={`rounded-md px-1.5 py-0.5 transition-colors ${
            lang === code
              ? "bg-[#191a16] text-[#ffda24]"
              : "text-[#3d3106] hover:bg-white"
          }`}
        >
          {LANG_LABELS[code].short}
        </button>
      ))}
    </div>
  );
}
