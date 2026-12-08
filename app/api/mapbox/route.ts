import { NextRequest, NextResponse } from 'next/server';
import { isProxiedMapboxUrl, LOCAL_MAPBOX_REFERER } from '@/app/lib/mapbox-dev-proxy';

const forward = async (request: NextRequest) => {
  if (process.env.NODE_ENV !== 'development') return new NextResponse(null, { status: 404 });

  const src = request.nextUrl.searchParams.get('src');
  if (!src || !isProxiedMapboxUrl(src)) return new NextResponse(null, { status: 400 });

  const upstream = await fetch(src, {
    method: request.method,
    headers: { Referer: LOCAL_MAPBOX_REFERER },
    body: request.method === 'GET' || request.method === 'HEAD' ? undefined : await request.arrayBuffer(),
  });

  const headers = new Headers();
  const contentType = upstream.headers.get('content-type');
  const cacheControl = upstream.headers.get('cache-control');
  if (contentType) headers.set('content-type', contentType);
  if (cacheControl) headers.set('cache-control', cacheControl);
  return new NextResponse(upstream.body, { status: upstream.status, headers });
};

export const GET = forward;
export const POST = forward;
