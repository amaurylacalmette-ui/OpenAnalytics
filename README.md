# OpenAnalytics

Web analytics without the surveillance. An alternative to Google Analytics that gives
you the numbers you actually need — visitors, traffic sources, conversions — in one fast,
cookieless dashboard.

## Features

- **Pageviews & visitors** — unique visitors, pageviews, sessions, bounce rate, visit duration, with automatic comparison to the previous period
- **Realtime view** — current visitors, per-minute traffic, top pages/sources/countries right now
- **Traffic sources** — referrer classification (Google, Twitter/X, Reddit, ...), UTM source/medium/campaign breakdowns, bounce rate & duration per source
- **Content** — top pages, entry pages, exit pages
- **Location** — countries and cities
- **Devices** — browser, OS, device type, screen size
- **Custom events** — fire events with one line of JS or a `data-oana-event` attribute
- **Goals** — conversion tracking on custom events or page visits
- **Click-to-filter** — click any row to filter the entire dashboard; combine with cross-filters
- **CSV export** — download your timeseries anytime
- **Cookieless** — no cookies, no personal data, no consent banner needed for basic analytics; ~1 KB tracking script

## Quick start

Requirements: [Bun](https://bun.sh) 1.x (or Node 20+ with npm).

```bash
git clone https://github.com/your-username/openanalytics.git
cd openanalytics
bun install

# configure the database location
cp .env.example .env

# create the SQLite database
bun run db:push

# start the dev server
bun run dev
```

Open http://localhost:3000, create an account, and add your first website.

Production:

```bash
bun run build
bun run start
```

## Adding a website

1. Sign in and enter your domain (e.g. `example.com`).
2. Paste the snippet into the `<head>` of every page:

```html
<script async defer src="https://your-analytics-host/oana.js" data-domain="example.com"></script>
```

`your-analytics-host` is where this instance is served — the dashboard shows the snippet
with the correct URL pre-filled.

### Custom events

```js
window.oana('Signed Up');
```

or declaratively:

```html
<button data-oana-event="Signed Up">Get started</button>
```

### Goals

Create goals in **Settings → Conversion goals**. A goal converts when a custom event
fires or a page matching a path prefix is visited.

## Docker

```bash
docker build -t openanalytics .
docker run -p 3000:3000 -v openanalytics-data:/app/db openanalytics
```

The SQLite database is stored in `/app/db` inside the container — mount a volume to
persist it across restarts.

## Configuration

| Variable       | Description                                          | Default                |
| -------------- | ---------------------------------------------------- | ---------------------- |
| `DATABASE_URL` | SQLite file path (relative paths resolve from `prisma/`) | `file:../db/custom.db` |

## Scripts

| Command             | Description                     |
| ------------------- | ------------------------------- |
| `bun run dev`       | Start the dev server            |
| `bun run build`     | Production build                |
| `bun run start`     | Run the production build        |
| `bun run db:push`   | Create/update the SQLite schema |
| `bun run db:generate` | Generate the Prisma client    |
| `bun run lint`      | ESLint                          |

## Tech stack

- [Next.js](https://nextjs.org) (App Router) + React + TypeScript
- [Tailwind CSS](https://tailwindcss.com) + shadcn/ui-style components
- [Prisma](https://prisma.io) + SQLite
- [Recharts](https://recharts.org) for the timeseries chart

## License

[MIT](LICENSE)
