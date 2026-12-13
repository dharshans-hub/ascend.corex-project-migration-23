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

import { planLocal } from "@/elder/assistant";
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
  honorificFor,
  listenForVoiceChanges,
  speakAlertText,
  speakText,
  startVoiceGenderMonitor,
  stopSpeaking,
  transcriptOf,
  type Recognition,
  type VoiceGender,
} from "@/elder/speech";

import { AppContext, type Ctx, type DialogKind, type Family } from "./app-context";

export { useApp } from "./app-context";
export type { DialogKind, Family } from "./app-context";

const PREFS = "elderbuddy_prefs";
const FAMILY = "elderbuddy_family";
const SPOTS = "elderbuddy_spots";
const CONTACTS = "elderbuddy_contacts";
const DEMO_PROFILE_KEY = "elderbuddy_profile";
const MIC_SILENCE_STOP_MS = 1500;

const DEMO_CONTACTS: Contact[] = [
  { name: "Arjun (Son - Coimbatore)", phone: "+91 98422 11088" },
  { name: "Dr. Meenakshi (KMCH)", phone: "+91 98422 44210" },
  { name: "Priya (Daughter)", phone: "+91 97894 55320" },
];

const DEMO_PROFILE = {
  name: "Ramasamy S.",
  age: 72,
  bloodGroup: "O+",
  address: "RS Puram, Coimbatore, Tamil Nadu",
  conditions: "BP & Diabetes (Daily Meds)",
  emergencyContact: "Arjun (Son) - +91 98422 11088",
};

function withHonorific(text: string, gender: VoiceGender, lang: Lang): string {
  const clean = text.trim();
  if (!clean) return clean;
  if (/\b(sir|madam)\b|சார்|மேடம்|सर|मैडम|ಸರ್|ಮೇಡಂ/i.test(clean)) return clean;
  const title = honorificFor(gender, lang);
  return title ? `${title}, ${clean}` : clean;
}

