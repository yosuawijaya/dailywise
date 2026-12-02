# Dailywise

Local-first personal wallet and uncertainty-aware budgeting companion.

Dailywise helps you track lifetime income and expenses in one personal wallet while calculating a **safe daily spending allowance** based on your remaining balance, upcoming fixed bills, uncertain estimated expenses (min / expected / max), and emergency reserve.

All data stays privately in your browser's IndexedDB (`DailywiseDB`) with full offline support via Service Worker.

## Features

- **Apple Wallet-inspired Card Stack:** Visual budget cards with local optimized backgrounds (`public/cards/`), available balance, currency, and safe daily allowance.
- **Lifetime Personal Wallet:** Track both **Income** and **Expenses** across months and years without auto-erasing history, with date-range filtering (`All Time`, `This Month`, `Last Month`, `This Year`, `Custom`).
- **Uncertainty-Aware Engine:** Low, Expected, and High scenario calculations, active spending weekdays, and emergency reserve protection in exact integer minor units.
- **Financial Statements (PDF):** Export A4 **Income Statement** and **Statement of Financial Position (Balance Sheet)** for Yearly, Monthly, or All-Time periods directly via browser print-to-PDF.
- **Data Portability & Privacy:** Full JSON backup/restore with schema validation, CSV transaction export, and isolated reversible Presentation Demo Data (`/?demo=1` or **Settings**).
- **Offline PWA:** Installable web app with Service Worker caching (`public/sw.js`).

## Tech Stack

- **Framework:** Next.js 16 (App Router), React 19, TypeScript (strict)
- **Styling & UI:** Tailwind CSS v4, Framer Motion, Lucide React, Recharts
- **Storage:** IndexedDB via Dexie 4 & `dexie-react-hooks`
- **Testing:** Vitest + `fake-indexeddb`

## Getting Started

```bash
npm ci
npm run dev
```

Open `http://localhost:3000`.

### Quality Checks

```bash
npx tsc --noEmit
npm run lint
npm test
npm run build
```

## Project Documentation

- [AGENTS.md](./AGENTS.md) — Agent instructions and conventions
- [docs/AI_CONTEXT.md](./docs/AI_CONTEXT.md) — Architecture & file map
- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) — Layer & data-flow details
- [docs/DATABASE.md](./docs/DATABASE.md) — IndexedDB schema & mutation rules
- [docs/DESIGN_SYSTEM.md](./docs/DESIGN_SYSTEM.md) — Design tokens & UI standards
- [docs/PROGRESS.md](./docs/PROGRESS.md) — Implementation log
