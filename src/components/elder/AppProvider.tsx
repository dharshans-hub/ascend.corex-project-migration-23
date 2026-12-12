import { useNavigate, useRouter } from "@tanstack/react-router";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { actionForCommand, matchCommand, type LocalVoiceAction } from "@/elder/commands";
import { appendVoiceTurn, type LastContext, type VoiceTurn } from "@/elder/conversation";
import { isSpotAlert, type SpotAlert } from "@/elder/data";
import { KEY_STORAGE, envGeminiKey, routeBuddy } from "@/elder/gemini";
import type { LatLng } from "@/elder/geo";
import { guidanceForPlace, guidanceForText, guidanceSpeech, touristPlaceById } from "@/elder/guidance";
import { LANGS, localeOf, tr, type Lang, type StrKey } from "@/elder/i18n";
import { prop } from "@/elder/json";
import { detectLocalLanguage } from "@/elder/language";
import { NEAREST, localRouteQuery } from "@/elder/routes";
import { fill, normalizeContacts, type Contact } from "@/elder/sos";
import {
  createRecognition,
  listenForVoiceChanges,
  speakText,
  stopSpeaking,
  transcriptOf,
  type Recognition,
} from "@/elder/speech";

import { AppContext, type Ctx, type DialogKind, type Family } from "./app-context";

export { useApp } from "./app-context";
export type { DialogKind, Family } from "./app-context";

const PREFS = "elderbuddy_prefs";
const FAMILY = "elderbuddy_family";
const SPOTS = "elderbuddy_spots";
const CONTACTS = "elderbuddy_contacts";

function readJson(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return parsed;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: the app keeps working for this visit.
  }
}

