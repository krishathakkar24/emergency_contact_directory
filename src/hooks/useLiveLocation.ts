import { useState, useRef, useCallback, useEffect } from 'react';

export type LocationStatus = 'idle' | 'requesting' | 'active' | 'stopped' | 'error';

export type LocationErrorType =
  | 'unsupported'
  | 'iframe_restricted'
  | 'permission_denied'
  | 'position_unavailable'
  | 'timeout'
  | 'unknown';

export type BrowserPermissionState = 'granted' | 'prompt' | 'denied' | 'unknown';

export type LocationUpdateWarning = 'position_unavailable' | 'timeout';

export interface LivePosition {
  latitude: number;
  longitude: number;
  accuracy: number;
  timestamp: number;
}

const INITIAL_GEOLOCATION_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 15000,
  maximumAge: 0,
};

const WATCH_GEOLOCATION_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 30000,
  maximumAge: 5000,
};

function detectInIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function isPermissionsPolicyBlocked(): boolean {
  try {
    const doc = document as Document & {
      permissionsPolicy?: { allowsFeature?: (feature: string) => boolean };
      featurePolicy?: { allowsFeature?: (feature: string) => boolean };
    };
    if (doc.permissionsPolicy && typeof doc.permissionsPolicy.allowsFeature === 'function') {
      return doc.permissionsPolicy.allowsFeature('geolocation') === false;
    }
    if (doc.featurePolicy && typeof doc.featurePolicy.allowsFeature === 'function') {
      return doc.featurePolicy.allowsFeature('geolocation') === false;
    }
  } catch {
    // Ignore if policy API is restricted
  }
  return false;
}

function isPolicyErrorMessage(message?: string): boolean {
  if (!message) return false;
  const lower = message.toLowerCase();
  return (
    lower.includes('permissions policy') ||
    lower.includes('feature policy') ||
    lower.includes('disabled in this document') ||
    lower.includes('not allowed in this document') ||
    lower.includes('origin') ||
    lower.includes('secure context')
  );
}

