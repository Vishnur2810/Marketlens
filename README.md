# MarketLens

MarketLens is a competitor and market research tool for BASIXERA TECH. It stores competitors, services, technologies, research notes, and opportunities in PostgreSQL through Prisma. Every chart, metric, comparison matrix, filtered list, and CSV or PDF export comes from live database queries.

## Interface Preview

### Dashboard (Light Mode)
![MarketLens Dashboard Light](docs/screenshots/dashboard-light.png)

### Dashboard (Umber Mode)
![MarketLens Dashboard Umber](docs/screenshots/dashboard-umber.png)

### Dashboard (Obsidian Dark Mode)
![MarketLens Dashboard Dark](docs/screenshots/dashboard-dark.png)

### Competitor Profile & Categories (Dark Mode)
![Competitor Detail](docs/screenshots/competitor-detail-dark.png)
![Categories & Trends](docs/screenshots/categories-dark.png)

## Features

- Competitor profiles (`/competitors`, `/competitors/:id`). Create, edit, and delete competitors. Filter by keyword, industry, service category, technology, and data source on the backend with URL query sync and server pagination.
- Live website analysis (`POST /api/analyze-website`, `POST /api/extract-metadata`). Fetch public HTTP or HTTPS pages, extract titles, meta descriptions, and headings, detect matching services and technologies from the PostgreSQL catalog, and calculate overlap with BASIXERA TECH's four core services.
- Side-by-side comparison (`/compare`). Compare two to five competitors at once. See shared services, unique services, shared technologies, linked research note counts, and catalog gaps. Export the comparison as CSV or PDF.
- Research workspace (`/research`). Store findings, analyst observations, validated source URLs, and research dates. Filter by competitor, industry, service category, trend tag, and date range.
- Categories and trends (`/categories`). Add or delete industries, service categories, technologies, and trend tags. Each card shows live database counts and links to pre-filtered views.
- Opportunity register (`/opportunities`). Track market gaps and proposed services for BASIXERA TECH. Each opportunity must link to at least one supporting research note. Filter by priority and status.
- Analytics dashboard (`/dashboard`). View KPI cards and Recharts graphs for industry distribution, top services, and top technologies. Prisma `count` and `groupBy` queries compute every value.
- Selective report builder (`/reports`). Pick specific competitors, research notes, and opportunities, inspect a live preview, and export RFC 4180 CSV or PDF reports.
- Real and sample data modes. Run `npm run seed:real` to load five verified companies (CONTUS Tech, Simform, Netguru, thoughtbot, and MindInventory) with live website analysis. Run `npx prisma db seed` if you want labeled sample data where every seeded row carries `isSampleData: true` and a Sample Data badge.

## Architecture decisions

### Node fetch and cheerio for metadata extraction

MarketLens parses HTML inside the Express server using Node native `fetch` and `cheerio` instead of a separate Python and BeautifulSoup service. This keeps the backend in one deployable Render service with no cross-service HTTP calls or second runtime container.

### Safe public website fetching

`server/src/services/metadataExtractor.ts` enforces five safeguards on every outbound request:

- Protocol and URL checks. Only `http:` and `https:` URLs without embedded credentials are allowed. Local hostnames (`localhost`, `*.local`, `*.internal`) are rejected.
- DNS and IP filtering. Every hostname is resolved with `dns.lookup(..., { all: true })`. Requests to IPv4 and IPv6 private, loopback, link-local, CGNAT, multicast, or reserved ranges (`0.0.0.0/8`, `10.0.0.0/8`, `100.64.0.0/10`, `127.0.0.0/8`, `169.254.0.0/16`, `172.16.0.0/12`, `192.168.0.0/16`, `::1`, `fc00::/7`, `fe80::/10`, and `::ffff:*`) are blocked.
- Redirect checks. Redirects run manually up to five hops. Each hop repeats URL, DNS, and IP validation so a public domain cannot redirect to an internal address.
- Resource caps. Each request has an 8-second `AbortController` timeout, a 2 MB streaming body limit, a `text/html` content-type check, and a 20 requests per minute IP rate limit.
- No bypass behavior. MarketLens does not bypass logins, paywalls, or CAPTCHAs. HTTP 401, 403, 404, and 429 responses return clear error messages while letting the user save the competitor manually.

### Relational database schema

