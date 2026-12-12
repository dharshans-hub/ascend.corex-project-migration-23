export type LatLng = { lat: number; lng: number };

export const COIMBATORE: LatLng = { lat: 11.0168, lng: 76.9558 };

const toRad = (d: number) => (d * Math.PI) / 180;

/** Distance between two points in metres (haversine). */
export function distanceMeters(a: LatLng, b: LatLng): number {
  const R = 6371000;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export type Zone = LatLng & { id: string; radius: number };

/** Ids of the zones whose circle contains the position. */
export function zonesContaining(pos: LatLng, zones: Zone[]): string[] {
  return zones.filter((z) => distanceMeters(pos, z) <= z.radius).map((z) => z.id);
}

export function kmLabel(meters: number): string {
  return (meters / 1000).toFixed(1);
}