function confirmationFor(action: LocalVoiceAction): StrKey {
  switch (action) {
    case "OPEN_HOME":
      return "opHome";
    case "OPEN_HOSPITALS":
      return "opHospitals";
    case "OPEN_MAP":
      return "opMap";
    case "OPEN_PLACES":
      return "opPlaces";
    case "SHOW_ROUTE":
      return "opRoute";
    case "OPEN_MEDICINE":
      return "opScan";
    case "OPEN_LIVE_CAMERA":
      return "opLiveCamera";
    case "CAPTURE_MEDICINE":
      return "opCapture";
    case "OPEN_REMINDERS":
      return "opReminders";
    case "OPEN_SETTINGS":
      return "opSettings";
    case "CALL_108":
      return "opAmbulance";
    case "SOS_FAMILY":
      return "opEmergency";
    case "TOGGLE_LARGE_TEXT":
      return "opLargeText";
    case "TOGGLE_HIGH_CONTRAST":
      return "opHighContrast";
    case "GO_BACK":
      return "opBack";
  }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const router = useRouter();

  const [lang, setLangState] = useState<Lang>("en");
  const [largeText, setLargeText] = useState(false);
  const [highContrast, setHighContrast] = useState(false);
  const [apiKey, setApiKeyState] = useState("");
  const [contacts, setContactsState] = useState<Contact[]>(() => normalizeContacts(null, null));
  const family = useMemo<Family>(() => contacts[0] ?? { name: "", phone: "" }, [contacts]);
  const [spots, setSpots] = useState<SpotAlert[]>([]);
  const [position, setPosition] = useState<LatLng | null>(null);
  const [loaded, setLoaded] = useState(false);

  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceExpanded, setVoiceExpanded] = useState(false);
  const [languageNotice, setLanguageNotice] = useState("");
  const [lastContext, setLastContext] = useState<LastContext | null>(null);
  const [thinking, setThinking] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [reply, setReply] = useState("");
  const [replyLocal, setReplyLocal] = useState(false);
  const [notice, setNotice] = useState("");
  const [dialog, setDialog] = useState<DialogKind>("none");

  const recRef = useRef<Recognition | null>(null);
  const requestRef = useRef(0);
  const historyRef = useRef<VoiceTurn[]>([]);
  const contextRef = useRef<LastContext | null>(null);
  const collapseTimerRef = useRef<number | null>(null);
  const languageTimerRef = useRef<number | null>(null);

  // Load everything saved on this device once the browser is ready.
  useEffect(() => {
    const prefs = readJson(PREFS);
    const savedLang = prop(prefs, "lang");
    if (savedLang === "en" || savedLang === "ta" || savedLang === "hi" || savedLang === "kn")
      setLangState(savedLang);
    setLargeText(prop(prefs, "largeText") === true);
    setHighContrast(prop(prefs, "highContrast") === true);
    setApiKeyState(window.localStorage.getItem(KEY_STORAGE) ?? "");
    setContactsState(normalizeContacts(readJson(CONTACTS), readJson(FAMILY)));
    const savedSpots = readJson(SPOTS);
    setSpots(Array.isArray(savedSpots) ? savedSpots.filter(isSpotAlert) : []);
    setLoaded(true);
    return listenForVoiceChanges();
  }, []);

  useEffect(() => {
    if (!loaded) return;
    writeJson(PREFS, { lang, largeText, highContrast });
  }, [loaded, lang, largeText, highContrast]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("lt", largeText);
    root.classList.toggle("hc", highContrast);
    root.lang = lang;
  }, [largeText, highContrast, lang]);

  const langRef = useRef(lang);

  useLayoutEffect(() => {
    langRef.current = lang;
  });
  const effectiveKey = envGeminiKey() || apiKey;
  const keyRef = useRef(effectiveKey);
  useLayoutEffect(() => {
    keyRef.current = effectiveKey;
  });
  const posRef = useRef(position);
  useLayoutEffect(() => {
    posRef.current = position;
  });

  const t = useCallback((k: StrKey) => tr(lang, k), [lang]);

  const say = useCallback((text: string) => {
    // Never let the app's own voice become the next microphone transcript.
    const recognition = recRef.current;
    recRef.current = null;
    recognition?.abort();
    setListening(false);
    if (collapseTimerRef.current !== null) window.clearTimeout(collapseTimerRef.current);
    setVoiceExpanded(true);
    setSpeaking(true);
    void speakText(text, langRef.current).then((result) => {
      // Newer speech took over: it owns the panel now.
      if (result === "stopped") return;
      setSpeaking(false);
      if (result === "done") setVoiceExpanded(false);
      else collapseTimerRef.current = window.setTimeout(() => setVoiceExpanded(false), 3000);
    });
  }, []);

  const autoLanguage = useCallback((l: Lang) => {
    if (l === langRef.current) return;
    langRef.current = l;
    if (recRef.current) recRef.current.lang = localeOf(l);
    setLangState(l);
    const label = LANGS.find((item) => item.code === l)?.label ?? "English";
    setLanguageNotice(fill(tr(l, "languageSwitched"), { language: label }));
    if (languageTimerRef.current !== null) window.clearTimeout(languageTimerRef.current);
    languageTimerRef.current = window.setTimeout(() => setLanguageNotice(""), 2600);
  }, []);

  const setLang = useCallback((l: Lang) => {
    requestRef.current += 1;
    setThinking(false);
    langRef.current = l;
    if (recRef.current) recRef.current.lang = localeOf(l);
    setLangState(l);
    setLanguageNotice("");
    setSpeaking(false);
    stopSpeaking();
  }, []);

  const toggleLargeText = useCallback(() => setLargeText((v) => !v), []);
  const toggleHighContrast = useCallback(() => setHighContrast((v) => !v), []);

  const setApiKey = useCallback((k: string) => {
    const v = k.trim();
    setApiKeyState(v);
    try {
      if (v) window.localStorage.setItem(KEY_STORAGE, v);
      else window.localStorage.removeItem(KEY_STORAGE);
    } catch {
      // ignore
    }
  }, []);

  const setContacts = useCallback((list: Contact[]) => {
    const next = normalizeContacts(list, null);
    setContactsState(next);
    writeJson(CONTACTS, next);
    // Keep the older single-contact key in step so nothing that reads it is lost.
    writeJson(FAMILY, next[0]);
  }, []);

  const setFamily = useCallback(
    (f: Family) => setContacts([f, ...contacts.slice(1)]),
    [contacts, setContacts],
  );

  const addSpot = useCallback((s: Omit<SpotAlert, "id">) => {
    setSpots((prev) => {
      const next = [...prev, { ...s, id: `spot-${Date.now()}` }];
      writeJson(SPOTS, next);
      return next;
    });
  }, []);

  const removeSpot = useCallback((id: string) => {
    setSpots((prev) => {
      const next = prev.filter((s) => s.id !== id);
      writeJson(SPOTS, next);
      return next;
    });
  }, []);

  const confirm = useCallback(
    (key: StrKey) => {
      const text = tr(langRef.current, key);
      setReply(text);
      setReplyLocal(false);
      say(text);
    },
    [say],
  );

  const executeAction = useCallback(
    (action: LocalVoiceAction, destination = "") => {
      switch (action) {
        case "SHOW_ROUTE":
          // The map screen finds the place, draws the road route and speaks distance and time.
          void navigate({ to: "/map", search: { to: destination.trim() || NEAREST } });
          break;
        case "OPEN_HOSPITALS":
          void navigate({ to: "/hospitals" });
          break;
        case "OPEN_REMINDERS":
          void navigate({ to: "/reminders" });
          break;
        case "OPEN_MEDICINE":
          void navigate({ to: "/scan" });
          break;
        case "OPEN_LIVE_CAMERA":
          void navigate({ to: "/scan", search: { live: Date.now() } });
          break;
        case "CAPTURE_MEDICINE":
          void navigate({ to: "/scan", search: { capture: Date.now() } });
          break;
        case "OPEN_MAP":
          void navigate({ to: "/map" });
          break;
        case "OPEN_PLACES":
          void navigate({ to: "/places" });
          break;
        case "OPEN_SETTINGS":
          void navigate({ to: "/caregiver" });
          break;
        case "OPEN_HOME":
          void navigate({ to: "/" });
          break;
        case "GO_BACK":
          router.history.back();
          break;
        case "CALL_108":
          setDialog("call108");
          break;
        case "SOS_FAMILY":
          setDialog("sos");
          break;
        case "TOGGLE_LARGE_TEXT":
          toggleLargeText();
          break;
        case "TOGGLE_HIGH_CONTRAST":
          toggleHighContrast();
          break;
      }
    },
    [navigate, router, toggleHighContrast, toggleLargeText],
  );

  const runLocalAction = useCallback(
    (action: LocalVoiceAction) => {
      executeAction(action);
      confirm(confirmationFor(action));
    },
    [confirm, executeAction],
  );

  const setTravelContext = useCallback((context: LastContext | null) => {
    contextRef.current = context;
    setLastContext(context);
  }, []);

  const localizeLastContext = useCallback((language: Lang) => {
    const previous = contextRef.current;
    if (!previous) return;
    const place = touristPlaceById(previous.placeId);
    if (!place) return;
    const next = guidanceForPlace(place, previous.fromCentre ? null : previous.from, language);
    setTravelContext(next);
  }, [setTravelContext]);

  useEffect(() => localizeLastContext(lang), [lang, localizeLastContext]);

  const detectGuidance = useCallback(
    (text: string, language: Lang): LastContext | null => {
      const found = guidanceForText(text, posRef.current, language);
      if (found) {
        setTravelContext(found);
        return found;
      }
      localizeLastContext(language);
      return null;
    },
    [localizeLastContext, setTravelContext],
  );

  const remember = useCallback((question: string, answer: string, language: Lang) => {
    historyRef.current = appendVoiceTurn(historyRef.current, { question, reply: answer, lang: language });
  }, []);

  const ask = useCallback(
    (raw: string) => {
      const text = raw.trim();
      if (!text) return;
      const detected = detectLocalLanguage(text);
      if (detected) autoLanguage(detected);
      const askedIn = langRef.current;
      const request = ++requestRef.current;
      setVoiceExpanded(true);
      setTranscript(text);
      setNotice("");
      const guidance = detectGuidance(text, askedIn);
      const command = matchCommand(text);
      // Correct the place before route search; the map speaks route, fare and safety together.
      const routeQuery =
        command === "ambulance" || command === "emergency"
          ? null
          : localRouteQuery(text, keyRef.current !== "");
      if (routeQuery !== null) {
        setThinking(false);
        executeAction("SHOW_ROUTE", routeQuery);
        const answer = `${tr(askedIn, "opRoute")}${guidance ? ` ${guidanceSpeech(guidance, askedIn)}` : ""}`;
        setReply(answer);
        setReplyLocal(keyRef.current === "");
        remember(text, answer, askedIn);
        if (guidance) setVoiceExpanded(true);
        else say(answer);
        return;
      }
      const localAction = command ? actionForCommand(command) : null;

      // Basic commands act immediately; Gemini still receives the same transcript.
      if (localAction) runLocalAction(localAction);
      else {
        setReply("");
        setReplyLocal(false);
      }
      setThinking(true);
      void routeBuddy(text, askedIn, keyRef.current, posRef.current, {
        voiceHistory: historyRef.current,
        lastContext: contextRef.current,
      })
        .then((answer) => {
          if (request !== requestRef.current) return;
          const answerLang = answer.language ?? askedIn;
          autoLanguage(answerLang);
          if (answerLang !== askedIn) localizeLastContext(answerLang);
          if (answer.action !== "NONE" && answer.action !== localAction)
            executeAction(answer.action, answer.destination ?? "");
          // Keep the instant confirmation if the network failed after a local action.
          if (answer.source === "local" && localAction) return;
          let spokenGuidance = guidance;
          if (guidance && answerLang !== askedIn) {
            const place = touristPlaceById(guidance.placeId);
            if (place) {
              spokenGuidance = guidanceForPlace(place, guidance.fromCentre ? null : guidance.from, answerLang);
              contextRef.current = spokenGuidance;
              setLastContext(spokenGuidance);
            }
          }
          const answerText = `${answer.reply}${spokenGuidance ? ` ${guidanceSpeech(spokenGuidance, answerLang)}` : ""}`;
          setReply(answerText);
          setReplyLocal(answer.source === "local");
          remember(text, answerText, answerLang);
          say(answerText);
        })
        .catch((err: unknown) => {
          if (request !== requestRef.current) return;
          // Show the real failure; never speak a canned answer in place of Gemini's.
          setNotice(
            `${tr(langRef.current, "aiError")}: ${err instanceof Error ? err.message : String(err)}`,
          );
        })
        .finally(() => {
          if (request === requestRef.current) setThinking(false);
        });
    },
    [autoLanguage, detectGuidance, executeAction, localizeLastContext, remember, runLocalAction, say],
  );
  const askRef = useRef(ask);
  useLayoutEffect(() => {
    askRef.current = ask;
  });

  const stopListening = useCallback(() => {
    recRef.current?.stop();
  }, []);

  // Called straight from the tap, so the browser starts the microphone at once.
  const startListening = useCallback(() => {
    stopSpeaking();
    setSpeaking(false);
    setVoiceExpanded(true);
    if (collapseTimerRef.current !== null) window.clearTimeout(collapseTimerRef.current);
    const previous = recRef.current;
    recRef.current = null;
    previous?.abort();
    const rec = createRecognition();
    if (!rec) {
      setNotice(tr(langRef.current, "noSpeech"));
      return;
    }
    recRef.current = rec;
    // Read the language at tap time from the ref: en-IN, ta-IN, hi-IN or kn-IN.
    rec.lang = localeOf(langRef.current);
    rec.interimResults = true;
    rec.continuous = false;
    let heard = "";
    let stopped = false;
    rec.addEventListener("result", (e) => {
      heard = transcriptOf(e).text;
      setTranscript(heard);
      const detected = detectLocalLanguage(heard);
      if (detected) autoLanguage(detected);
    });
    rec.addEventListener("error", (e) => {
      stopped = true;
      if (e.error === "aborted") return;
      setNotice(tr(langRef.current, e.error === "no-speech" ? "notHeard" : "micBlocked"));
    });
    rec.addEventListener("end", () => {
      setListening(false);
      if (recRef.current !== rec) return;
      recRef.current = null;
      const text = heard.trim();
      if (text) askRef.current(text);
      else if (!stopped) setNotice(tr(langRef.current, "notHeard"));
    });
    setTranscript("");
    setReply("");
    setNotice("");
    try {
      rec.start();
      setListening(true);
    } catch {
      setNotice(tr(langRef.current, "micBlocked"));
    }
  }, [autoLanguage]);

  const clearVoice = useCallback(() => {
    requestRef.current += 1;
    recRef.current?.abort();
    stopSpeaking();
    setSpeaking(false);
    setListening(false);
    setVoiceExpanded(false);
    setThinking(false);
    setTranscript("");
    setReply("");
    setNotice("");
  }, []);

  const expandVoice = useCallback(() => setVoiceExpanded(true), []);

  const value = useMemo<Ctx>(
    () => ({
      lang,
      setLang,
      largeText,
      toggleLargeText,
      highContrast,
      toggleHighContrast,
      t,
      apiKey,
      setApiKey,
      effectiveKey,
      family,
      setFamily,
      contacts,
      setContacts,
      spots,
      addSpot,
      removeSpot,
      position,
      setPosition,
      listening,
      speaking,
      thinking,
      voiceExpanded,
      expandVoice,
      languageNotice,
      lastContext,
      setTravelContext,
      transcript,
      reply,
      replyLocal,
      notice,
      startListening,
      stopListening,
      ask,
      say,
      clearVoice,
      dialog,
      setDialog,
    }),
    [
      lang,
      setLang,
      largeText,
      toggleLargeText,
      highContrast,
      toggleHighContrast,
      t,
      apiKey,
      setApiKey,
      effectiveKey,
      family,
      setFamily,
      contacts,
      setContacts,
      spots,
      addSpot,
      removeSpot,
      position,
      listening,
      speaking,
      thinking,
      voiceExpanded,
      expandVoice,
      languageNotice,
      lastContext,
      setTravelContext,
      transcript,
      reply,
      replyLocal,
      notice,
      startListening,
      stopListening,
      ask,
      say,
      clearVoice,
      dialog,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
