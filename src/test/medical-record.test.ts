import { describe, expect, it } from "vitest";

import {
  BLOOD_GROUPS,
  CONDITIONS,
  DEVICES,
  MAX_ITEMS,
  SAMPLE_RECORD,
  addItem,
  emptyRecord,
  fitSize,
  isEmptyRecord,
  isoDay,
  parseFiles,
  reportDateLabel,
  reportTitle,
  parseRecord,
  toggleItem,
} from "@/elder/medical";

describe("Medical ID vault", () => {
  it("offers the eight blood groups", () => {
    expect(BLOOD_GROUPS).toEqual(["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"]);
  });

  it("offers the quick-select conditions and devices", () => {
    expect(CONDITIONS.map((c) => c.id)).toEqual([
      "diabetes",
      "hypertension",
      "heart",
      "asthma",
      "kidney",
      "stroke",
      "arthritis",
    ]);
    expect(DEVICES.map((d) => d.id)).toEqual([
      "pacemaker",
      "stent",
      "joint",
      "hearing",
      "pump",
      "walking",
    ]);
  });

  it("loads the sample elder: Subramanian, 72, male, O+, Penicillin allergy", () => {
    expect(SAMPLE_RECORD.name).toBe("Subramanian");
    expect(SAMPLE_RECORD.age).toBe("72");
    expect(SAMPLE_RECORD.gender).toBe("male");
    expect(SAMPLE_RECORD.bloodGroup).toBe("O+");
    expect(SAMPLE_RECORD.otherConditions).toEqual(["Type 2 Diabetes"]);
    expect(SAMPLE_RECORD.conditions).toEqual(["hypertension"]);
    expect(SAMPLE_RECORD.allergies).toEqual(["Penicillin"]);
    expect(SAMPLE_RECORD.medications).toEqual(["Metformin 500mg", "Amlodipine 5mg"]);
    expect([...SAMPLE_RECORD.devices, ...SAMPLE_RECORD.otherDevices]).toEqual([]);
  });

  it("survives a save and reload unchanged", () => {
    const saved: unknown = JSON.parse(JSON.stringify(SAMPLE_RECORD));
    expect(parseRecord(saved)).toEqual(SAMPLE_RECORD);
  });

  it("turns damaged saved data into an empty record", () => {
    expect(parseRecord("oops")).toEqual(emptyRecord());
    const odd = parseRecord({
      name: 5,
      bloodGroup: "Z+",
      gender: "x",
      conditions: ["heart", "??"],
    });
    expect(odd.name).toBe("");
    expect(odd.bloodGroup).toBe("");
    expect(odd.gender).toBe("");
    expect(odd.conditions).toEqual(["heart"]);
    expect(isEmptyRecord(emptyRecord())).toBe(true);
    expect(isEmptyRecord(SAMPLE_RECORD)).toBe(false);
  });

  it("adds typed entries once, trimmed, up to the limit", () => {
    expect(addItem(["Penicillin"], "  penicillin ")).toEqual(["Penicillin"]);
    expect(addItem(["Penicillin"], " Peanuts ")).toEqual(["Penicillin", "Peanuts"]);
    expect(addItem([], "   ")).toEqual([]);
    const fullList = Array.from({ length: MAX_ITEMS }, (_, i) => `m${i}`);
    expect(addItem(fullList, "one more")).toHaveLength(MAX_ITEMS);
  });

  it("switches a chip on and off", () => {
    expect(toggleItem([], "stent")).toEqual(["stent"]);
    expect(toggleItem(["stent"], "stent")).toEqual([]);
  });

  it("shrinks large photos and leaves small ones alone", () => {
    expect(fitSize(4000, 3000, 1100)).toEqual({ w: 1100, h: 825 });
    expect(fitSize(800, 600, 1100)).toEqual({ w: 800, h: 600 });
  });

  it("keeps only saved photos that are real images", () => {
    const files = parseFiles([
      { id: "a", name: "ecg.jpg", dataUrl: "data:image/jpeg;base64,AA", addedAt: 1 },
      { id: "b", name: "bad", dataUrl: "javascript:alert(1)" },
      "junk",
    ]);
    expect(files.map((f) => f.id)).toEqual(["a"]);
  });

  it("keeps a report's title and date, and drops a date that is not a real day", () => {
    const image = "data:image/jpeg;base64,AA";
    const files = parseFiles([
      { id: "a", name: "ECG", date: "2026-12-05", dataUrl: image, addedAt: 1 },
      { id: "b", name: "Lab", date: "2026-02-31", dataUrl: image, addedAt: 2 },
      { id: "c", name: "old photo.jpg", dataUrl: image, addedAt: 3 },
    ]);
    expect(files.map((f) => [f.name, f.date])).toEqual([
      ["ECG", "2026-12-05"],
      ["Lab", ""],
      ["old photo.jpg", ""],
    ]);
  });

  it("titles a report with what was typed, else the photo's file name", () => {
    expect(reportTitle("  ECG   report ", "IMG_1.jpg")).toBe("ECG report");
    expect(reportTitle("   ", "IMG_1.jpg")).toBe("IMG_1.jpg");
  });

  it("writes and shows report dates by the device's calendar day", () => {
    expect(isoDay(new Date(2026, 11, 5, 23, 59))).toBe("2026-12-05");
    expect(reportDateLabel("2026-12-05", "en-IN")).toBe("05 Dec 2026");
    expect(reportDateLabel("", "en-IN")).toBe("");
  });
});
