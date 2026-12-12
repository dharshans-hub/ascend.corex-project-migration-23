import { describe, expect, it } from "vitest";

import {
  MAX_ALERTS,
  handoffVars,
  parseAlerts,
  stampLabel,
  upsertAlert,
  type AlertEntry,
} from "@/elder/alerts";
import { COIMBATORE } from "@/elder/geo";
import { tr, type StrKey } from "@/elder/i18n";
import { SAMPLE_RECORD } from "@/elder/medical";
import { hospitalsWithin } from "@/elder/outing";
import { ambulanceLadder, fill } from "@/elder/sos";

const t = (key: StrKey) => tr("en", key);
const entry = (id: string, time: number): AlertEntry => ({
  id,
  type: "sos",
  time,
  lat: 11,
  lng: 77,
  address: "",
  hospital: "",
});

describe("Smart ambulance", () => {
  it("calls the two nearest hospitals within 10 km, then 108", () => {
    const near = hospitalsWithin(COIMBATORE);
    expect(near.length).toBeGreaterThanOrEqual(2);
    expect(near.every((n) => n.meters <= 10000)).toBe(true);
    expect(near[0]?.meters).toBeLessThanOrEqual(near[1]?.meters ?? 0);
    const ladder = ambulanceLadder(COIMBATORE);
    expect(ladder.map((s) => s.kind)).toEqual(["hospital", "hospital", "ambulance"]);
    expect(ladder[0]?.name).toBe(near[0]?.hospital.name);
    expect(ladder[1]?.name).toBe(near[1]?.hospital.name);
    expect(ladder[2]?.phone).toBe("108");
  });

  it("goes straight to 108 with no hospital within 10 km or no known location", () => {
    expect(ambulanceLadder({ lat: 13.0827, lng: 80.2707 }).map((s) => s.phone)).toEqual(["108"]);
    expect(ambulanceLadder(null).map((s) => s.phone)).toEqual(["108"]);
  });
});

describe("Emergency alerts", () => {
  it("stamps the exact local date and time with seconds", () => {
    const pressed = new Date(2026, 11, 12, 19, 15, 32).getTime();
    expect(stampLabel(pressed, "en-IN")).toBe("12 Dec 2026, 07:15:32 PM");
  });

  it("keeps recent alerts newest first, updating the same alert in place", () => {
    let alerts = upsertAlert([], entry("a", 1));
    alerts = upsertAlert(alerts, entry("b", 2));
    alerts = upsertAlert(alerts, { ...entry("a", 1), address: "VOC Park" });
    expect(alerts.map((a) => a.id)).toEqual(["b", "a"]);
    expect(alerts[1]?.address).toBe("VOC Park");
    for (let i = 0; i < 30; i += 1) alerts = upsertAlert(alerts, entry(`n${i}`, 10 + i));
    expect(alerts).toHaveLength(MAX_ALERTS);
  });

  it("ignores damaged saved alerts", () => {
    expect(parseAlerts([entry("a", 1), { id: "x", type: "other", time: 1 }, "junk"])).toEqual([
      entry("a", 1),
    ]);
    expect(parseAlerts(null)).toEqual([]);
  });

  it("writes the full emergency and medical handoff", () => {
    const text = fill(
      t("handoffText"),
      handoffVars({
        type: "direct108",
        time: "12 Dec 2026, 07:15:32 PM",
        pos: { lat: 11.0168, lng: 76.9558 },
        address: "Avinashi Road, Coimbatore",
        record: { ...SAMPLE_RECORD, doctorName: "Dr. Kumar", doctorPhone: "98400 11111" },
        t,
      }),
    );
    expect(text).toBe(
      [
        "URGENT: 108 Direct Ambulance pressed at 12 Dec 2026, 07:15:32 PM.",
        "📍 Location: Avinashi Road, Coimbatore (11.01680, 76.95580)",
        "🗺️ Map: https://www.google.com/maps?q=11.01680,76.95580",
        "",
        "🏥 PATIENT MEDICAL RECORD:",
        "• Name/Age: Subramanian, 72",
        "• Blood Group: O+",
        "• Conditions: Hypertension (High BP), Type 2 Diabetes",
        "• ⚠️ ALLERGIES: Penicillin",
        "• Medications: Metformin 500mg, Amlodipine 5mg",
        "• Implants/Devices: None",
        "• Family Doctor: Dr. Kumar, 98400 11111",
        "• ABHA/Insurance: Not set",
      ].join("\n"),
    );
  });

  it("never sends a made-up location when GPS is off", () => {
    const vars = handoffVars({
      type: "sos",
      time: "now",
      pos: null,
      address: "",
      record: SAMPLE_RECORD,
      t,
    });
    expect(vars["place"]).toBe("Location not available — GPS is off");
    expect(vars["url"]).toBe("—");
  });
});