- `CompetitorService`, `CompetitorTechnology`, and `OpportunityResearchNote` are explicit join tables with `onDelete: Cascade`.
- `Competitor.industryId` uses `onDelete: Restrict` so deleting an industry with active competitors returns HTTP 409 instead of leaving orphaned records.
- Optional foreign keys on `ResearchNote` and `Opportunity` use `onDelete: SetNull` so deleting a competitor or tag keeps historical notes intact.
- Indexes on `name`, `industryId`, `researchDate`, `priority`, `status`, and `isSampleData` support filtered queries and dashboard aggregations.

## Local setup

### Prerequisites

- Node.js 18.20 or newer (Node 20 LTS recommended)
- PostgreSQL 14 or newer

### Backend setup

```bash
cd server
cp .env.example .env
# Edit DATABASE_URL in server/.env to match your PostgreSQL credentials

npm install
npx prisma generate
npx prisma migrate dev

# Load labeled internship examples into a dedicated demo database
npm run prisma:seed

npm run dev
```

The API listens on `http://localhost:4000`. Open `http://localhost:4000/api/health` to confirm PostgreSQL connectivity.

### Frontend setup

```bash
cd client
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api` requests to `http://localhost:4000`.

## API endpoints

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Check API status and PostgreSQL connection |
| `GET` | `/api/dashboard` | Return live KPI counts, chart distributions, and recent records |
| `GET` | `/api/categories/summary` | Return all industries, services, technologies, and trends with counts |
| `GET/POST/PATCH/DELETE` | `/api/industries`, `/api/services`, `/api/technologies`, `/api/trends` | Manage taxonomy items and view linked records (`/:id`) |
| `GET/POST/PUT/DELETE` | `/api/competitors`, `/api/competitors/:id` | Manage competitors with backend search, filters, and pagination |
| `POST` | `/api/extract-metadata` | Extract public page title, meta description, Open Graph tags, and canonical URL |
| `POST` | `/api/analyze-website` | Fetch public HTML, detect services and technologies, and score BASIXERA TECH overlap |
| `DELETE` | `/api/sample-data` | Delete all labeled sample competitors, notes, and opportunities |
| `GET` | `/api/compare?ids=id1,id2,...` | Build a side-by-side matrix and gap summary for two to five competitors |
| `GET/POST/PUT/DELETE` | `/api/research`, `/api/research/:id` | Manage research notes with category and date-range filters |
| `GET/POST/PUT/DELETE` | `/api/opportunities`, `/api/opportunities/:id` | Manage opportunities linked to one or more research notes |
| `POST` | `/api/reports/preview` | Return a structured preview for selected record IDs |
| `POST` | `/api/reports/export/csv` | Download an RFC 4180 CSV file for selected record IDs |
| `POST` | `/api/reports/export/pdf` | Download a PDF report built with `pdfkit` for selected record IDs |

## Automated tests

```bash
cd server

# Unit tests for SSRF IP blocking, HTML parsing, and HTTP error handling
npm test

# Full suite including live PostgreSQL integration tests
npm run test:all
```

## Deployment

### Render (backend and PostgreSQL)

1. Push the repository to GitHub or GitLab.
2. In Render, select New, then Blueprint, and choose the repository. Render reads `render.yaml` from the root directory.
3. Render creates the `marketlens-db` PostgreSQL database and the `marketlens-api` web service from `server/`. The build runs `npm ci && npx prisma generate && npm run build`, and startup runs `npx prisma migrate deploy && npm start`.
4. Set `CORS_ORIGIN` on `marketlens-api` to your Vercel URL, such as `https://marketlens.vercel.app`.
5. Run `npm run seed:real` once in the Render shell if you want the initial real companies loaded.

### Vercel (frontend)

1. Import the repository in Vercel and set the root directory to `client`.
2. Select Vite as the framework preset (`npm run build`, output directory `dist`).
3. Set `VITE_API_BASE_URL` to your Render backend URL, such as `https://marketlens-api.onrender.com`.
4. `client/vercel.json` rewrites all routes to `index.html` so direct links to `/dashboard`, `/competitors/:id`, and `/compare` load properly.

## Online assignment 03 walkthrough

Use a dedicated demo database. Reseeding replaces sample records. Run the integration tests only on a disposable database.

1. Open the dashboard and note the competitor count. Add a fictional company and select its industry, services and technologies. Refresh to show persistence.
2. Preview metadata from https://example.org and show the validation message for an invalid URL.
3. Compare two sample companies. Point out one shared service or difference in technology coverage.
4. Save a dated research note with a source link. Create an opportunity linked to it and reopen the opportunity to show its evidence.
5. Filter the research by date, select a subset and compare the downloaded CSV with the selection.

The database links opportunities to supporting notes so reviewers can trace each proposal to its evidence. Metadata extraction is separate from manual entry so a blocked website need not prevent research.
