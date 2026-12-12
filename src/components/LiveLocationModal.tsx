import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Listing } from '../types';
import { useTranslation } from '../translations';
import {
  LivePosition,
  LocationErrorType,
  LocationStatus,
  LocationUpdateWarning,
} from '../hooks/useLiveLocation';
import {
  formatDistance,
  getListingsWithDistance,
  ListingWithDistance,
  matchesNearbyFilter,
  NearbyServiceFilter,
} from '../lib/geolocation';

interface LiveLocationModalProps {
  isOpen: boolean;
  onClose: () => void;
  listings: Listing[];
  status: LocationStatus;
  errorType: LocationErrorType | null;
  errorDetail?: string | null;
  updateWarning?: LocationUpdateWarning | null;
  position: LivePosition | null;
  lastUpdatedAt: number | null;
  onStartTracking: () => void;
  onStopTracking: () => void;
  onClearLocation: () => void;
  onSelectListing?: (listing: Listing) => void;
}

function getMarkerVisuals(serviceKind: ListingWithDistance['serviceKind']) {
  switch (serviceKind) {
    case 'hospital':
      return { bg: '#dc2626', border: '#ffffff', glyph: '+' };
    case 'ambulance':
      return { bg: '#006161', border: '#ffffff', glyph: 'A' };
    case 'fire':
      return { bg: '#d97706', border: '#ffffff', glyph: 'F' };
    case 'shelter':
      return { bg: '#4f46e5', border: '#ffffff', glyph: 'S' };
    default:
      return { bg: '#334155', border: '#ffffff', glyph: '•' };
  }
}

function createServiceDivIcon(
  serviceKind: ListingWithDistance['serviceKind'],
  isHighlighted: boolean
): L.DivIcon {
  const { bg, border, glyph } = getMarkerVisuals(serviceKind);
  const size = isHighlighted ? 34 : 28;
  const ring = isHighlighted ? 'box-shadow: 0 0 0 4px rgba(0, 97, 97, 0.35), 0 3px 8px rgba(0,0,0,0.3);' : 'box-shadow: 0 2px 6px rgba(0,0,0,0.28);';

  return L.divIcon({
    className: 'resq-service-marker',
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${bg};border:2.5px solid ${border};color:#ffffff;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:${isHighlighted ? 14 : 12}px;font-family:'Plus Jakarta Sans',sans-serif;${ring}">${glyph}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -(size / 2)],
  });
}

