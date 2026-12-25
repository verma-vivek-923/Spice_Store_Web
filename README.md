# Spice_store

Single-vendor spice store with a React/Vite frontend and an Express/MongoDB backend. The frontend serves the customer store and administrator interface from the same origin.

## Structure

- `frontend/`: customer and admin applications, shared entry point and Vite configuration.
- `backend/`: existing API, models, routes, seed script and tests.
- `shared/`: shared package and constants.
- `docs/`: API and project documentation.

## Local setup

Install Node.js and MongoDB. Copy `backend/.env.example` to `backend/.env` and set the required values. The backend uses a MongoDB replica set for transactional checkout. To create development sample data, set `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` and run `npm run seed` explicitly; this is never run automatically.

```bash
npm install
npm run dev
```

- Customer: http://localhost:5173/
- Admin: http://localhost:5173/admin
- API: http://localhost:5000/api/v1

The Vite development proxy forwards `/api` to port 5000. Frontend configuration belongs in `frontend/.env` (see `frontend/.env.example`); set `VITE_API_BASE_URL` only if another API origin is required. Vite variables are exposed to the browser, so never put secrets in them. Backend configuration belongs in `backend/.env` and is loaded regardless of the working directory. Do not commit secrets.

Use `npm run dev:frontend`, `npm run dev:backend`, `npm run build`, `npm test`, and `npm run lint` from the root. See `docs/openapi.yaml` for the API starter specification.

In development, use the Agentation toolbar in the bottom-right corner of the storefront or admin to select components, add notes, and copy the audit feedback. The toolbar is excluded from production builds.

The homepage Process section shows three silent clips made from AI-generated images when developing without a configured process video. Set a direct HTTPS video URL in **Admin → Settings → Homepage content** to replace the previews. Production shows the section only when a video is configured.

The homepage fills empty sections with labeled samples in Vite development mode. Sample products, contact details, review cards, and document cards are display-only and are never saved or linked to checkout, messages, or downloads. Production builds show laboratory reports and certificates only when enabled in Admin → Settings and eligible published documents exist. Reviews appear when published testimonials or configured review links are available. Under **Admin → Settings → Homepage content**, add the public mobile number, WhatsApp number, and email for Contact Us. Enter both numbers with a leading `+` and country code, with no spaces. You can also set a direct HTTPS process video URL there.

The original implementation has incomplete features and requires further integration and security testing before production. Online payment, guest tracking email, media uploads and several administrative workflows are not complete. No live services are activated by this project.
