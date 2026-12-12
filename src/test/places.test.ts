import { describe, expect, it } from "vitest";

import { actionForCommand, matchCommand } from "@/elder/commands";
import { localAnswer, systemInstruction } from "@/elder/gemini";
import { placeDetails } from "@/elder/place-details";
import { VISIT_PLACES, findVisitPlace, placeSummary } from "@/elder/places";
import { localRouteQuery, matchDestination } from "@/elder/routes";

describe("places to visit", () => {
  it("holds all ten places from the owner's list with a map position", () => {
    expect(VISIT_PLACES).toHaveLength(10);
    for (const p of VISIT_PLACES) {
      expect(Number.isFinite(p.lat) && Number.isFinite(p.lng), p.name).toBe(true);
      expect(p.risks.length, p.name).toBeGreaterThan(0);
    }
  });

  it("opens the places screen by voice in all four languages", () => {
    for (const phrase of [
      "places to visit",
      "tourist places",
      "சுற்றுலா இடங்கள்",
      "घूमने की जगहें",
      "ನೋಡಬೇಕಾದ ಸ್ಥಳಗಳು",
    ]) {
      expect(matchCommand(phrase), phrase).toBe("places");
    }
    expect(actionForCommand("places")).toBe("OPEN_PLACES");
  });

  it("finds a named place in mixed speech and routes to it", () => {
    expect(findVisitPlace("Perur temple timings enna")?.id).toBe("cbe_04");
    expect(findVisitPlace("ஆழியார் அணை எப்போது திறக்கும்")?.id).toBe("cbe_07");
    expect(matchDestination("Perur temple route kaatu")?.markerId).toBe("cbe_04");
    expect(localRouteQuery("Aliyar dam vazhi sollu", false)).toBe("Aliyar Dam");
    expect(findVisitPlace("I have a headache")).toBeNull();
  });

  it("answers a place question without AI using the list's own timings and risks", () => {
    const answer = localAnswer("When is Aliyar Dam open?", "en", null);
    expect(answer).toContain("9:00 AM - 6:00 PM (Last entry 5:30 PM)");
    expect(answer).toContain("Weekdays 9:00 AM - 11:30 AM");
    expect(answer).toContain("Deep water near edges");
    expect(answer).toContain("High risk");
  });

  it("gives the AI every place's facts", () => {
    const text = systemInstruction("ta");
    for (const p of VISIT_PLACES) expect(text, p.name).toContain(p.timings);
  });
});

const TRANSLATED = ["ta", "hi", "kn"] as const;

describe("place details in every language", () => {
  it("has Tamil, Hindi and Kannada wording for all ten places", () => {
    for (const lang of TRANSLATED) {
      for (const p of VISIT_PLACES) {
        const d = placeDetails(p, lang);
        expect(d.timings, `${lang} ${p.name}`).not.toBe(p.timings);
        expect(d.quiet, `${lang} ${p.name}`).not.toBe(p.quiet);
        expect(d.travel, `${lang} ${p.name}`).not.toBe(p.travel);
        expect(d.risks.length, `${lang} ${p.name}`).toBe(p.risks.length);
        expect(d.food.length, `${lang} ${p.name}`).toBe(p.food.length);
      }
    }
  });

  it("keeps every eatery's own name while translating its wording", () => {
    for (const p of VISIT_PLACES) {
      const d = placeDetails(p, "ta");
      expect(d.food.map((f) => f.name), p.name).toEqual(p.food.map((f) => f.name));
      for (const f of d.food) {
        expect(f.specialty, `${p.name} ${f.name}`).not.toBe("");
        expect(f.type, `${p.name} ${f.name}`).not.toBe("");
      }
    }
  });

  it("answers in the chosen language instead of the English wording", () => {
    const aliyar = VISIT_PLACES.find((p) => p.id === "cbe_07");
    if (!aliyar) throw new Error("Aliyar Dam is missing from the places list");
    const english = "9:00 AM - 6:00 PM (Last entry 5:30 PM)";
    expect(placeSummary(aliyar, "en")).toContain(english);
    expect(placeSummary(aliyar, "ta")).toContain("காலை 9:00 - மாலை 6:00");
    expect(placeSummary(aliyar, "ta")).not.toContain(english);
    expect(placeSummary(aliyar, "hi")).toContain("सुबह 9:00 - शाम 6:00");
    expect(placeSummary(aliyar, "hi")).not.toContain(english);
    expect(placeSummary(aliyar, "kn")).toContain("ಬೆಳಿಗ್ಗೆ 9:00 - ಸಂಜೆ 6:00");
    expect(placeSummary(aliyar, "kn")).not.toContain(english);
  });

  it("speaks the Tamil answer for a question spoken in Tamil", () => {
    const answer = localAnswer("ஆழியார் அணை எப்போது திறக்கும்", "ta", null);
    expect(answer).toContain("காலை 9:00 - மாலை 6:00");
    expect(answer).toContain("ஓரங்களில் ஆழமான நீர்");
  });
});