function inferGenderHint(text: string): VoiceGender | null {
  if (/\b(madam|ma'am|female|woman|lady)\b|மேடம்|பெண்|मैडम|ಮೇಡಂ/i.test(text)) return "female";
  if (/\b(sir|male|man|gentleman)\b|சார்|ஆண்|सर|ಸರ್/i.test(text)) return "male";
  return null;
}

function buildNoReplyAlert(
  lang: Lang,
  gender: VoiceGender,
  contactName: string,
  contactPhone: string,
): string {
  const title = honorificFor(gender, lang);
  const target = contactName || "Family";
  const phonePart = contactPhone ? ` (${contactPhone})` : "";
  switch (lang) {
    case "ta":
      return `${title}, உங்களிடம் இருந்து பதில் இல்லை. ${DEMO_PROFILE.name} அவர்களின் நேரடி இருப்பிடம் மற்றும் மருத்துவ விவரங்களை அவசர தொடர்பு ${target}${phonePart} அவர்களுக்கு தானாக பகிர்கிறேன்.`;
    case "hi":
      return `${title}, आपकी ओर से कोई जवाब नहीं मिला। ${DEMO_PROFILE.name} की लाइव लोकेशन और मेडिकल जानकारी इमरजेंसी कॉन्टैक्ट ${target}${phonePart} को अपने आप भेजी जा रही है।`;
    case "kn":
      return `${title}, ನಿಮ್ಮಿಂದ ಯಾವುದೇ ಉತ್ತರ ಸಿಗಲಿಲ್ಲ. ${DEMO_PROFILE.name} ಅವರ ಲೈವ್ ಲೊಕೇಶನ್ ಮತ್ತು ವೈದ್ಯಕೀಯ ವಿವರಗಳನ್ನು ತುರ್ತು ಸಂಪರ್ಕ ${target}${phonePart} ಅವರಿಗೆ ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ.`;
    default:
      return `${title}, no reply detected. Automatically sharing ${DEMO_PROFILE.name}'s live location and medical profile (${DEMO_PROFILE.bloodGroup}, ${DEMO_PROFILE.address}) with emergency contact ${target}${phonePart}.`;
  }
}

function openUberBooking(destination: string) {
  const params = new URLSearchParams({
    action: "setPickup",
    pickup: "my_location",
  });
  const place = destination.trim();
  if (place) {
    params.set("dropoff[nickname]", place);
    params.set("dropoff[formatted_address]", place);
  }
  const url = `https://m.uber.com/ul/?${params.toString()}`;
  window.setTimeout(() => {
    window.location.href = url;
  }, 1200);
}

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
    case "BOOK_UBER":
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
  const [contacts, setContactsState] = useState<Contact[]>(() =>
    normalizeContacts(DEMO_CONTACTS, null),
  );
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
  const genderMonitorRef = useRef<{ stop: () => VoiceGender | null } | null>(null);
  const voiceGenderRef = useRef<VoiceGender>("male");
  const manualStopRef = useRef(false);
  const silenceTimerRef = useRef<number | null>(null);
  const requestRef = useRef(0);
  const historyRef = useRef<VoiceTurn[]>([]);
  const contextRef = useRef<LastContext | null>(null);
  const collapseTimerRef = useRef<number | null>(null);
  const languageTimerRef = useRef<number | null>(null);

  const clearSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current !== null) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  const stopGenderMonitor = useCallback(() => {
    const monitor = genderMonitorRef.current;
    genderMonitorRef.current = null;
    if (!monitor) return;
    const detected = monitor.stop();
    if (detected) voiceGenderRef.current = detected;
  }, []);

  // Load everything saved on this device once the browser is ready; seed demo user details if empty.
  useEffect(() => {
    const prefs = readJson(PREFS);
    const savedLang = prop(prefs, "lang");
    if (savedLang === "en" || savedLang === "ta" || savedLang === "hi" || savedLang === "kn")
      setLangState(savedLang);
    setLargeText(prop(prefs, "largeText") === true);
    setHighContrast(prop(prefs, "highContrast") === true);
    setApiKeyState(window.localStorage.getItem(KEY_STORAGE) ?? "");

    const savedContacts = normalizeContacts(readJson(CONTACTS), readJson(FAMILY));
    const hasRealContact = savedContacts.some((c) => c.phone.trim() !== "");
    const readyContacts = hasRealContact ? savedContacts : normalizeContacts(DEMO_CONTACTS, null);
    setContactsState(readyContacts);
    if (!hasRealContact) {
      writeJson(CONTACTS, readyContacts);
      writeJson(FAMILY, readyContacts[0]);
    }
    if (!readJson(DEMO_PROFILE_KEY)) {
      writeJson(DEMO_PROFILE_KEY, DEMO_PROFILE);
    }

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
  const contactsRef = useRef(contacts);
  useLayoutEffect(() => {
    contactsRef.current = contacts;
  });

  const t = useCallback((k: StrKey) => tr(lang, k), [lang]);

  // Normal pickup / assistant voice (warm, brighter pitch)
  const say = useCallback(
    (text: string) => {
      clearSilenceTimer();
      stopGenderMonitor();
      const recognition = recRef.current;
      recRef.current = null;
      recognition?.abort();
      setListening(false);
      if (collapseTimerRef.current !== null) window.clearTimeout(collapseTimerRef.current);
      setVoiceExpanded(true);
      setSpeaking(true);
      void speakText(text, langRef.current, { mode: "normal", pitch: 1.08 }).then((result) => {
        if (result === "stopped") return;
        setSpeaking(false);
        if (result === "done") setVoiceExpanded(false);
        else collapseTimerRef.current = window.setTimeout(() => setVoiceExpanded(false), 3000);
      });
    },
    [clearSilenceTimer, stopGenderMonitor],
  );

  // Distinct auto-share alert voice when the user does not reply
  const sayAlert = useCallback(
    (text: string) => {
      clearSilenceTimer();
      stopGenderMonitor();
      const recognition = recRef.current;
      recRef.current = null;
      recognition?.abort();
      setListening(false);
      if (collapseTimerRef.current !== null) window.clearTimeout(collapseTimerRef.current);
      setVoiceExpanded(true);
      setSpeaking(true);
      void speakAlertText(text, langRef.current).then((result) => {
        if (result === "stopped") return;
        setSpeaking(false);
        if (result === "done") setVoiceExpanded(false);
        else collapseTimerRef.current = window.setTimeout(() => setVoiceExpanded(false), 3500);
      });
    },
    [clearSilenceTimer, stopGenderMonitor],
  );

  const triggerNoReplyAutoShare = useCallback(() => {
    const primary = contactsRef.current[0] ?? DEMO_CONTACTS[0];
    const alertMsg = buildNoReplyAlert(
      langRef.current,
      voiceGenderRef.current,
      primary.name,
      primary.phone,
    );
    setReply(alertMsg);
    setReplyLocal(true);
    setNotice(
      `Auto-sharing live location for ${DEMO_PROFILE.name} (${DEMO_PROFILE.age} yrs, ${DEMO_PROFILE.bloodGroup}) to ${primary.name}`,
    );
    setDialog("sos");
    sayAlert(alertMsg);
  }, [sayAlert]);

  const autoLanguage = useCallback((l: Lang) => {
    if (l === langRef.current) return;
    langRef.current = l;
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
      const text = withHonorific(tr(langRef.current, key), voiceGenderRef.current, langRef.current);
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
          void navigate({ to: "/map", search: { to: destination.trim() || NEAREST } });
          break;
        case "BOOK_UBER":
          openUberBooking(destination);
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

  const localizeLastContext = useCallback(
    (language: Lang) => {
      const previous = contextRef.current;
      if (!previous) return;
      const place = touristPlaceById(previous.placeId);
      if (!place) return;
      const next = guidanceForPlace(place, previous.fromCentre ? null : previous.from, language);
      setTravelContext(next);
    },
    [setTravelContext],
  );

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
      const genderHint = inferGenderHint(text);
      if (genderHint) voiceGenderRef.current = genderHint;

      const detected = detectLocalLanguage(text);
      if (detected) autoLanguage(detected);
      const askedIn = langRef.current;
      const request = ++requestRef.current;
      setVoiceExpanded(true);
      setTranscript(text);
      setNotice("");

      const guidance = detectGuidance(text, askedIn);
      const command = matchCommand(text);
      const hasKey = keyRef.current !== "";
      const isUberRequest = /\buber\b|ஊபர்|उबर|ಉಬರ್/i.test(text);

      const routeQuery =
        isUberRequest || command === "ambulance" || command === "emergency"
          ? null
          : localRouteQuery(text, hasKey);

      if (routeQuery !== null) {
        executeAction("SHOW_ROUTE", routeQuery);
        if (!hasKey) {
          setThinking(false);
          const rawAnswer = `${tr(askedIn, "opRoute")}${guidance ? ` ${guidanceSpeech(guidance, askedIn)}` : ""}`;
          const answer = withHonorific(rawAnswer, voiceGenderRef.current, askedIn);
          setReply(answer);
          setReplyLocal(true);
          remember(text, answer, askedIn);
          say(answer);
          return;
        }
      }

      const localAction = routeQuery === null && command ? actionForCommand(command) : null;

      if (localAction) {
        setThinking(false);
        runLocalAction(localAction);
        const addressed = withHonorific(
          tr(langRef.current, confirmationFor(localAction)),
          voiceGenderRef.current,
          langRef.current,
        );
        remember(text, addressed, langRef.current);
        return;
      }

      setReply("");
      setReplyLocal(false);
      setThinking(true);

      const memory = {
        voiceHistory: historyRef.current,
        lastContext: contextRef.current,
      };
      const localPlan = planLocal(text, askedIn, posRef.current, memory);
      if (localPlan.context && !guidance) setTravelContext(localPlan.context);

      void routeBuddy(text, askedIn, keyRef.current, posRef.current, memory, localPlan)
        .then((answer) => {
          if (request !== requestRef.current) return;
          const answerLang = answer.language ?? askedIn;
          autoLanguage(answerLang);
          if (answerLang !== askedIn) localizeLastContext(answerLang);

          if (answer.action === "SHOW_ROUTE") {
            const dest = (answer.destination ?? "").trim();
            if (routeQuery === null || (dest && dest.toLowerCase() !== routeQuery.toLowerCase())) {
              executeAction("SHOW_ROUTE", dest || routeQuery || "");
            }
          } else if (answer.action !== "NONE") {
            executeAction(answer.action, answer.destination ?? "");
          }

          let spokenGuidance = guidance;
          if (guidance && answerLang !== askedIn) {
            const place = touristPlaceById(guidance.placeId);
            if (place) {
              spokenGuidance = guidanceForPlace(
                place,
                guidance.fromCentre ? null : guidance.from,
                answerLang,
              );
              contextRef.current = spokenGuidance;
              setLastContext(spokenGuidance);
            }
          }

          const riskAddon =
            answer.riskWarning &&
            answer.reply.length < 140 &&
            !answer.reply.toLowerCase().includes(answer.riskWarning.slice(0, 18).toLowerCase())
              ? ` ${answer.riskWarning}`
              : "";
          const guidanceAddon =
            spokenGuidance && answer.action !== "SHOW_ROUTE" && answer.action !== "BOOK_UBER"
              ? ` ${guidanceSpeech(spokenGuidance, answerLang)}`
              : "";

          const rawText = `${answer.reply}${riskAddon}${guidanceAddon}`.trim();
          const answerText = withHonorific(rawText, voiceGenderRef.current, answerLang);
          setReply(answerText);
          setReplyLocal(answer.source === "local");
          remember(text, answerText, answerLang);
          say(answerText);
        })
        .catch((err: unknown) => {
          if (request !== requestRef.current) return;
          setNotice(
            `${tr(langRef.current, "aiError")}: ${err instanceof Error ? err.message : String(err)}`,
          );
        })
        .finally(() => {
          if (request === requestRef.current) setThinking(false);
        });
    },
    [
      autoLanguage,
      detectGuidance,
      executeAction,
      localizeLastContext,
      remember,
      runLocalAction,
      say,
      setTravelContext,
    ],
  );
  const askRef = useRef(ask);
  useLayoutEffect(() => {
    askRef.current = ask;
  });

  const stopListening = useCallback(() => {
    manualStopRef.current = true;
    clearSilenceTimer();
    stopGenderMonitor();
    recRef.current?.stop();
  }, [clearSilenceTimer, stopGenderMonitor]);

  // Called straight from the tap, so the browser starts the microphone at once.
  const startListening = useCallback(() => {
    manualStopRef.current = false;
    clearSilenceTimer();
    stopGenderMonitor();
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
    rec.lang = localeOf(langRef.current);
    rec.interimResults = true;
    rec.continuous = false;
    let heard = "";
    let hardError = false;

    rec.addEventListener("result", (e) => {
      heard = transcriptOf(e).text;
      setTranscript(heard);
      clearSilenceTimer();
      if (heard.trim()) {
        silenceTimerRef.current = window.setTimeout(() => {
          if (recRef.current === rec) rec.stop();
        }, MIC_SILENCE_STOP_MS);
      }
    });

    rec.addEventListener("error", (e) => {
      clearSilenceTimer();
      stopGenderMonitor();
      if (e.error === "aborted") {
        hardError = true;
        return;
      }
      if (e.error === "no-speech") {
        // Handled once on "end" so the no-reply auto-share alert speaks cleanly.
        return;
      }
      hardError = true;
      setNotice(tr(langRef.current, "micBlocked"));
    });

    rec.addEventListener("end", () => {
      clearSilenceTimer();
      stopGenderMonitor();
      setListening(false);
      if (recRef.current !== rec) return;
      recRef.current = null;
      const text = heard.trim();
      if (text) {
        askRef.current(text);
      } else if (!hardError && !manualStopRef.current) {
        triggerNoReplyAutoShare();
      }
    });

    setTranscript("");
    setReply("");
    setNotice("");
    try {
      rec.start();
      setListening(true);
      try {
        genderMonitorRef.current = startVoiceGenderMonitor();
      } catch {
        // Safely continue speech recognition even if pitch monitoring is unavailable.
      }
    } catch {
      setNotice(tr(langRef.current, "micBlocked"));
    }
  }, [clearSilenceTimer, stopGenderMonitor, triggerNoReplyAutoShare]);

  const clearVoice = useCallback(() => {
    manualStopRef.current = true;
    clearSilenceTimer();
    stopGenderMonitor();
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
  }, [clearSilenceTimer, stopGenderMonitor]);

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
