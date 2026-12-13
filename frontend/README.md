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

The current interface uses realistic mock data and client-side interactions. Replace the mock data in `src/App.tsx` with your authentication, database, file-upload, and AI API clients. Store secrets only in server-side environment variables; never expose private API keys in this frontend.
