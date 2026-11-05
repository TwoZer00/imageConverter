# Image Converter

Free, fast, no sign-up online image converter. Supports WebP, PNG, JPEG, GIF, BMP and HEIC.

🔗 [imageconverter.twozer00.dev](https://imageconverter.twozer00.dev)

## Features

- Convert between WebP, PNG, JPEG, GIF, BMP
- HEIC/HEIF support (auto-converted client-side via `libheif-js`)
- Auto-compression for free tier files over 2MB (never blocks conversion)
- Quality slider for lossy formats
- Bulk download as ZIP
- Drag & drop, paste, or browse
- Dark/light mode
- Filename templates — basic (`{name}`, `{ext}`) free, full (`{n}`, `{date}`, `{time}`) pro
- Analytics via [Umami](https://umami.is)

## Stack

- React 18 + Vite
- MUI v5
- Firebase Auth + Firestore (user data, plan state)
- Stripe (subscriptions)
- Backend: [image-converter-backend](https://github.com/TwoZer00/image-converter-backend)

## Dev

```bash
npm install
npm run dev
```

Requires a `.env` file — see `.env.example` for required variables.

In dev mode, Firebase connects to local emulators (Auth on port 9099, Firestore on port 8083).

## Plans

| | Free | Pro ($5/mo) | Power ($9/mo) |
|---|---|---|---|
| Conversions | Unlimited | Unlimited | Unlimited |
| Batch size | 3 files | Unlimited | Unlimited |
| Max file size | 2MB (auto-compress) | Unlimited | Unlimited |
| Output quality | Max 80% | 100% | 100% |
| Formats | All | All | All |
| ZIP download | ✓ | ✓ | ✓ |
| Filename templates | Basic (`{name}`, `{ext}`) | Full | Full |
| No ads | ✗ | ✓ | ✓ |
| API access | ✗ | ✗ | ✓ |

> Free users are never blocked from converting. Auto-compression kicks in when a file exceeds 2MB — the file is still converted, just compressed first.

> Guest (not signed in) and free (signed in) share the same limits. Sign-in is optional and only needed for Pro/Power checkout.

## Project Structure

```
src/
├── components/
│   ├── converter/
│   │   ├── BottomBar.jsx       # Format/quality controls, convert button, settings
│   │   ├── BulkDownload.jsx    # ZIP download for multiple converted files
│   │   ├── ConfirmDialog.jsx   # Generic confirmation dialog
│   │   ├── FileList.jsx        # Grid/list view of added files
│   │   ├── ImageCard.jsx       # Individual file card with preview and actions
│   │   ├── InputFilename.jsx   # Filename template editor
│   │   └── PreviewModal.jsx    # Full-screen image preview with prev/next
│   ├── AuthButton.jsx          # Google sign-in / user avatar menu
│   ├── CancelPlanDialog.jsx    # Confirms plan cancellation (sets 30-day grace period)
│   ├── ChangePlanDialog.jsx    # Pro ↔ Power plan switch
│   ├── GoogleAds.jsx           # AdSense wrapper
│   ├── ProCheckout.jsx         # Stripe payment form (Pro & Power plans)
│   └── UpgradeDialog.jsx       # 3-tier pricing dialog — reason-aware (batch/quality/templates)
├── hooks/
│   ├── useAuth.js              # Auth state, PLANS config, plan limits
│   └── useLocalStorage.js      # Persistent state via localStorage
├── pages/
│   └── Main.jsx                # App shell, file handling, conversion logic
├── services/
│   └── payments.js             # Stripe subscribe/cancel/change API calls
├── firebase.js                 # Firebase app init, emulator config
├── Router.jsx                  # Route config, backend ping on load
├── main.jsx                    # React entry point
└── utils.js                    # Helpers: formatting, file utils, filename templates
```

## PLANS Config (`src/hooks/useAuth.js`)

All plan data lives in a single `PLANS` object. Changing a value here reflects everywhere automatically — `UpgradeDialog`, `ProCheckout`, `Main.jsx` compression/limits all derive from it.

```js
PLANS = {
  free:  { label, price, maxBytes, maxBytesLabel, maxQuality, batchLimit, features },
  pro:   { label, price, maxBytes, maxBytesLabel, maxQuality, batchLimit, features, stripePlanId, badge, highlight },
  power: { label, price, maxBytes, maxBytesLabel, maxQuality, batchLimit, features, stripePlanId, badge }
}
```

| Field | Description |
|---|---|
| `maxBytes` | Soft file size limit in bytes for free tier — files over this are auto-compressed. `null` for paid (unlimited) |
| `maxBytesLabel` | Human-readable label shown in UI (`2MB`, `Unlimited`) |
| `maxQuality` | Max quality value (0–1) for lossy formats — `0.8` for free, `1` for paid |
| `batchLimit` | Max files per conversion batch — `3` for free, `null` for unlimited |
| `features` | `{ zip, noAds, api, fullTemplates }` — drives feature rows in plan cards |
| `stripePlanId` | Stripe price ID used in checkout — not present on free |

## Key Constants (`src/hooks/useAuth.js`)

| Constant | Value | Description |
|---|---|---|
| `FREE_MAX_BYTES` | 2MB | Derived from `PLANS.free.maxBytes` — soft limit, triggers auto-compress |
| `FREE_MAX_QUALITY` | `0.8` | Derived from `PLANS.free.maxQuality` — caps quality slider for free users |
| `FREE_BATCH_LIMIT` | `3` | Derived from `PLANS.free.batchLimit` — max files per conversion batch |

## Limit Enforcement

### Frontend (UX pre-checks)
- **Free/Guest**: batch capped at `PLANS.free.batchLimit` (3) — excess files are queued, not rejected
- **Free/Guest**: quality slider capped at `PLANS.free.maxQuality` (80%)
- **Free/Guest**: files over `PLANS.free.maxBytes` (2MB) are auto-compressed before conversion
- **Free/Guest**: only basic filename templates available (`{name}`, `{ext}`)
- **Pro/Power**: no batch cap, no quality cap, no file size cap, full filename templates

> No conversion is ever hard-blocked on the frontend. Limits degrade the experience, not prevent it.

### Backend (hard enforcement)
- `RateLimitFilter` — 10 req/min per IP (anti-abuse, applies to all tiers)
- File size validation still exists on the backend as a safety net, but set generously for paid users
- Pro/Power plan verified via Firebase ID token → Firestore `users/{uid}.plan`

### Request Pipeline
```
Request
  → CorsFilter       (@Order 0) — CORS headers on all responses including filter-level
  → RateLimitFilter  (@Order 1) — 10 req/min per IP (anti-abuse)
  → ConverterController         — file validation, conversion
```

## UpgradeDialog States

| Trigger | Title | Context |
|---|---|---|
| Any user, manual upgrade click | "Upgrade your plan" | Shows Pro & Power cards |
| Free user hits batch limit | "Convert more at once" | Highlights batch size perk |
| Free user hits quality cap | "Get full quality" | Highlights quality perk |
| Free user hits template limit | "Unlock filename templates" | Highlights templates perk |

## Environment Variables

### Frontend (`.env`)
```
VITE_APP_NAME=imageConverter
VITE_API_URL=http://localhost:8081
VITE_STRIPE_PUBLISHABLE_KEY=pk_live_...
VITE_PRO_PLAN_ID=price_...
VITE_POWER_PLAN_ID=price_...

VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
VITE_FIREBASE_MEASUREMENT_ID=
```

### Backend (`application.yml` / env vars)
```
PORT=8081
GATEWAY_URL=http://localhost:8080
GATEWAY_API_KEY=rk_live_...
CORS_ALLOWED_ORIGIN=https://imageconverter.twozer00.dev   # * in dev
FIREBASE_PROJECT_ID=sideprojects-5eb57
GOOGLE_APPLICATION_CREDENTIALS=/path/to/serviceAccountKey.json
```

> `GOOGLE_APPLICATION_CREDENTIALS` must point to a Firebase service account key JSON. Download from Firebase Console → Project Settings → Service Accounts → Generate new private key.

## Firestore Schema

### `users/{uid}`
| Field | Type | Description |
|---|---|---|
| `email` | string | User email |
| `name` | string | Display name |
| `plan` | string | `'free'` \| `'pro'` \| `'power'` |
| `isPro` | boolean | Legacy field — derived as `plan === 'pro' \|\| plan === 'power'` |
| `stripeCustomerId` | string | Stripe customer ID |
| `stripeSubscriptionId` | string | Active subscription ID |
| `proExpiresAt` | string \| null | ISO date — set on cancellation for 30-day grace period, null while active |
| `lastPlan` | string | Previous plan — used to restore access during grace period |
| `createdAt` | string | ISO date of first sign-in |

## Monetization Roadmap

### ~~Phase 1 — Usage Tracking~~
~~Per-user daily conversion tracking via Firestore.~~ Removed — free users are never blocked from converting.

### ✅ Phase 2 — Ads
Google AdSense with 2 placements (left/right sidebar on desktop, top banner on mobile). Free tier only.

### ✅ Phase 3 — Freemium
- Google OAuth via Firebase Auth
- Stripe subscriptions (Pro + Power plans)
- Soft limits for free tier: batch size (3), quality cap (80%), auto-compression (2MB), basic filename templates
- Paid tiers unlock: unlimited batch, 100% quality, unlimited file size, full filename templates, no ads
- Single `PLANS` config as source of truth for all plan data
- No hard conversion blocks — free users can always convert

### ✅ Phase 4 — API Access *(Power plan)*
- API key management via `ApiKeyDialog`
- Power plan users can generate and manage API keys
- API access gated by Firebase ID token → Firestore `users/{uid}.plan`
