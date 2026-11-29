# ChargeHub Web

The ChargeHub web app is built with Next.js 16, React 19, Tailwind CSS 4 and TanStack Query. Four kinds of people use it:

- **Drivers** find a parking or charging bay in Dhaka, book a time slot and pay.
- **Garage owners** list their space and track bookings and earnings.
- **Technicians** pick up and close maintenance jobs.
- **Admins** run the marketplace: they verify payments, review garages, approve technicians and send payouts.

It talks to the [ChargeHub API](../charge-hub_backend) and needs that running to do anything useful.

## Getting started

```bash
# 1. Start the API first (see charge-hub_backend/README.md), with demo data: npm run seed
cp .env.example .env.local
npm install
npm run dev            # http://localhost:5000
```

Every demo account uses the password `Password123`:

| Role | Email |
| --- | --- |
| Driver | `driver@chargehub.dev` |
| Garage owner | `owner@chargehub.dev` |
| Technician | `tech@chargehub.dev` |
| Admin | `admin@chargehub.dev` |

Payments run against the API's sandbox gateway. Use card `4242 4242 4242 4242` for a success and `4000 0000 0000 0002` for a decline, with any future expiry and any CVC.

## Configuration

| Variable | Used | Purpose |
| --- | --- | --- |
| `API_URL` | build + server | Where `/api/*` is forwarded, e.g. `https://api.chargehub.example`. Never sent to the browser. |
| `NEXT_PUBLIC_SOCKET_URL` | build | Socket.IO endpoint the browser connects to for live updates. |

Both are read at build time. Rebuild after changing them.

## How it fits together

- **Same-origin API.** `next.config.ts` rewrites `/api/*` to the API. The API's httpOnly auth cookies are therefore first-party: tokens never touch JavaScript, and there's no CORS or third-party cookie trouble.
- **One API client** (`lib/api.ts`). It retries once after a silent token refresh, turns failures into readable errors, and broadcasts when a session has ended.
- **Session** (`lib/session.tsx`). The current user lives in TanStack Query. `proxy.ts` sends each role to its own area early. The API still enforces every permission.
- **Live updates** (`lib/realtime.tsx`). Socket.IO authenticates with a one-minute ticket. Each notification becomes a toast and refreshes exactly the screens it affects. Garage pages update when someone else books.
- **Design system** (`app/globals.css`, `components/ui`). It borrows from car-park wayfinding: blue for parking, green for charging, yellow for holds and things waiting on you, red for out of service. Barlow is the type family throughout, and bay labels are drawn as painted plates (`BayPlate`). The garage schedule (`DayBoard`) shows each bay as a lane, with taken time and your chosen slot.

## Pages

| Area | Routes |
| --- | --- |
| Public | `/` (search + map) · `/garages/[id]` (schedule board and booking) · `/pay/sandbox/[id]` (hosted sandbox checkout) |
| Accounts | `/login` · `/register` · `/forgot-password` · `/reset-password` · `/account` · `/notifications` |
| Driver | `/bookings` · `/bookings/[id]` (pay, check in/out, cancel, report a problem) · `/payments` · `/tickets` |
| Garage owner | `/owner` (today) · `/owner/garages` (+ `new`, `[id]`: details, hours, bays, review) · `/owner/bookings` · `/owner/earnings` · `/tickets` |
| Technician | `/tech` (my jobs and job board) · `/tickets/[id]` |
| Admin | `/admin` · `/admin/payments` · `/admin/garages` · `/admin/users` · `/admin/maintenance` · `/admin/payouts` · `/admin/audit` |

## Scripts

`dev`, `build`, `start`, `lint`, `typecheck`

## Deployment

- **Vercel:** import the repo and set `API_URL` and `NEXT_PUBLIC_SOCKET_URL`.
- **Docker:** build with those as build arguments, then run the image:

  ```bash
  docker build -t chargehub-web \
    --build-arg API_URL=https://api.chargehub.example \
    --build-arg NEXT_PUBLIC_SOCKET_URL=https://api.chargehub.example .
  docker run -p 5000:5000 chargehub-web
  ```

  The image uses Next's standalone output and runs as a non-root user.

CI (`.github/workflows/ci.yml`) runs lint, typecheck, a production build and a Docker build.
