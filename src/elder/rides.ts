import type { LatLng } from "./geo";

export type RideProvider = "Ola" | "Uber";
export type RideEstimate = { provider: RideProvider; model: string; amount: number };
export type RideRate = { provider: RideProvider; model: string; base: number; perKm: number };

export const RIDE_RATES: RideRate[] = [
  { provider: "Ola", model: "Auto", base: 30, perKm: 15 },
  { provider: "Ola", model: "Mini", base: 50, perKm: 18 },
  { provider: "Ola", model: "Prime Sedan", base: 70, perKm: 22 },
  { provider: "Uber", model: "Auto", base: 30, perKm: 14 },
  { provider: "Uber", model: "Uber Go", base: 55, perKm: 18 },
  { provider: "Uber", model: "Premier", base: 75, perKm: 23 },
];

export function estimateRideFares(distanceKm: number): RideEstimate[] {
  const distance = Math.max(0, distanceKm);
  return RIDE_RATES.map((rate) => ({
    provider: rate.provider,
    model: rate.model,
    amount: Math.round(rate.base + rate.perKm * distance),
  }));
}

export function fareRange(fares: RideEstimate[]): { min: number; max: number } {
  return {
    min: Math.min(...fares.map((fare) => fare.amount)),
    max: Math.max(...fares.map((fare) => fare.amount)),
  };
}

export function olaBookingUrl(place: LatLng & { name: string }): string {
  return `https://book.olacabs.com/?drop_lat=${place.lat}&drop_lng=${place.lng}&drop_name=${encodeURIComponent(place.name)}`;
}

export function uberBookingUrl(place: LatLng & { name: string }): string {
  return `https://m.uber.com/ul/?action=setPickup&pickup=my_location&dropoff[latitude]=${place.lat}&dropoff[longitude]=${place.lng}&dropoff[nickname]=${encodeURIComponent(place.name)}`;
}
