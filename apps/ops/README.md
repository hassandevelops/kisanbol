# KisanBol operations

M0 React + Vite app: English/Urdu with document RTL, responsive sidebar, sample farmer search/status filters and detail pages, order board, delivery booking sketch and mobile `/field/collection` page with camera input.

From the repository root:

```sh
pnpm install --lockfile=false
pnpm --filter @kisanbol/ops dev
pnpm --filter @kisanbol/ops typecheck
pnpm --filter @kisanbol/ops build
pnpm --filter @kisanbol/ops preview
```

Select **Field agent** in the header to open the field area. Pages check the selected demo role and show an access message for other areas. This is a navigation prototype; role selection is not authentication or authorization. Every eventual API request must use a JWT and the server must enforce roles. The app currently makes no backend requests. Deployment needs an SPA fallback to `index.html` for nested routes.

Only synthetic records are shown. Verification and booking/collection saves are disabled. Form values are temporary; nothing is submitted. File selection uses the device camera when supported and does not upload files. Identity/wallet details are omitted. Google Fonts are optional; system fonts remain available offline.

Integration dependencies: Hassan's shared schemas and OTP/JWT; Anjum's ops and field routes. Replace fixtures with validated API responses and add loading/error/retry states when these land. Never change order or payment state locally. Money/weight display must use shared helpers once available.

Smoke check: search/filter farmers; view details; navigate orders/booking; switch roles and open a restricted URL; switch Urdu on each page; check at 375px width; select a photo on a physical phone. There are no write operations in this milestone.

## Verification

TypeScript and the Vite production build pass; the dev server responds over HTTP. Browser interaction and visual/mobile checks remain outstanding because the browser automation host was unavailable in this session. Vite reports a non-blocking React Router `use client` directive warning for this client-only app.
