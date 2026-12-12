import { afterEach, describe, expect, it, vi } from "vitest";

import { HOSPITALS, HOTELS } from "@/elder/data";
import { parseVoiceAnswer } from "@/elder/gemini";
import {
  NEAREST,
  fetchRoute,
  googleNavUrl,
  isRouteRequest,
  localRouteQuery,
  matchDestination,
  routeMinutes,
} from "@/elder/routes";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("voice route requests", () => {
  it("recognises route commands in all four languages and mixed speech", () => {
    for (const phrase of [
      "KMCH route kaatu",
      "PSG vazhi sollu",
      "Ganga hospital-ku poganum",
      "रास्ता दिखाओ",
      "ದಾರಿ ತೋರಿಸಿ",
      "கங்கா மருத்துவமனைக்கு வழி காட்டு",
      "Show me directions to KMCH",
    ]) {
      expect(isRouteRequest(phrase), phrase).toBe(true);
    }
    expect(isRouteRequest("Open hospitals")).toBe(false);
    expect(isRouteRequest("எனக்கு தலை வலி")).toBe(false);
  });

  it("finds the named hospital in mixed-language sentences", () => {
    expect(matchDestination("KMCH route kaatu")?.markerId).toBe("kmch");
    expect(matchDestination("PSG vazhi sollu")?.markerId).toBe("psg");
    expect(matchDestination("Ganga hospital-ku poganum")?.markerId).toBe("ganga");
    expect(matchDestination("கங்கா மருத்துவமனைக்கு வழி காட்டு")?.markerId).toBe("ganga");
    expect(matchDestination("गंगा अस्पताल का रास्ता दिखाओ")?.markerId).toBe("ganga");
  });

  it("does not mistake ordinary words for a hospital", () => {
    expect(matchDestination("I am going to the market")).toBeNull();
  });

  it("resolves every listed place from its own name", () => {
    for (const place of [...HOSPITALS, ...HOTELS])
      expect(matchDestination(place.name)?.markerId, place.name).toBe(place.id);
  });

  it("routes to a known place on the device, and leaves unknown places to the AI when it is available", () => {
    expect(localRouteQuery("Ganga hospital-ku poganum", true)).toBe("Ganga Hospital");
    expect(localRouteQuery("Gandhipuram bus stand route", true)).toBeNull();
    expect(localRouteQuery("Gandhipuram bus stand route", false)).toBe("gandhipuram bus stand");
    expect(localRouteQuery("रास्ता दिखाओ", false)).toBe(NEAREST);
    expect(localRouteQuery("Open hospitals", false)).toBeNull();
  });

  it("reads SHOW_ROUTE and its destination from Gemini", () => {
    expect(
      parseVoiceAnswer(
        '```json\n{"action":"SHOW_ROUTE","destination":"PSG Hospitals","reply":"பிஎஸ்ஜி வழியைக் காட்டுகிறேன்."}\n```',
      ),
    ).toEqual({
      action: "SHOW_ROUTE",
      destination: "PSG Hospitals",
      reply: "பிஎஸ்ஜி வழியைக் காட்டுகிறேன்.",
    });
  });
});

describe("road route", () => {
  it("asks OSRM with longitude first and returns distance, time and points", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        code: "Ok",
        routes: [
          {
            distance: 9400,
            duration: 1260,
            geometry: {
              coordinates: [
                [76.9558, 11.0168],
                [77.039, 11.0403],
              ],
            },
          },
        ],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);
    const road = await fetchRoute({ lat: 11.0168, lng: 76.9558 }, { lat: 11.0403, lng: 77.039 });
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "https://router.project-osrm.org/route/v1/driving/76.9558,11.0168;77.039,11.0403?overview=full&geometries=geojson",
    );
    expect(road.meters).toBe(9400);
    expect(routeMinutes(road.seconds)).toBe(21);
    expect(road.points).toEqual([
      { lat: 11.0168, lng: 76.9558 },
      { lat: 11.0403, lng: 77.039 },
    ]);
  });

  it("fails when OSRM has no route", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({ code: "NoRoute", routes: [] }) }),
    );
    await expect(fetchRoute({ lat: 1, lng: 2 }, { lat: 3, lng: 4 })).rejects.toThrow(
      "OSRM NoRoute",
    );
  });

  it("builds the Google Maps driving link to the destination", () => {
    expect(googleNavUrl({ lat: 11.0403, lng: 77.039 })).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=11.0403,77.039&travelmode=driving",
    );
  });
});