export function useLiveLocation() {
  const [status, setStatus] = useState<LocationStatus>('idle');
  const [errorType, setErrorType] = useState<LocationErrorType | null>(null);
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
  const [updateWarning, setUpdateWarning] = useState<LocationUpdateWarning | null>(null);
  const [permissionState, setPermissionState] = useState<BrowserPermissionState>('unknown');
  const [position, setPosition] = useState<LivePosition | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);
  const [isInIframe] = useState<boolean>(() =>
    typeof window !== 'undefined' ? detectInIframe() : false
  );

  const watchIdRef = useRef<number | null>(null);
  const sessionTokenRef = useRef<number>(0);
  const permissionStateRef = useRef<BrowserPermissionState>('unknown');
  const positionRef = useRef<LivePosition | null>(null);

  // Inspect browser Permissions API state if supported (read-only, never prompts)
  const checkPermissionState = useCallback(async (): Promise<BrowserPermissionState> => {
    try {
      if (typeof navigator !== 'undefined' && navigator.permissions && navigator.permissions.query) {
        const result = await navigator.permissions.query({
          name: 'geolocation' as PermissionName,
        });
        const state = result.state as BrowserPermissionState;
        permissionStateRef.current = state;
        setPermissionState(state);
        result.onchange = () => {
          const updated = result.state as BrowserPermissionState;
          permissionStateRef.current = updated;
          setPermissionState(updated);
        };
        return state;
      }
    } catch {
      // Some browsers or embedded frames do not support querying geolocation permission
    }
    return 'unknown';
  }, []);

  useEffect(() => {
    checkPermissionState();
  }, [checkPermissionState]);

  const clearWatcher = useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  const stopTracking = useCallback(() => {
    sessionTokenRef.current += 1;
    clearWatcher();
    setErrorType(null);
    setErrorDetail(null);
    setUpdateWarning(null);
    setStatus((prev) => {
      if (prev === 'idle') return 'idle';
      return positionRef.current ? 'stopped' : 'idle';
    });
  }, [clearWatcher]);

  const clearLocationSession = useCallback(() => {
    sessionTokenRef.current += 1;
    clearWatcher();
    positionRef.current = null;
    setPosition(null);
    setLastUpdatedAt(null);
    setErrorType(null);
    setErrorDetail(null);
    setUpdateWarning(null);
    setStatus('idle');
  }, [clearWatcher]);

  const handleGeolocationError = useCallback(
    (
      geoErr: GeolocationPositionError,
      requestStartedAt: number,
      knownPermState: BrowserPermissionState,
      isWatchUpdate: boolean
    ) => {
      // 1. PERMISSION_DENIED (user denial or iframe/Permissions-Policy block)
      if (geoErr.code === 1) {
        clearWatcher();
        positionRef.current = null;
        setPosition(null);
        setLastUpdatedAt(null);
        setUpdateWarning(null);

        const elapsedMs = Date.now() - requestStartedAt;
        const policyBlocked =
          isPermissionsPolicyBlocked() || isPolicyErrorMessage(geoErr.message);
        const instantIframeBlock =
          isInIframe &&
          elapsedMs < 200 &&
          knownPermState !== 'denied';

        if (policyBlocked || instantIframeBlock) {
          setErrorType('iframe_restricted');
        } else {
          setErrorType('permission_denied');
        }
        setErrorDetail(geoErr.message || null);
        setStatus('error');
        return;
      }

      const hasExistingPosition = positionRef.current !== null;

      // 2. POSITION_UNAVAILABLE
      if (geoErr.code === 2) {
        if (hasExistingPosition) {
          // Retain last valid coordinates; clear fatal error state and show non-fatal warning
          setErrorType(null);
          setErrorDetail(null);
          setUpdateWarning('position_unavailable');
          if (!isWatchUpdate) {
            clearWatcher();
            setStatus('stopped');
          }
          return;
        }

        clearWatcher();
        setUpdateWarning(null);
        setErrorType('position_unavailable');
        setErrorDetail(geoErr.message || null);
        setStatus('error');
        return;
      }

      // 3. TIMEOUT
      if (geoErr.code === 3) {
        if (hasExistingPosition) {
          // During active watchPosition, a timeout simply means no new movement/fix arrived
          // within the interval. Keep existing valid coordinates and never show a timeout error banner.
          setErrorType(null);
          setErrorDetail(null);
          if (!isWatchUpdate) {
            // Explicit retry/resume timed out while retaining prior coordinates
            clearWatcher();
            setUpdateWarning('timeout');
            setStatus('stopped');
          }
          return;
        }

        clearWatcher();
        setUpdateWarning(null);
        setErrorType('timeout');
        setErrorDetail(geoErr.message || null);
        setStatus('error');
        return;
      }

      // Fallback for unknown errors
      if (hasExistingPosition) {
        setErrorType(null);
        setErrorDetail(null);
        setUpdateWarning('position_unavailable');
        if (!isWatchUpdate) {
          clearWatcher();
          setStatus('stopped');
        }
        return;
      }

      clearWatcher();
      setUpdateWarning(null);
      setErrorType('unknown');
      setErrorDetail(geoErr.message || null);
      setStatus('error');
    },
    [clearWatcher, isInIframe]
  );

  const startTracking = useCallback(() => {
    if (typeof window === 'undefined' || !('geolocation' in navigator)) {
      clearWatcher();
      positionRef.current = null;
      setPosition(null);
      setLastUpdatedAt(null);
      setUpdateWarning(null);
      setStatus('error');
      setErrorType('unsupported');
      setErrorDetail(null);
      return;
    }

    // Check if document Permissions-Policy explicitly disables geolocation
    if (isPermissionsPolicyBlocked()) {
      clearWatcher();
      positionRef.current = null;
      setPosition(null);
      setLastUpdatedAt(null);
      setUpdateWarning(null);
      setStatus('error');
      setErrorType('iframe_restricted');
      setErrorDetail('Geolocation has been disabled in this document by permissions policy.');
      return;
    }

    clearWatcher();
    sessionTokenRef.current += 1;
    const activeToken = sessionTokenRef.current;

    setErrorType(null);
    setErrorDetail(null);
    setUpdateWarning(null);
    setStatus('requesting');

    const latestPermState = permissionStateRef.current;
    const requestStartedAt = Date.now();

    // 1. Initial location detection via getCurrentPosition() synchronously inside user gesture
    navigator.geolocation.getCurrentPosition(
      (initialGeoPos) => {
        if (sessionTokenRef.current !== activeToken) {
          return;
        }

        const now = Date.now();
        const nextPosition: LivePosition = {
          latitude: initialGeoPos.coords.latitude,
          longitude: initialGeoPos.coords.longitude,
          accuracy: initialGeoPos.coords.accuracy,
          timestamp: initialGeoPos.timestamp || now,
        };
        positionRef.current = nextPosition;
        setPosition(nextPosition);
        setLastUpdatedAt(now);
        setErrorType(null);
        setErrorDetail(null);
        setUpdateWarning(null);
        permissionStateRef.current = 'granted';
        setPermissionState('granted');
        setStatus('active');

        // Ensure no lingering watcher before starting a fresh watchPosition subscription
        clearWatcher();

        // 2. Continuous location tracking via watchPosition()
        const watchId = navigator.geolocation.watchPosition(
          (watchGeoPos) => {
            if (sessionTokenRef.current !== activeToken) {
              return;
            }
            const updateTime = Date.now();
            const updatedPosition: LivePosition = {
              latitude: watchGeoPos.coords.latitude,
              longitude: watchGeoPos.coords.longitude,
              accuracy: watchGeoPos.coords.accuracy,
              timestamp: watchGeoPos.timestamp || updateTime,
            };
            positionRef.current = updatedPosition;
            setPosition(updatedPosition);
            setLastUpdatedAt(updateTime);
            setErrorType(null);
            setErrorDetail(null);
            setUpdateWarning(null);
            setStatus('active');
          },
          (watchErr) => {
            if (sessionTokenRef.current !== activeToken) {
              return;
            }
            handleGeolocationError(watchErr, requestStartedAt, 'granted', true);
          },
          WATCH_GEOLOCATION_OPTIONS
        );

        watchIdRef.current = watchId;
      },
      (initialErr) => {
        if (sessionTokenRef.current !== activeToken) {
          return;
        }
        handleGeolocationError(initialErr, requestStartedAt, latestPermState, false);
      },
      INITIAL_GEOLOCATION_OPTIONS
    );
  }, [clearWatcher, handleGeolocationError]);

  // Ensure geolocation watcher is always cleaned up on unmount
  useEffect(() => {
    return () => {
      sessionTokenRef.current += 1;
      clearWatcher();
    };
  }, [clearWatcher]);

  return {
    status,
    errorType,
    errorDetail,
    updateWarning,
    permissionState,
    isInIframe,
    position,
    lastUpdatedAt,
    isTracking: status === 'active' || status === 'requesting',
    startTracking,
    stopTracking,
    clearLocationSession,
  };
}
