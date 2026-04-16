# Beursfuif

Local-first drink stock market app for bars. Prices rise when drinks are bought and decay over time when demand cools down.

## Stack

- React 19 + TypeScript
- Bun + Vite
- Tailwind CSS
- shadcn-style UI components
- Recharts for price graphs
- localStorage for persistence

## Features

- Admin screen to add/remove drinks and set base prices
- Dynamic pricing engine:
  - Purchase bump (default +8%)
  - Time decay toward base price
  - Min/max clamp (default 60% to 180% of base)
- Client screen with live prices and trend chart per selected drink
- Local persistence and cross-tab sync via storage events

## Run

1. Install dependencies:
   `C:\Users\senne\.bun\bin\bun.exe install`
2. Start development server:
   `C:\Users\senne\.bun\bin\bun.exe run dev`
3. Build for production:
   `C:\Users\senne\.bun\bin\bun.exe run build`

## Notes

- This version is fully local and does not include backend/auth.
- Admin and Client are separate routes in one app:
  - `/admin`
  - `/client`
