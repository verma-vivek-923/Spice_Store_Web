# Spice_store

Single-vendor spice store with a React/Vite frontend and an Express/MongoDB backend. The frontend serves the customer store and administrator interface from the same origin.

## Structure

- `frontend/`: customer and admin applications, shared entry point and Vite configuration.
- `backend/`: existing API, models, routes, seed script and tests.
- `shared/`: shared package and constants.
- `docs/`: API and project documentation.

## Local setup

Install Node.js and MongoDB. Copy `backend/.env.example` to `backend/.env` and set the required values. For local catalogue and admin development on standalone MongoDB, use `NODE_ENV=development` and `MONGODB_URI=mongodb://127.0.0.1:27017/spice_store` without a replica set parameter. Checkout and order dispatch remain disabled in that setup. Production and full commerce development require a replica set or sharded cluster. To enable transactional workflows locally, configure your existing MongoDB service as a single-node replica set named `rs0` (do not start a second `mongod` against the same data directory):

1. Add this to the service's `mongod.cfg`, then restart the MongoDB service:

   ```yaml
   replication:
     replSetName: rs0
   ```

2. Run `mongosh` and initialize the set once:

   ```javascript
   rs.initiate({ _id: 'rs0', members: [{ _id: 0, host: '127.0.0.1:27017' }] })
   rs.status()
   ```

   Confirm the member reaches `PRIMARY`. Set `MONGODB_URI` in `backend/.env` to `mongodb://127.0.0.1:27017/spice_store?replicaSet=rs0`; existing `.env` files are not overwritten when the example changes.

To create development sample data, set `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` and run `npm run seed` explicitly; this is never run automatically.

```bash
npm install
npm run dev
```

- Customer: http://localhost:5173/
- Admin: http://localhost:5173/admin
- API: http://localhost:5000/api/v1

Use `VITE_API_BASE_URL=/api/v1` in `frontend/.env` and Vercel. Vite forwards `/api` to `VITE_DEV_PROXY_TARGET` (default `http://localhost:5000`); set it to `https://spice-store-web.onrender.com` to use the Render backend locally. The Vercel configuration forwards `/api/v1` to Render before the SPA fallback, keeping browser requests and session cookies same-origin. Update that deployment rewrite if the backend host changes. Render's `ALLOWED_ORIGINS` must list exact browser origins, for example `http://localhost:5173,http://127.0.0.1:5173,https://spice-store-web-peach.vercel.app`. Add any other legitimate frontend origins explicitly; wildcards and URL paths are not accepted. Vite variables are exposed to the browser, so never put secrets in them. Backend configuration belongs in `backend/.env` and is loaded regardless of the working directory. Do not commit secrets.

Use `npm run dev:frontend`, `npm run dev:backend`, `npm run build`, `npm test`, and `npm run lint` from the root. See `docs/openapi.yaml` for the API starter specification.

In development, use the Agentation toolbar in the bottom-right corner of the storefront or admin to select components, add notes, and copy the audit feedback. The toolbar is excluded from production builds.

The homepage Process section shows three silent clips made from AI-generated images when developing without a configured process video. Set a direct HTTPS video URL in **Admin → Settings → Homepage content** to replace the previews. Production shows the section only when a video is configured.

The homepage fills empty sections with labeled samples in Vite development mode. Sample products, contact details, review cards, and document cards are display-only and are never saved or linked to checkout, messages, or downloads. Production builds show laboratory reports and certificates only when enabled in Admin → Settings and eligible published documents exist. Reviews appear when published testimonials or configured review links are available. Under **Admin → Settings → Homepage content**, add the public mobile number, WhatsApp number, and email for Contact Us. Enter both numbers with a leading `+` and country code, with no spaces. You can also set a direct HTTPS process video URL there.

The original implementation has incomplete features and requires further integration and security testing before production. Online payment, guest tracking email, media uploads and several administrative workflows are not complete. No live services are activated by this project.
