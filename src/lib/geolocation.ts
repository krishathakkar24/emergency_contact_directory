import { Listing } from '../types';

export type NearbyServiceFilter = 'all' | 'hospital' | 'ambulance' | 'fire' | 'shelter';

export interface ListingWithDistance extends Listing {
  distanceKm: number;
  serviceKind: 'hospital' | 'ambulance' | 'fire' | 'shelter' | 'other';
}

/**
 * Great-circle distance between two coordinates using the Haversine formula (in km).
 */
export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371; // Earth radius in km
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function formatDistance(distanceKm: number): string {
  if (distanceKm < 1) {
    return `${Math.round(distanceKm * 1000)} m`;
  }
  if (distanceKm < 10) {
    return `${distanceKm.toFixed(1)} km`;
  }
  return `${Math.round(distanceKm)} km`;
}

export function classifyEmergencyService(
  listing: Listing
): 'hospital' | 'ambulance' | 'fire' | 'shelter' | 'other' {
  const text = [
    listing.name,
    listing.category_name,
    listing.description,
    listing.toll_free,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  if (listing.category_name === 'Shelter' || text.includes('shelter') || text.includes('haven')) {
    return 'shelter';
  }
  if (
    text.includes('fire') ||
    text.includes('brigade') ||
    (listing.toll_free || '').includes('101')
  ) {
    return 'fire';
  }
  if (listing.category_name === 'Medical') {
    if (
      text.includes('ambulance') &&
      !text.includes('hospital')
    ) {
      return 'ambulance';
    }
    return 'hospital';
  }
  if (text.includes('ambulance') || (listing.toll_free || '').includes('108') || (listing.toll_free || '').includes('102')) {
    return 'ambulance';
  }
  return 'other';
}

export function matchesNearbyFilter(
  listing: ListingWithDistance,
  filter: NearbyServiceFilter
): boolean {
  if (filter === 'all') return true;
  const text = [
    listing.name,
    listing.category_name,
    listing.description,
    listing.toll_free,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  switch (filter) {
    case 'hospital':
      return (
        listing.category_name === 'Medical' ||
        text.includes('hospital') ||
        text.includes('trauma')
      );
    case 'ambulance':
      return (
        listing.category_name === 'Medical' ||
        text.includes('ambulance') ||
        (listing.toll_free || '').includes('108') ||
        (listing.toll_free || '').includes('102')
      );
    case 'fire':
      return (
        text.includes('fire') ||
        text.includes('brigade') ||
        (listing.toll_free || '').includes('101')
      );
    case 'shelter':
      return (
        listing.category_name === 'Shelter' ||
        text.includes('shelter') ||
        text.includes('haven')
      );
    default:
      return true;
  }
}

/**
 * Returns only real listings that already have valid numeric coordinates,
 * enriched with real Haversine distance and sorted nearest-first.
 */
export function getListingsWithDistance(
  listings: Listing[],
  userLat: number,
  userLng: number
): ListingWithDistance[] {
  return listings
    .filter(
      (item) =>
        typeof item.latitude === 'number' &&
        typeof item.longitude === 'number' &&
        Number.isFinite(item.latitude) &&
        Number.isFinite(item.longitude)
    )
    .map((item) => ({
      ...item,
      distanceKm: haversineDistanceKm(
        userLat,
        userLng,
        item.latitude as number,
        item.longitude as number
      ),
      serviceKind: classifyEmergencyService(item),
    }))
    .sort((a, b) => a.distanceKm - b.distanceKm);
}
