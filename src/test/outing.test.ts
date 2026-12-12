import { describe, expect, it } from "vitest";

import { COIMBATORE } from "@/elder/geo";
import { tr } from "@/elder/i18n";
import {
  CHECKIN_EVERY_MINUTES,
  CHECKIN_SECONDS,
  DEFAULT_RADIUS,
  GPS_OPTIONS,
  SAFE_RADII,
  addressFromReverse,
  checkInDue,
  hospitalWithin,
  landmarkNear,
  leftSafeZone,
  mapsPinUrl,
  movedLabel,
  reverseUrl,
  smsUrl,
} from "@/elder/outing";
import { fill } from "@/elder/sos";

describe("Live location", () => {
  it("asks for precise, fresh GPS with a 10-second timeout", () => {
    expect(GPS_OPTIONS).toEqual({ enableHighAccuracy: true, timeout: 10000, maximumAge: 0 });
  });

  it("looks the address up on OpenStreetMap", () => {
    expect(reverseUrl({ lat: 11.5, lng: 76.5 }, "en")).toContain(
      "https://nominatim.openstreetmap.org/reverse?format=json&lat=11.5&lon=76.5",
    );
  });

  it("builds a readable street and area line", () => {
    const reply = {
      display_name: "x",
      address: { road: "Avinashi Road", suburb: "Peelamedu", city: "Coimbatore" },
    };
    expect(addressFromReverse(reply)).toBe("Avinashi Road, Peelamedu, Coimbatore");
    expect(addressFromReverse({ display_name: "A, B, C, D" })).toBe("A, B, C");
    expect(addressFromReverse(null)).toBe("");
  });
});

describe("Safe Outing Monitor", () => {
  it("offers 500 m and 1 km safe areas, starting at 500 m", () => {
    expect(SAFE_RADII).toEqual([500, 1000]);
    expect(DEFAULT_RADIUS).toBe(500);
  });

  it("gives 20 seconds to answer a check-in", () => {
    expect(CHECKIN_SECONDS).toBe(20);
  });

  it("asks again once the check-in interval has passed", () => {
    const every = CHECKIN_EVERY_MINUTES * 60_000;
    expect(checkInDue(0, every - 1)).toBe(false);
    expect(checkInDue(0, every)).toBe(true);
  });

  it("flags leaving the safe area only beyond the GPS error", () => {
    expect(leftSafeZone(499, 500, 10)).toBe(false);
    expect(leftSafeZone(505, 500, 10)).toBe(false);
    expect(leftSafeZone(520, 500, 10)).toBe(true);
    expect(leftSafeZone(650, 500, 5000)).toBe(true);
  });

  it("shows distance moved in metres, then kilometres", () => {
    expect(movedLabel(120.4)).toBe("120 m");
    expect(movedLabel(1400)).toBe("1.4 km");
  });

  it("finds a hospital within 10 km, and none far from the city", () => {
    expect(hospitalWithin(COIMBATORE)).not.toBeNull();
    expect(hospitalWithin({ lat: 13.0827, lng: 80.2707 })).toBeNull();
  });

  it("recognises known outing spots", () => {
    expect(landmarkNear({ lat: 11.0022, lng: 76.9703 })?.name).toBe("VOC Park");
    expect(landmarkNear({ lat: 10.9725, lng: 76.7405 })?.name).toBe("Isha Yoga Center");
    expect(landmarkNear({ lat: 13.0827, lng: 80.2707 })).toBeNull();
  });

  it("writes the family status message with place, time and GPS pin", () => {
    const url = mapsPinUrl({ lat: 11.0168, lng: 76.9558 });
    expect(url).toBe("https://www.google.com/maps?q=11.01680,76.95580");
    expect(
      fill(tr("en", "outingShareText"), { place: "VOC Park", time: "12 Dec, 7:18 pm", url }),
    ).toBe(
      "I am currently at VOC Park (Updated: 12 Dec, 7:18 pm). Live Location Monitor is ON. Track my GPS pin here: https://www.google.com/maps?q=11.01680,76.95580",
    );
  });

  it("builds an SMS link to the family number", () => {
    expect(smsUrl("98400 12345", "Hi there")).toBe("sms:9840012345?body=Hi%20there");
  });
});