function createUserDivIcon(): L.DivIcon {
  return L.divIcon({
    className: 'resq-user-marker',
    html: `<div style="position:relative;width:28px;height:28px;display:flex;align-items:center;justify-content:center;">
      <span class="resq-gps-pulse" style="position:absolute;inset:2px;border-radius:9999px;background:rgba(0,97,97,0.35);"></span>
      <span style="position:relative;width:16px;height:16px;border-radius:9999px;background:#006161;border:3px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></span>
    </div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  });
}

function buildPopupElement(
  item: ListingWithDistance,
  userPos: LivePosition,
  categoryLabel: string,
  awayLabel: string,
  callNowLabel: string,
  directionsLabel: string
): HTMLElement {
  const container = document.createElement('div');
  container.style.minWidth = '210px';
  container.style.maxWidth = '260px';
  container.style.fontFamily = "'Plus Jakarta Sans', sans-serif";

  const badgeRow = document.createElement('div');
  badgeRow.style.display = 'flex';
  badgeRow.style.alignItems = 'center';
  badgeRow.style.justifyContent = 'space-between';
  badgeRow.style.gap = '6px';
  badgeRow.style.marginBottom = '4px';

  const catSpan = document.createElement('span');
  catSpan.textContent = categoryLabel;
  catSpan.style.fontSize = '10px';
  catSpan.style.fontWeight = '700';
  catSpan.style.textTransform = 'uppercase';
  catSpan.style.color = '#006161';
  catSpan.style.background = '#e7eeff';
  catSpan.style.padding = '2px 6px';
  catSpan.style.borderRadius = '4px';

  const distSpan = document.createElement('span');
  distSpan.textContent = `${formatDistance(item.distanceKm)} ${awayLabel}`;
  distSpan.style.fontSize = '11px';
  distSpan.style.fontWeight = '700';
  distSpan.style.color = '#006161';

  badgeRow.appendChild(catSpan);
  badgeRow.appendChild(distSpan);
  container.appendChild(badgeRow);

  const title = document.createElement('div');
  title.textContent = item.name;
  title.style.fontWeight = '700';
  title.style.fontSize = '13px';
  title.style.color = '#111c2d';
  title.style.marginBottom = '4px';
  container.appendChild(title);

  const addr = document.createElement('div');
  addr.textContent = item.address;
  addr.style.fontSize = '11px';
  addr.style.color = '#3e4948';
  addr.style.marginBottom = '8px';
  container.appendChild(addr);

  const actions = document.createElement('div');
  actions.style.display = 'flex';
  actions.style.gap = '6px';

  const telTarget = (item.toll_free || item.phone).replace(/[^0-9+]/g, '');
  if (telTarget) {
    const callLink = document.createElement('a');
    callLink.href = `tel:${telTarget}`;
    callLink.textContent = callNowLabel;
    callLink.style.flex = '1';
    callLink.style.textAlign = 'center';
    callLink.style.padding = '5px 8px';
    callLink.style.borderRadius = '6px';
    callLink.style.background = '#006161';
    callLink.style.color = '#ffffff';
    callLink.style.fontSize = '11px';
    callLink.style.fontWeight = '600';
    callLink.style.textDecoration = 'none';
    actions.appendChild(callLink);
  }

  if (typeof item.latitude === 'number' && typeof item.longitude === 'number') {
    const dirLink = document.createElement('a');
    dirLink.href = `https://www.google.com/maps/dir/?api=1&origin=${userPos.latitude},${userPos.longitude}&destination=${item.latitude},${item.longitude}`;
    dirLink.target = '_blank';
    dirLink.rel = 'noopener noreferrer';
    dirLink.textContent = directionsLabel;
    dirLink.style.flex = '1';
    dirLink.style.textAlign = 'center';
    dirLink.style.padding = '5px 8px';
    dirLink.style.borderRadius = '6px';
    dirLink.style.background = '#e7eeff';
    dirLink.style.color = '#111c2d';
    dirLink.style.fontSize = '11px';
    dirLink.style.fontWeight = '600';
    dirLink.style.textDecoration = 'none';
    actions.appendChild(dirLink);
  }

  container.appendChild(actions);
  return container;
}

export const LiveLocationModal: React.FC<LiveLocationModalProps> = ({
  isOpen,
  onClose,
  listings,
  status,
  errorType,
  errorDetail,
  updateWarning,
  position,
  lastUpdatedAt,
  onStartTracking,
  onStopTracking,
  onClearLocation,
  onSelectListing,
}) => {
  const { t, getCategoryLabel } = useTranslation();
  const [serviceFilter, setServiceFilter] = useState<NearbyServiceFilter>('all');
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);
  const accuracyCircleRef = useRef<L.Circle | null>(null);
  const serviceLayerRef = useRef<L.LayerGroup | null>(null);
  const serviceMarkersMapRef = useRef<Map<string, L.Marker>>(new Map());
  const hasAutoCenteredRef = useRef(false);

  // Close modal on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  // Compute all real listings with valid coordinates and real Haversine distance
  const allListingsWithDistance = useMemo(() => {
    if (!position) return [];
    return getListingsWithDistance(listings, position.latitude, position.longitude);
  }, [listings, position]);

  const filteredNearbyListings = useMemo(() => {
    return allListingsWithDistance.filter((item) =>
      matchesNearbyFilter(item, serviceFilter)
    );
  }, [allListingsWithDistance, serviceFilter]);

  const nearestDistanceKm =
    allListingsWithDistance.length > 0 ? allListingsWithDistance[0].distanceKm : null;

  // Initialize Leaflet map once position is available & modal is open
  const hasPosition = Boolean(position);

  useEffect(() => {
    if (!isOpen || !hasPosition || !mapContainerRef.current) {
      return;
    }

    if (mapRef.current) {
      return;
    }

    const initialLat = position!.latitude;
    const initialLng = position!.longitude;

    const map = L.map(mapContainerRef.current, {
      center: [initialLat, initialLng],
      zoom: 14,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const accuracyCircle = L.circle([initialLat, initialLng], {
      radius: position!.accuracy,
      color: '#006161',
      fillColor: '#006161',
      fillOpacity: 0.12,
      weight: 1.5,
    }).addTo(map);

    const userPopup = document.createElement('div');
    userPopup.style.fontFamily = "'Plus Jakarta Sans', sans-serif";
    userPopup.style.fontSize = '12px';
    userPopup.style.fontWeight = '700';
    userPopup.style.color = '#006161';
    userPopup.textContent = t.liveLocation.yourLocationMarker;

    const userMarker = L.marker([initialLat, initialLng], {
      icon: createUserDivIcon(),
      zIndexOffset: 1000,
    })
      .addTo(map)
      .bindPopup(userPopup);

    const serviceLayer = L.layerGroup().addTo(map);

    mapRef.current = map;
    userMarkerRef.current = userMarker;
    accuracyCircleRef.current = accuracyCircle;
    serviceLayerRef.current = serviceLayer;
    hasAutoCenteredRef.current = true;

    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      userMarkerRef.current = null;
      accuracyCircleRef.current = null;
      serviceLayerRef.current = null;
      serviceMarkersMapRef.current.clear();
      hasAutoCenteredRef.current = false;
    };
  }, [isOpen, hasPosition]);

  // Smoothly update user position marker and accuracy circle on live watchPosition updates
  useEffect(() => {
    if (!position || !mapRef.current || !userMarkerRef.current || !accuracyCircleRef.current) {
      return;
    }

    const latLng: L.LatLngExpression = [position.latitude, position.longitude];
    userMarkerRef.current.setLatLng(latLng);
    accuracyCircleRef.current.setLatLng(latLng);
    accuracyCircleRef.current.setRadius(position.accuracy);

    if (!hasAutoCenteredRef.current) {
      mapRef.current.setView(latLng, 14);
      hasAutoCenteredRef.current = true;
    }
  }, [position]);

  // Render nearby emergency service markers on the map
  useEffect(() => {
    if (!isOpen || !position || !serviceLayerRef.current) {
      return;
    }

    const layer = serviceLayerRef.current;
    layer.clearLayers();
    serviceMarkersMapRef.current.clear();

    filteredNearbyListings.forEach((item) => {
      if (typeof item.latitude !== 'number' || typeof item.longitude !== 'number') {
        return;
      }

      const isHighlighted = item.id === highlightedId;
      const categoryLabel = item.category_name
        ? getCategoryLabel(item.category_name)
        : t.card.verified;

      const popupEl = buildPopupElement(
        item,
        position,
        categoryLabel,
        t.liveLocation.awayLabel,
        t.liveLocation.callNow,
        t.liveLocation.directions
      );

      const marker = L.marker([item.latitude, item.longitude], {
        icon: createServiceDivIcon(item.serviceKind, isHighlighted),
        zIndexOffset: isHighlighted ? 500 : 100,
      }).bindPopup(popupEl);

      marker.on('click', () => {
        setHighlightedId(item.id);
      });

      marker.addTo(layer);
      serviceMarkersMapRef.current.set(item.id, marker);
    });
  }, [isOpen, position, filteredNearbyListings, highlightedId, getCategoryLabel, t]);

  if (!isOpen) return null;

  const handleCenterOnUser = () => {
    if (!position || !mapRef.current) return;
    mapRef.current.flyTo([position.latitude, position.longitude], 14, { duration: 0.6 });
    userMarkerRef.current?.openPopup();
  };

  const handleFocusListing = (item: ListingWithDistance) => {
    if (!mapRef.current || typeof item.latitude !== 'number' || typeof item.longitude !== 'number') {
      return;
    }
    setHighlightedId(item.id);
    mapRef.current.flyTo([item.latitude, item.longitude], 15, { duration: 0.6 });
    const marker = serviceMarkersMapRef.current.get(item.id);
    if (marker) {
      setTimeout(() => marker.openPopup(), 250);
    }
  };

  const handleFindNearest = () => {
    if (!position || !mapRef.current) return;
    const pool =
      filteredNearbyListings.length > 0 ? filteredNearbyListings : allListingsWithDistance;
    if (pool.length === 0) return;

    const nearest = pool[0];
    if (typeof nearest.latitude !== 'number' || typeof nearest.longitude !== 'number') {
      return;
    }

    setHighlightedId(nearest.id);
    const bounds = L.latLngBounds(
      [position.latitude, position.longitude],
      [nearest.latitude, nearest.longitude]
    );
    mapRef.current.fitBounds(bounds, { padding: [52, 52], maxZoom: 15 });

    const marker = serviceMarkersMapRef.current.get(nearest.id);
    if (marker) {
      setTimeout(() => marker.openPopup(), 350);
    }
  };

  const renderErrorContent = () => {
    let title = t.liveLocation.errorUnknownTitle;
    let desc = t.liveLocation.errorUnknownDesc;
    let icon = 'location_off';

    if (errorType === 'unsupported') {
      title = t.liveLocation.errorUnsupportedTitle;
      desc = t.liveLocation.errorUnsupportedDesc;
      icon = 'browser_not_supported';
    } else if (errorType === 'iframe_restricted') {
      title = t.liveLocation.errorIframeTitle;
      desc = t.liveLocation.errorIframeDesc;
      icon = 'open_in_new';
    } else if (errorType === 'permission_denied') {
      title = t.liveLocation.errorDeniedTitle;
      desc = t.liveLocation.errorDeniedDesc;
      icon = 'gpp_maybe';
    } else if (errorType === 'position_unavailable') {
      title = t.liveLocation.errorUnavailableTitle;
      desc = t.liveLocation.errorUnavailableDesc;
      icon = 'location_disabled';
    } else if (errorType === 'timeout') {
      title = t.liveLocation.errorTimeoutTitle;
      desc = t.liveLocation.errorTimeoutDesc;
      icon = 'timer_off';
    }

    const appUrl = typeof window !== 'undefined' ? window.location.href : '';

    return (
      <div className="bg-surface rounded-2xl border border-error/25 p-6 text-center max-w-lg mx-auto my-6">
        <div
          className={`w-12 h-12 mx-auto mb-3 rounded-full flex items-center justify-center ${
            errorType === 'iframe_restricted'
              ? 'bg-secondary-fixed/60 text-secondary'
              : 'bg-error/10 text-error'
          }`}
        >
          <span className="material-symbols-outlined text-[26px]">{icon}</span>
        </div>
        <h3 className="font-headline-sm text-base font-bold text-on-surface mb-1.5">
          {title}
        </h3>
        <p className="font-body-sm text-xs sm:text-sm text-on-surface-variant mb-3">
          {desc}
        </p>
        {errorType === 'permission_denied' && (
          <div className="text-left bg-surface-container-low rounded-xl p-3 border border-outline-variant/30 mb-4">
            <p className="font-body-sm text-xs text-on-surface font-medium leading-relaxed">
              {t.liveLocation.errorDeniedSteps}
            </p>
          </div>
        )}
        {errorType === 'iframe_restricted' && (
          <div className="text-left bg-surface-container-low rounded-xl p-3 border border-outline-variant/30 mb-4">
            <p className="font-body-sm text-xs text-on-surface font-medium leading-relaxed">
              {t.liveLocation.errorIframeSteps}
            </p>
          </div>
        )}
        {errorDetail && (
          <p className="font-label-code text-[11px] text-outline mb-4 break-words">
            {errorDetail}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-center gap-2">
          {errorType === 'iframe_restricted' && appUrl && (
            <a
              href={appUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container transition-colors inline-flex items-center gap-1.5 shadow-xs"
            >
              <span className="material-symbols-outlined text-[16px]">open_in_new</span>
              <span>{t.liveLocation.openInNewTab}</span>
            </a>
          )}
          {errorType !== 'unsupported' && (
            <button
              onClick={onStartTracking}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                errorType === 'iframe_restricted'
                  ? 'bg-surface-container text-on-surface border border-outline-variant/40 hover:bg-surface-container-high'
                  : 'bg-primary text-on-primary hover:bg-primary-container shadow-xs'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">refresh</span>
              <span>{t.liveLocation.retryDetection}</span>
            </button>
          )}
          <a
            href="tel:112"
            className="px-4 py-2 rounded-xl bg-surface-container text-on-surface border border-outline-variant/40 text-xs font-semibold hover:bg-surface-container-high transition-colors inline-flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[16px] text-primary">call</span>
            <span>{t.liveLocation.emergencyDial112}</span>
          </a>
        </div>
      </div>
    );
  };

  const formatUpdatedTime = (ts: number | null) => {
    if (!ts) return '—';
    try {
      return new Date(ts).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    } catch {
      return '—';
    }
  };

  const filterButtons: { id: NearbyServiceFilter; label: string; icon: string }[] = [
    { id: 'all', label: t.liveLocation.filterAll, icon: 'apps' },
    { id: 'hospital', label: t.liveLocation.filterHospitals, icon: 'local_hospital' },
    { id: 'ambulance', label: t.liveLocation.filterAmbulance, icon: 'emergency' },
    { id: 'fire', label: t.liveLocation.filterFire, icon: 'local_fire_department' },
    { id: 'shelter', label: t.liveLocation.filterShelters, icon: 'night_shelter' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/60 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="live-location-modal-title"
    >
      <div className="bg-surface-container-lowest w-full max-w-5xl rounded-2xl shadow-2xl border border-outline-variant/30 overflow-hidden my-auto max-h-[94vh] flex flex-col">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-outline-variant/25 bg-surface-container-lowest shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[22px]">location_on</span>
            </div>
            <div className="min-w-0">
              <h2
                id="live-location-modal-title"
                className="font-headline-sm text-base sm:text-lg font-bold text-on-surface truncate"
              >
                {t.liveLocation.modalTitle}
              </h2>
              <p className="font-body-sm text-[11px] sm:text-xs text-on-surface-variant truncate">
                {t.liveLocation.modalSubtitle}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label={t.liveLocation.close}
            className="p-2 rounded-lg text-outline hover:text-on-surface hover:bg-surface-container-low transition-colors cursor-pointer shrink-0"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* Scrollable Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-4">
          {/* Status + Tracking Controls Bar */}
          <div className="bg-surface-container-low rounded-xl p-3 sm:p-4 border border-outline-variant/30 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {/* Status Badge */}
              <div className="flex items-center gap-2 flex-wrap">
                {status === 'active' && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-primary/15 text-primary border border-primary/30 text-xs font-bold">
                    <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                    <span>{t.liveLocation.statusTrackingActive}</span>
                  </span>
                )}
                {status === 'requesting' && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-primary/10 text-primary border border-primary/25 text-xs font-semibold">
                    <span className="w-3 h-3 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                    <span>{t.liveLocation.statusRequesting}</span>
                  </span>
                )}
                {status === 'stopped' && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface-container text-on-surface-variant border border-outline-variant/40 text-xs font-semibold">
                    <span className="w-2 h-2 rounded-full bg-outline" />
                    <span>{t.liveLocation.statusStopped}</span>
                  </span>
                )}
                {position && status === 'active' && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                    <span className="material-symbols-outlined text-[15px]">check_circle</span>
                    <span>{t.liveLocation.statusLocationDetected}</span>
                  </span>
                )}
                {status === 'error' && !position && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-error/10 text-error border border-error/30 text-xs font-bold">
                    <span className="material-symbols-outlined text-[15px]">error</span>
                    <span>{t.liveLocation.statusError}</span>
                  </span>
                )}
              </div>

              {/* Start / Stop / Clear Buttons */}
              <div className="flex items-center gap-2 flex-wrap">
                {status === 'active' || status === 'requesting' ? (
                  <button
                    onClick={onStopTracking}
                    className="px-3 py-1.5 rounded-lg bg-error/10 text-error border border-error/30 hover:bg-error/20 transition-colors text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">stop_circle</span>
                    <span>{t.liveLocation.stopTracking}</span>
                  </button>
                ) : (
                  <button
                    onClick={onStartTracking}
                    className="px-3 py-1.5 rounded-lg bg-primary text-on-primary hover:bg-primary-container transition-colors text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <span className="material-symbols-outlined text-[16px]">my_location</span>
                    <span>
                      {position
                        ? t.liveLocation.resumeTracking
                        : t.liveLocation.startTracking}
                    </span>
                  </button>
                )}

                {position && (
                  <button
                    onClick={onClearLocation}
                    className="px-3 py-1.5 rounded-lg bg-surface-container-lowest text-on-surface-variant border border-outline-variant/40 hover:bg-surface-container transition-colors text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[15px]">delete_outline</span>
                    <span>{t.liveLocation.clearSession}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Live Coordinates & Accuracy Grid */}
            {position && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                <div className="bg-surface-container-lowest rounded-lg px-3 py-2 border border-outline-variant/25">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-outline">
                    {t.liveLocation.latitudeLabel}
                  </span>
                  <span className="font-label-code text-xs sm:text-sm font-semibold text-on-surface">
                    {position.latitude.toFixed(6)}
                  </span>
                </div>
                <div className="bg-surface-container-lowest rounded-lg px-3 py-2 border border-outline-variant/25">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-outline">
                    {t.liveLocation.longitudeLabel}
                  </span>
                  <span className="font-label-code text-xs sm:text-sm font-semibold text-on-surface">
                    {position.longitude.toFixed(6)}
                  </span>
                </div>
                <div className="bg-surface-container-lowest rounded-lg px-3 py-2 border border-outline-variant/25">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-outline">
                    {t.liveLocation.accuracyLabel}
                  </span>
                  <span
                    className={`font-label-code text-xs sm:text-sm font-semibold ${
                      position.accuracy > 150 ? 'text-secondary' : 'text-primary'
                    }`}
                  >
                    ±{Math.round(position.accuracy)} {t.liveLocation.metersUnit}
                  </span>
                </div>
                <div className="bg-surface-container-lowest rounded-lg px-3 py-2 border border-outline-variant/25">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-outline">
                    {t.liveLocation.lastUpdatedLabel}
                  </span>
                  <span className="font-label-code text-xs sm:text-sm font-semibold text-on-surface">
                    {formatUpdatedTime(lastUpdatedAt)}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Poor GPS accuracy warning */}
          {position && position.accuracy > 150 && (
            <div className="flex items-start gap-2.5 bg-secondary-fixed/40 border border-secondary/30 rounded-xl px-3.5 py-2.5 text-xs text-on-surface">
              <span className="material-symbols-outlined text-secondary text-[18px] shrink-0 mt-0.5">
                signal_cellular_alt_1_bar
              </span>
              <span className="font-medium leading-relaxed">
                {t.liveLocation.poorAccuracyWarning.replace(
                  '{accuracy}',
                  String(Math.round(position.accuracy))
                )}
              </span>
            </div>
          )}

          {/* Subtle non-fatal warning when a valid coordinate is already retained */}
          {position && updateWarning && (
            <div className="flex items-center justify-between gap-2 bg-secondary-fixed/40 border border-secondary/30 rounded-xl px-3.5 py-2 text-xs text-on-surface">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-secondary text-[16px] shrink-0">
                  info
                </span>
                <span className="font-medium">
                  {updateWarning === 'timeout'
                    ? t.liveLocation.errorTimeoutTitle
                    : t.liveLocation.errorUnavailableTitle}
                </span>
              </div>
              <button
                onClick={onStartTracking}
                className="font-bold text-primary underline cursor-pointer shrink-0"
              >
                {t.liveLocation.retryDetection}
              </button>
            </div>
          )}

          {/* Requesting initial GPS lock */}
          {!position && status === 'requesting' && (
            <div className="bg-surface rounded-2xl border border-outline-variant/30 py-14 px-4 text-center">
              <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                <span className="w-6 h-6 border-2.5 border-primary border-t-transparent rounded-full animate-spin" />
              </div>
              <p className="font-body-md text-sm font-semibold text-on-surface mb-1">
                {t.liveLocation.statusRequesting}
              </p>
              <p className="font-body-sm text-xs text-on-surface-variant max-w-md mx-auto">
                {t.liveLocation.detectingLoader}
              </p>
            </div>
          )}

          {/* Error state when no coordinates exist */}
          {!position && status === 'error' && renderErrorContent()}

          {/* Idle state before/after clearing */}
          {!position && status === 'idle' && (
            <div className="bg-surface rounded-2xl border border-outline-variant/30 py-12 px-4 text-center">
              <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                <span className="material-symbols-outlined text-[26px]">my_location</span>
              </div>
              <h3 className="font-headline-sm text-base font-bold text-on-surface mb-1">
                {t.liveLocation.modalTitle}
              </h3>
              <p className="font-body-sm text-xs text-on-surface-variant max-w-md mx-auto mb-4">
                {t.liveLocation.privacyNote}
              </p>
              <button
                onClick={onStartTracking}
                className="px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container transition-colors inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <span className="material-symbols-outlined text-[18px]">location_on</span>
                <span>{t.liveLocation.startTracking}</span>
              </button>
            </div>
          )}

          {/* Interactive Map & Nearby Verified Emergency Services */}
          {position && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Map Column */}
              <div className="lg:col-span-7 flex flex-col gap-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      onClick={handleCenterOnUser}
                      className="px-3 py-1.5 rounded-lg bg-surface-container text-on-surface border border-outline-variant/40 hover:bg-surface-container-high transition-colors text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px] text-primary">
                        my_location
                      </span>
                      <span>{t.liveLocation.centerOnMe}</span>
                    </button>
                    <button
                      onClick={handleFindNearest}
                      className="px-3 py-1.5 rounded-lg bg-primary text-on-primary hover:bg-primary-container transition-colors text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      <span className="material-symbols-outlined text-[16px]">near_me</span>
                      <span>{t.liveLocation.findNearest}</span>
                    </button>
                  </div>
                </div>

                <div
                  ref={mapContainerRef}
                  className="w-full h-[300px] sm:h-[380px] rounded-xl overflow-hidden border border-outline-variant/40 shadow-xs bg-surface-container-low"
                />

                {/* Map Marker Legend */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-2 text-[11px] text-on-surface-variant">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-primary border-2 border-white shadow-xs inline-block" />
                    <span>{t.liveLocation.yourLocationMarker}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-red-600 border border-white inline-block" />
                    <span>{t.liveLocation.filterHospitals}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-amber-600 border border-white inline-block" />
                    <span>{t.liveLocation.filterFire}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-indigo-600 border border-white inline-block" />
                    <span>{t.liveLocation.filterShelters}</span>
                  </span>
                </div>
              </div>

              {/* Nearby Emergency Services Column */}
              <div className="lg:col-span-5 flex flex-col gap-3">
                <div>
                  <h3 className="font-headline-sm text-sm sm:text-base font-bold text-on-surface">
                    {t.liveLocation.nearbyTitle}
                  </h3>
                  <p className="font-body-sm text-[11px] text-on-surface-variant">
                    {t.liveLocation.nearbySubtitle}
                  </p>
                </div>

                {/* Service Category Filters */}
                <div className="flex flex-wrap gap-1.5">
                  {filterButtons.map((fb) => (
                    <button
                      key={fb.id}
                      onClick={() => setServiceFilter(fb.id)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                        serviceFilter === fb.id
                          ? 'bg-primary text-on-primary shadow-xs'
                          : 'bg-surface-container-low text-on-surface-variant border border-outline-variant/30 hover:bg-surface-container'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[14px]">{fb.icon}</span>
                      <span>{fb.label}</span>
                    </button>
                  ))}
                </div>

                {/* Notice if user is far (>50 km) from the 5 monitored city datasets */}
                {nearestDistanceKm !== null && nearestDistanceKm > 50 && (
                  <div className="bg-surface-container-low border border-outline-variant/40 rounded-xl p-3 text-xs text-on-surface-variant space-y-2">
                    <p className="leading-relaxed">
                      {t.liveLocation.farFromDirectoryNotice.replace(
                        '{distance}',
                        formatDistance(nearestDistanceKm)
                      )}
                    </p>
                    <a
                      href="tel:112"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-primary text-on-primary text-[11px] font-semibold hover:bg-primary-container transition-colors"
                    >
                      <span className="material-symbols-outlined text-[14px]">call</span>
                      <span>{t.liveLocation.emergencyDial112}</span>
                    </a>
                  </div>
                )}

                {/* Sorted Real Listings */}
                <div className="max-h-[320px] overflow-y-auto space-y-2.5 pr-1">
                  {filteredNearbyListings.length === 0 ? (
                    <div className="text-center py-8 px-3 bg-surface rounded-xl border border-outline-variant/25 text-xs text-on-surface-variant">
                      {t.liveLocation.noCoordsAvailable}
                    </div>
                  ) : (
                    filteredNearbyListings.slice(0, 15).map((item) => {
                      const telTarget = (item.toll_free || item.phone).replace(/[^0-9+]/g, '');
                      const isHighlighted = item.id === highlightedId;
                      return (
                        <div
                          key={item.id}
                          className={`rounded-xl p-3 border transition-all ${
                            isHighlighted
                              ? 'bg-primary/5 border-primary shadow-xs'
                              : 'bg-surface border-outline-variant/30 hover:border-primary/40'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2 mb-1">
                            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-surface-container text-primary">
                              {item.category_name
                                ? getCategoryLabel(item.category_name)
                                : t.card.verified}
                            </span>
                            <span className="text-[11px] font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-md shrink-0">
                              {formatDistance(item.distanceKm)} {t.liveLocation.awayLabel}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              if (onSelectListing) {
                                onSelectListing(item);
                                onClose();
                              } else {
                                handleFocusListing(item);
                              }
                            }}
                            className="text-left font-bold text-xs sm:text-sm text-on-surface hover:text-primary transition-colors cursor-pointer line-clamp-2 mb-1"
                          >
                            {item.name}
                          </button>

                          <p className="text-[11px] text-on-surface-variant line-clamp-2 mb-2">
                            {item.address}
                          </p>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {telTarget && (
                              <a
                                href={`tel:${telTarget}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary text-on-primary text-[11px] font-semibold hover:bg-primary-container transition-colors"
                              >
                                <span className="material-symbols-outlined text-[13px]">call</span>
                                <span>{t.liveLocation.callNow}</span>
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => handleFocusListing(item)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-container text-on-surface text-[11px] font-semibold hover:bg-surface-container-high transition-colors cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[13px] text-primary">
                                location_searching
                              </span>
                              <span>{t.liveLocation.showOnMap}</span>
                            </button>
                            {typeof item.latitude === 'number' &&
                              typeof item.longitude === 'number' && (
                                <a
                                  href={`https://www.google.com/maps/dir/?api=1&origin=${position.latitude},${position.longitude}&destination=${item.latitude},${item.longitude}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-container-low text-on-surface-variant border border-outline-variant/30 text-[11px] font-semibold hover:bg-surface-container transition-colors"
                                >
                                  <span className="material-symbols-outlined text-[13px]">
                                    directions
                                  </span>
                                  <span>{t.liveLocation.directions}</span>
                                </a>
                              )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Privacy Note */}
          <div className="flex items-center gap-2 pt-2 border-t border-outline-variant/20 text-[11px] text-on-surface-variant">
            <span className="material-symbols-outlined text-[15px] text-primary shrink-0">
              verified_user
            </span>
            <span>{t.liveLocation.privacyNote}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
