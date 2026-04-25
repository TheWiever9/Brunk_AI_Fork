# Beursfuif

Beursfuif is a local-first drink stock market app for bars and events. Drinks have a base price and a live market price: popular drinks rise when they are sold, other drinks can cool down, and prices gradually decay back toward their base price over time.

The app is designed for two screens:

- `/client` - a customer-facing live price board with drink images, current prices, price deltas, rotating charts, and a market ticker.
- `/admin` - a bar-facing control panel for adding drinks, taking orders, marking orders as paid, tuning the market rules, viewing analytics, changing theme/language settings, and triggering a stock crash.

All data is stored in the browser with `localStorage`, so the app does not require a backend. Changes sync between tabs on the same device/browser through storage events.

## Stack

- React 19 + TypeScript
- Bun + Vite
- Tailwind CSS
- shadcn-style UI components
- Recharts for price graphs
- localStorage for persistence

## Requirements

- [Bun](https://bun.sh/) installed

This repository includes a `bun.lock`, so Bun is the expected package manager.

## Run In Dev Mode

Install dependencies:

```powershell
bun install
```

Start the Vite development server:

```powershell
bun run dev
```

Vite will print a local URL, usually:

```text
http://localhost:5173/
```

Open one of these routes:

- `http://localhost:5173/client`
- `http://localhost:5173/admin`

## Build For Website Hosting

Create a production build:

```powershell
bun run build
```

The compiled static site is written to:

```text
dist/
```

You can upload the contents of `dist/` to any static web host, such as Netlify, Vercel, Cloudflare Pages, GitHub Pages, or a regular web server.

Because this is a single-page app using browser routes, configure your host to serve `index.html` for unknown paths. This keeps direct links and refreshes working for `/client` and `/admin`.

Examples:

- Netlify: add a rewrite from `/*` to `/index.html` with status `200`.
- Vercel: add a rewrite from `/(.*)` to `/index.html`.
- Cloudflare Pages: add a `_redirects` file with `/* /index.html 200`.
- Nginx: use `try_files $uri $uri/ /index.html;`.

If you host the app under a subpath instead of a domain root, configure Vite's `base` option in `vite.config.ts` before building.

## Deploy To Cloudflare Pages

1. Push the repository to GitHub or GitLab.
2. In Cloudflare, go to **Workers & Pages**.
3. Choose **Create application**.
4. Choose **Pages**.
5. Connect your Git provider and select this repository.
6. Use these build settings:

```text
Framework preset: Vite
Build command: bun run build
Build output directory: dist
Root directory: /
```

If Cloudflare does not automatically install Bun, set this environment variable in the Pages project settings:

```text
BUN_VERSION=latest
```

For direct links and browser refreshes on `/client` and `/admin`, create this file:

```text
public/_redirects
```

With this content:

```text
/* /index.html 200
```

Then commit and push it before deploying. Cloudflare will copy files from `public/` into the production `dist/` output during the Vite build.

## Preview The Production Build

After building, test the generated `dist/` output locally:

```powershell
bun run preview
```

Vite will print a preview URL. Use the `/client` and `/admin` routes to confirm the production build behaves as expected.

## Useful Scripts

```powershell
bun run dev
bun run build
bun run preview
bun run lint
```

## Notes

- This app is fully local and does not include backend authentication, user accounts, or server-side persistence.
- Data is scoped to the browser/device where the app is opened.
- For an event setup, open `/admin` on the bar device and `/client` on the display device. If those are different devices, they will not share data unless a backend or shared storage layer is added.
