import { NextResponse, type NextRequest } from 'next/server';

/**
 * Optimistic routing only: the API enforces every permission. If the access
 * cookie says you're a driver, /admin sends you to your own home instead of
 * flashing a page you can't use. Without a cookie we let the page load: the
 * client may still hold a valid refresh token and will sign in silently.
 */
const AREAS: Array<[prefix: string, role: string]> = [
  ['/admin', 'ADMIN'],
  ['/owner', 'GARAGE_OWNER'],
  ['/tech', 'TECHNICIAN'],
];
const HOME: Record<string, string> = {
  DRIVER: '/bookings',
  GARAGE_OWNER: '/owner',
  TECHNICIAN: '/tech',
  ADMIN: '/admin',
};

function roleFromCookie(req: NextRequest): string | null {
  const token = req.cookies.get('ch_at')?.value;
  if (!token) return null;
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const { role, exp } = JSON.parse(atob(payload)) as { role?: string; exp?: number };
    if (exp && exp * 1000 < Date.now()) return null;
    return role ?? null;
  } catch {
    return null;
  }
}

export function proxy(req: NextRequest) {
  const role = roleFromCookie(req);
  if (!role) return NextResponse.next();
  const { pathname } = req.nextUrl;

  if (pathname === '/login' || pathname === '/register') {
    return NextResponse.redirect(new URL(HOME[role] ?? '/', req.url));
  }
  const area = AREAS.find(([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`));
  if (area && area[1] !== role) {
    return NextResponse.redirect(new URL(HOME[role] ?? '/', req.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/:path*', '/owner/:path*', '/tech/:path*', '/login', '/register'],
};
