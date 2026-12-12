import { afterEach, describe, expect, it, vi } from "vitest";

import { appendVoiceTurn, type VoiceTurn } from "@/elder/conversation";
import { COIMBATORE } from "@/elder/geo";
import { parseVoiceAnswer, routeBuddy } from "@/elder/gemini";
import { fareRangeText, findTouristPlace, guidanceForPlace, localFollowUp } from "@/elder/guidance";
import { prop } from "@/elder/json";
import { detectLocalLanguage } from "@/elder/language";
import { estimateRideFares, olaBookingUrl, uberBookingUrl } from "@/elder/rides";
import { localRouteQuery, matchDestination } from "@/elder/routes";
import { speak, stopSpeaking } from "@/elder/speech";

const isha = findTouristPlace("Isha Yoga Center");
if (!isha) throw new Error("Isha Yoga Center is missing");

afterEach(() => vi.unstubAllGlobals());

describe("automatic language detection", () => {
  it.each([
    ["இஷாவுக்கு போகணும்", "ta"],
    ["मुझे अस्पताल जाना है", "hi"],
    ["ನಾನು ಊಟಿಗೆ ಹೋಗಬೇಕು", "kn"],
    ["epdi poganum", "ta"],
    ["kaise jana hai", "hi"],
    ["hege hogodu", "kn"],
    ["How much is Ola?", "en"],
  ] as const)("detects %s", (text, lang) => {
    expect(detectLocalLanguage(text)).toBe(lang);
  });
});

describe("elder phonetic correction", () => {
  it.each(["Yasha", "Eesha", "Aisha", "Issa", "adiyogi"])("corrects %s to Isha", (said) => {
    expect(findTouristPlace(said)?.name).toBe("Isha Yoga Center");
  });

  it("corrects requested parks, temples and landmarks before routing", () => {
    expect(findTouristPlace("marudamala")?.name).toBe("Marudhamalai Temple");
    expect(matchDestination("vo see route")?.markerId).toBe("guide_voc");
    expect(matchDestination("sirvani")?.markerId).toBe("guide_siruvani");
    expect(matchDestination("brooks")?.markerId).toBe("guide_brookefields");
    expect(matchDestination("g d")?.markerId).toBe("guide_gedee");
    expect(matchDestination("conoor")?.markerId).toBe("guide_coonoor");
    expect(localRouteQuery("Yasha poganum", false)).toBe("Isha Yoga Center");
  });
});

describe("Ola and Uber estimates", () => {
  it("uses all six exact base and per-kilometre formulas at 10 km", () => {
    expect(estimateRideFares(10)).toEqual([
      { provider: "Ola", model: "Auto", amount: 180 },
      { provider: "Ola", model: "Mini", amount: 230 },
      { provider: "Ola", model: "Prime Sedan", amount: 290 },
      { provider: "Uber", model: "Auto", amount: 170 },
      { provider: "Uber", model: "Uber Go", amount: 235 },
      { provider: "Uber", model: "Premier", amount: 305 },
    ]);
  });

  it("builds the requested one-tap Ola and Uber booking links", () => {
    expect(olaBookingUrl(isha)).toBe(
      "https://book.olacabs.com/?drop_lat=10.9725&drop_lng=76.7405&drop_name=Isha%20Yoga%20Center",
    );
    expect(uberBookingUrl(isha)).toBe(
      "https://m.uber.com/ul/?action=setPickup&pickup=my_location&dropoff[latitude]=10.9725&dropoff[longitude]=76.7405&dropoff[nickname]=Isha%20Yoga%20Center",
    );
  });
});

describe("tourist follow-up memory", () => {
  const context = guidanceForPlace(isha, COIMBATORE, "en");
  const memory = { voiceHistory: [], lastContext: context };

  it("answers a fare follow-up from the previous place without AI", () => {
    const answer = localFollowUp("How much is Ola?", memory, "en");
    expect(answer).toContain("Isha Yoga Center");
    expect(answer).toContain(`₹${Math.min(...context.fares.map((fare) => fare.amount))}`);
    expect(answer).toBe(fareRangeText(context, "en"));
  });

  it("answers a safety follow-up in the newly detected language", () => {
    const marudhamalai = findTouristPlace("marudamala");
    if (!marudhamalai) throw new Error("Marudhamalai is missing");
    const tamil = guidanceForPlace(marudhamalai, null, "ta");
    const answer = localFollowUp("படிகள் இருக்கிறதா?", { voiceHistory: [], lastContext: tamil }, "ta");
    expect(answer).toContain("கோவில் பேருந்தைப்");
    expect(answer).toContain("அருகிலுள்ள மருத்துவமனை");
  });

  it("keeps exactly the latest eight turns", () => {
    let history: VoiceTurn[] = [];
    for (let i = 1; i <= 10; i += 1) {
      history = appendVoiceTurn(history, { question: `Q${i}`, reply: `A${i}`, lang: "en" });
    }
    expect(history).toHaveLength(8);
    expect(history[0]?.question).toBe("Q3");
    expect(history[7]?.question).toBe("Q10");
  });

  it("sends history and last place context to Gemini and reads detected language", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: '{"action":"NONE","language":"ta","reply":"கட்டணம் ₹200 முதல் ₹300 வரை."}' }] } }],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);
    const answer = await routeBuddy("கட்டணம் என்ன?", "en", "test-key", null, {
      voiceHistory: [{ question: "Yasha poganum", reply: "Isha Yoga Center", lang: "ta" }],
      lastContext: context,
    });
    expect(answer.language).toBe("ta");
    expect(answer.reply).toContain("₹200");
    const body = prop(fetchMock.mock.calls[0]?.[1], "body");
    if (typeof body !== "string") throw new Error("Missing Gemini body");
    expect(body).toContain("voiceHistory");
    expect(body).toContain("Isha Yoga Center");
  });

  it("parses Gemini's detected language with the action and reply", () => {
    expect(parseVoiceAnswer('{"action":"NONE","language":"kn","reply":"ಬೆಲೆ ₹200"}')).toEqual({
      action: "NONE",
      language: "kn",
      reply: "ಬೆಲೆ ₹200",
    });
  });
});

describe("speech output", () => {
  it("cancels old speech and uses exactly 1x normal speed", () => {
    const cancel = vi.fn();
    const synthSpeak = vi.fn();
    vi.stubGlobal("speechSynthesis", {
      cancel,
      speak: synthSpeak,
      getVoices: () => [],
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    vi.stubGlobal("SpeechSynthesisUtterance", class {
      text: string;
      rate = 0;
      lang = "";
      constructor(text: string) { this.text = text; }
      addEventListener() {}
    });

    expect(speak("Vanakkam", "ta-IN")).toBe(true);
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(prop(synthSpeak.mock.calls[0]?.[0], "rate")).toBe(1);
    expect(prop(synthSpeak.mock.calls[0]?.[0], "lang")).toBe("ta-IN");
    stopSpeaking();
    expect(cancel).toHaveBeenCalledTimes(2);
  });
});
