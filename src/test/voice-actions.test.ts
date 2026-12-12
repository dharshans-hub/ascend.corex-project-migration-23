import { afterEach, describe, expect, it, vi } from "vitest";

import { actionForCommand } from "@/elder/commands";
import { parseVoiceAnswer, routeBuddy } from "@/elder/gemini";
import { localeOf } from "@/elder/i18n";
import { list, prop } from "@/elder/json";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("voice action routing", () => {
  it("maps local accessibility and emergency commands to real actions", () => {
    expect(actionForCommand("largeText")).toBe("TOGGLE_LARGE_TEXT");
    expect(actionForCommand("highContrast")).toBe("TOGGLE_HIGH_CONTRAST");
    expect(actionForCommand("ambulance")).toBe("CALL_108");
    expect(actionForCommand("emergency")).toBe("SOS_FAMILY");
    expect(actionForCommand("scan")).toBe("OPEN_LIVE_CAMERA");
    expect(actionForCommand("capture")).toBe("CAPTURE_MEDICINE");
  });

  it("uses Gemini JSON routing in Hindi", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({ action: "OPEN_HOSPITALS", reply: "अस्पताल खोल रहा हूँ।" }),
                },
              ],
            },
          },
        ],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const answer = await routeBuddy("अस्पताल खोलो", "hi", "test-key", null);

    expect(answer).toEqual({
      action: "OPEN_HOSPITALS",
      reply: "अस्पताल खोल रहा हूँ।",
      source: "ai",
    });
    const call: unknown[] = fetchMock.mock.calls[0] ?? [];
    expect(call[0]).toContain("gemini-3.5-flash-lite:generateContent?key=test-key");
    const sent = prop(call[1], "body");
    if (typeof sent !== "string") throw new Error("Gemini request had no JSON body");
    const body: unknown = JSON.parse(sent);
    expect(prop(prop(body, "generationConfig"), "responseMimeType")).toBe("application/json");
    const instruction = prop(list(prop(prop(body, "system_instruction"), "parts"))[0], "text");
    expect(instruction).toContain("Hindi");
    expect(instruction).toContain("OPEN_HOSPITALS");
    expect(instruction).toContain("OPEN_LIVE_CAMERA");
    expect(instruction).toContain("CAPTURE_MEDICINE");
  });

  it.each(["OPEN_LIVE_CAMERA", "CAPTURE_MEDICINE"] as const)(
    "accepts Gemini's %s camera action",
    (action) => {
      expect(
        parseVoiceAnswer(JSON.stringify({ action, reply: "Camera command received" })),
      ).toEqual({ action, reply: "Camera command received" });
    },
  );

  it("reads a Tamil answer wrapped in a code fence and extra text", () => {
    const raw = 'Here you go:\n```json\n{"action":"NONE","reply":"தலைவலிக்கு ஓய்வெடுங்கள்."}\n```';
    expect(parseVoiceAnswer(raw)).toEqual({ action: "NONE", reply: "தலைவலிக்கு ஓய்வெடுங்கள்." });
  });

  it("keeps the real reply when the JSON is cut short", () => {
    expect(parseVoiceAnswer('{"action":"OPEN_MAP","reply":"ವರೈಪಡಂ ತೆರೆಯುತ್ತಿದ್ದೇನೆ')).toEqual({
      action: "OPEN_MAP",
      reply: "ವರೈಪಡಂ ತೆರೆಯುತ್ತಿದ್ದೇನೆ",
    });
  });

  it("speaks Gemini's plain text when it is not JSON at all", () => {
    expect(parseVoiceAnswer("கவலைப்பட வேண்டாம், தண்ணீர் குடியுங்கள்.")).toEqual({
      action: "NONE",
      reply: "கவலைப்பட வேண்டாம், தண்ணீர் குடியுங்கள்.",
    });
  });

  it("treats an unsupported action as NONE and keeps the reply", () => {
    expect(
      parseVoiceAnswer(JSON.stringify({ action: "DELETE_EVERYTHING", reply: "Done" })),
    ).toEqual({ action: "NONE", reply: "Done" });
  });

  it("reports the exact API error instead of a built-in answer", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 429,
        json: async () => ({ error: { message: "Quota exceeded" } }),
      }),
    );
    await expect(routeBuddy("எனக்கு தலைவலி", "ta", "test-key", null)).rejects.toThrow(
      "Gemini 429: Quota exceeded",
    );
  });

  it("retries the earlier model when the chosen model is not found", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 404,
        json: async () => ({ error: { message: "model not found" } }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: '{"action":"NONE","reply":"வணக்கம்"}' }] } }],
        }),
      });
    vi.stubGlobal("fetch", fetchMock);
    const answer = await routeBuddy("வணக்கம்", "ta", "test-key", null);
    expect(answer.reply).toBe("வணக்கம்");
    expect(String(fetchMock.mock.calls[1]?.[0])).toContain("gemini-2.5-flash:generateContent");
  });

  it("keeps a local NONE answer available without a key", async () => {
    const answer = await routeBuddy("Where is the nearest hospital?", "en", "", null);
    expect(answer.action).toBe("NONE");
    expect(answer.source).toBe("local");
    expect(answer.reply.length).toBeGreaterThan(0);
  });
});

describe("Hindi language support", () => {
  it("uses hi-IN for recognition and speech", () => {
    expect(localeOf("hi")).toBe("hi-IN");
  });
});
