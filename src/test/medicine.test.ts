import { afterEach, describe, expect, it, vi } from "vitest";

import { parseMedicineResult } from "@/elder/gemini";
import { DEMO_MEDICINES, demoMedicine, scanMedicinePhoto } from "@/elder/medicine";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("medicine photo results", () => {
  it("keeps the printed brand, active ingredient and simple purpose", () => {
    expect(
      parseMedicineResult(
        '{"name":"Dolo 650","genericName":"Paracetamol 650 mg","purpose":"Used for fever."}',
      ),
    ).toEqual({
      name: "Dolo 650",
      genericName: "Paracetamol 650 mg",
      purpose: "Used for fever.",
    });
  });

  it("returns no identification when the medicine name is unreadable or the reply is invalid", () => {
    expect(
      parseMedicineResult('{"name":"","genericName":"Unknown","purpose":"Ask a pharmacist."}'),
    ).toBeNull();
    expect(parseMedicineResult("not JSON")).toBeNull();
  });
});

describe("demo medicine scans", () => {
  it("provides every listed demo in all four languages", () => {
    for (const demo of DEMO_MEDICINES) {
      for (const lang of ["en", "ta", "hi", "kn"] as const) {
        const result = demoMedicine(demo.id, lang);
        expect(result?.name).toBe(demo.name);
        expect(result?.genericName).toBe(demo.genericName);
        expect(result?.purpose.length).toBeGreaterThan(0);
      }
    }
  });

  it("does not invent a result for an unknown demo", () => {
    expect(demoMedicine("unknown", "en")).toBeNull();
  });

  it("silently uses the labelled Dolo demo without a key or network request", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const scan = await scanMedicinePhoto("aW1hZ2U=", "image/jpeg", "ta", "");

    expect(scan).toEqual({ result: demoMedicine("dolo-650", "ta"), demo: true });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("passes an AQ. key unchanged to gemini-3.5-flash-lite", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: '{"name":"Dolo 650","genericName":"Paracetamol 650 mg","purpose":"Used for fever."}',
                },
              ],
            },
          },
        ],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const scan = await scanMedicinePhoto("aW1hZ2U=", "image/jpeg", "en", "AQ.test-key");

    expect(scan.demo).toBe(false);
    expect(scan.result?.name).toBe("Dolo 650");
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain(
      "gemini-3.5-flash-lite:generateContent?key=AQ.test-key",
    );
  });
});
