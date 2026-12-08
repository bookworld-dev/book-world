const LOCAL_DEV_HOSTS = new Set(['localhost', '127.0.0.1']);

export const LOCAL_MAPBOX_REFERER = 'http://localhost:3000/';

export const isProxiedMapboxUrl = (value: string) => {
  try {
    const parsed = new URL(value);
    const host = parsed.hostname;
    return parsed.protocol === 'https:' && (
      host === 'api.mapbox.com' ||
      host === 'events.mapbox.com' ||
      host.endsWith('.tiles.mapbox.com')
    );
  } catch {
    return false;
  }
};

// The public token allows localhost only. On a LAN address, send Mapbox requests
// through the dev server so they can use that referer.
export const devMapboxRequest = (url: string) => {
  if (process.env.NODE_ENV !== 'development') return { url };
  if (typeof window === 'undefined' || LOCAL_DEV_HOSTS.has(window.location.hostname)) return { url };
  if (!isProxiedMapboxUrl(url)) return { url };
  return { url: `/api/mapbox?src=${encodeURIComponent(url)}` };
};
