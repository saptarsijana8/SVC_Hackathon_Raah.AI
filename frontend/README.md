# Raah.AI Frontend

Responsive React frontend for Raah.AI, an AI-powered education and career intelligence platform.

## Requirements

- Node.js 20 or newer
- pnpm 9 or newer

## Run locally

```bash
pnpm install
pnpm dev
```

## Production build

```bash
pnpm build
pnpm preview
```

The production output is written to `dist/`.

## Backend integration

The interface talks to the Express API through `src/services/api.ts` (cookie sessions with CSRF header). There is no mock data. Store secrets only in server-side environment variables; never expose private API keys in this frontend.
