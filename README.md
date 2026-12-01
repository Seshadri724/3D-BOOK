# The Alphabet — Production 3D Book Page

An interactive 3D editorial study where the 26 letters of the alphabet (A–Z) stand as extruded serif pillars upon a seeded rag-paper slab. Built with Vite, strict TypeScript, Three.js (`0.187.0`), and `opentype.js` (`2.0.0`) with zero runtime third-party requests.

## Quick Start

```bash
npm install
npm run dev
```

## Verification & Quality Gates

```bash
npm run lint
npm run typecheck
npm run test
npm run build
npm run size
npm run test:e2e
npm run test:visual
npm run lhci
```

## Deployment

Static output is emitted to `dist/` with immutable cache headers configured for Cloudflare Pages / Netlify (`public/_headers`) and Vercel (`vercel.json`).
