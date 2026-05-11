import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatARS(value: number): string {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

/**
 * Haversine distance in km between two lat/lng points,
 * multiplied by a road-correction factor (1.3) since Oberá streets are not straight.
 */
export function distanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const R = 6371; // km
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h)) * 1.3;
}

/**
 * Delivery fee calculator: base fee covers up to baseRadiusKm, then perKm.
 * Rounded up to the nearest $100.
 */
export function calculateDeliveryFee(params: {
  distanceKm: number;
  baseFee: number;
  perKm: number;
  baseRadiusKm: number;
}): number {
  const { distanceKm, baseFee, perKm, baseRadiusKm } = params;
  if (distanceKm <= baseRadiusKm) {
    return Math.ceil(baseFee / 100) * 100;
  }
  const extra = (distanceKm - baseRadiusKm) * perKm;
  return Math.ceil((baseFee + extra) / 100) * 100;
}
