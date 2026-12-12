import { describe, expect, it } from "vitest";

import {
  CUT_PAUSE_MS,
  callClock,
  escalationLadder,
  ladderFor,
  nextStepIndex,
  normalizeContacts,
  parseSosMode,
  ringSeconds,
  whatsappUrl,
} from "@/elder/sos";

describe("SOS escalation", () => {
  it("keeps the old family contact as Contact 1", () => {
    const c = normalizeContacts(null, { name: "Ravi", phone: "98400 12345" });
    expect(c).toHaveLength(3);
    expect(c[0]).toEqual({ name: "Ravi", phone: "98400 12345" });
  });

  it("escalates contact 1, 2, 3 then 108", () => {
    const ladder = escalationLadder([
      { name: "A", phone: "1" },
      { name: "B", phone: "2" },
      { name: "C", phone: "3" },
    ]);
    expect(ladder.map((s) => s.phone)).toEqual(["1", "2", "3", "108"]);
    expect(nextStepIndex(ladder, 3)).toBe(3);
  });

  it("skips empty slots", () => {
    const ladder = escalationLadder([
      { name: "A", phone: "1" },
      { name: "", phone: "" },
      { name: "C", phone: "3" },
    ]);
    expect(ladder.map((s) => s.slot)).toEqual([1, 3, 4]);
  });

  it("adds India's code to 10-digit WhatsApp numbers", () => {
    expect(whatsappUrl("98400 12345", "SOS")).toBe("https://wa.me/919840012345?text=SOS");
  });

  it("starts in demo mode unless real dialing was chosen", () => {
    expect(parseSosMode(null)).toBe("demo");
    expect(parseSosMode("real")).toBe("real");
  });

  it("waits 20 seconds in both demo and real mode, then pauses 1.5 seconds", () => {
    expect(ringSeconds("demo")).toBe(20);
    expect(ringSeconds("real")).toBe(20);
    expect(CUT_PAUSE_MS).toBe(1500);
  });

  it("fills the demo with three sample contacts when none are saved", () => {
    const empty = normalizeContacts(null, null);
    const demo = ladderFor(empty, "demo");
    expect(demo.sample).toBe(true);
    expect(demo.ladder.map((s) => s.slot)).toEqual([1, 2, 3, 4]);
    expect(demo.ladder.at(-1)?.phone).toBe("108");
  });

  it("never dials sample contacts for real", () => {
    const real = ladderFor(normalizeContacts(null, null), "real");
    expect(real.sample).toBe(false);
    expect(real.ladder.map((s) => s.phone)).toEqual(["108"]);
  });

  it("uses saved contacts in demo mode", () => {
    const demo = ladderFor([{ name: "A", phone: "1" }], "demo");
    expect(demo.sample).toBe(false);
    expect(demo.ladder.map((s) => s.phone)).toEqual(["1", "108"]);
  });

  it("shows the call timer as minutes and seconds", () => {
    expect(callClock(8)).toBe("00:08");
    expect(callClock(75)).toBe("01:15");
  });
});
