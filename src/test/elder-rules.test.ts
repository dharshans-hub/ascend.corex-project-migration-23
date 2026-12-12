import { describe, expect, it } from "vitest";

import { matchCommand } from "@/elder/commands";
import { COIMBATORE, distanceMeters, zonesContaining } from "@/elder/geo";

describe("voice navigation commands", () => {
  it.each([
    ["Open hospitals", "hospitals"],
    ["மருத்துவமனை", "hospitals"],
    ["ಆಸ್ಪತ್ರೆ", "hospitals"],
    ["Call ambulance", "ambulance"],
    ["ஆம்புலன்ஸ்", "ambulance"],
    ["Scan medicine", "scan"],
    ["மருந்து", "scan"],
    ["ಔಷಧಿ", "scan"],
    ["Open map", "map"],
    ["Go back", "back"],
    ["Emergency", "emergency"],
    ["hospital open pannu", "hospitals"],
    ["अस्पताल खोलो", "hospitals"],
    ["दवाई", "scan"],
    ["open live camera", "scan"],
    ["open camera", "scan"],
    ["camera open pannu", "scan"],
    ["medicine scan pannu", "scan"],
    ["மருந்து ஸ்கேன்", "scan"],
    ["கேமரா திற", "scan"],
    ["कैमरा खोलो", "scan"],
    ["दवाई स्कैन करो", "scan"],
    ["ಕ್ಯಾಮೆರಾ ತೆರೆಯಿರಿ", "scan"],
    ["ಔಷಧಿ ಸ್ಕ್ಯಾನ್ ಮಾಡಿ", "scan"],
    ["capture", "capture"],
    ["take photo", "capture"],
    ["scan now", "capture"],
    ["photo edu", "capture"],
    ["புகைப்படம் எடு", "capture"],
    ["फोटो लो", "capture"],
    ["ಫೋಟೋ ತೆಗೆಯಿರಿ", "capture"],
    ["ರಿಮೈಂಡರ್", "reminders"],
    ["बड़े अक्षर", "largeText"],
    ["अधिक कंट्रास्ट", "highContrast"],
  ])("%s -> %s", (said, expected) => {
    expect(matchCommand(said)).toBe(expected);
  });

  it("sends a full question to the AI instead of navigating", () => {
    expect(matchCommand("Which hospital is best for my knee pain today")).toBeNull();
  });
});

describe("proximity alerts", () => {
  const zone = { id: "z", lat: COIMBATORE.lat, lng: COIMBATORE.lng, radius: 150 };

  it("warns inside the circle and stays quiet outside it", () => {
    expect(zonesContaining({ lat: COIMBATORE.lat + 0.0005, lng: COIMBATORE.lng }, [zone])).toEqual([
      "z",
    ]);
    expect(zonesContaining({ lat: COIMBATORE.lat + 0.005, lng: COIMBATORE.lng }, [zone])).toEqual(
      [],
    );
  });

  it("measures about 111 m for 0.001 degrees of latitude", () => {
    const d = distanceMeters(COIMBATORE, { lat: COIMBATORE.lat + 0.001, lng: COIMBATORE.lng });
    expect(d).toBeGreaterThan(105);
    expect(d).toBeLessThan(117);
  });
});
