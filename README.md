# Teambridge App Template

A starter template for building external apps that integrate with Teambridge.

Deploy it to Vercel with the button that fits the app (see [Deployment](#deployment)):

**For one account**, without a database. The app finds its collections and fields by the ids pinned in `app/schema.ts`, or by name.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fteamzira%2Fapp-template&env=TB_CLIENT_ID,TB_CLIENT_SECRET,TB_WEBHOOK_SECRET,APP_SLUG,NPM_TOKEN&envDescription=The%20first%20four%20come%20from%20the%20app%27s%20page%20in%20the%20Teambridge%20Dev%20Portal%3A%20client%20ID,%20client%20secret,%20webhook%20secret%20and%20slug.%20NPM_TOKEN%20is%20a%20GitHub%20token%20with%20read%3Apackages%20for%20the%20teamzira%20org,%20to%20install%20Alloy.&envLink=https%3A%2F%2Fgithub.com%2Fteamzira%2Fapp-template%23deployment)

**For several accounts**, with a Neon database. Each account's admin chooses its collections and fields in Settings, and the database keeps the choice.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fteamzira%2Fapp-template&env=TB_CLIENT_ID,TB_CLIENT_SECRET,TB_WEBHOOK_SECRET,APP_SLUG,NPM_TOKEN&envDescription=The%20first%20four%20come%20from%20the%20app%27s%20page%20in%20the%20Teambridge%20Dev%20Portal%3A%20client%20ID,%20client%20secret,%20webhook%20secret%20and%20slug.%20NPM_TOKEN%20is%20a%20GitHub%20token%20with%20read%3Apackages%20for%20the%20teamzira%20org,%20to%20install%20Alloy.&envLink=https%3A%2F%2Fgithub.com%2Fteamzira%2Fapp-template%23deployment&products=%5B%7B%22type%22%3A%22integration%22%2C%22integrationSlug%22%3A%22neon%22%2C%22productSlug%22%3A%22neon%22%2C%22protocol%22%3A%22storage%22%7D%5D)

## Alloy app shell

Apps use **Alloy** (`@teamzira/alloy`, the Teambridge design system) inside a standard app shell
(`components/app-shell/`). Layout rules live in the `teambridge-app-shell` skill
(`.claude/skills/teambridge-app-shell/`); the nav style, sections and accent colour, or a branded
look, in `app/app-config.ts`.

Alloy is published privately to GitHub Packages, so installs need **`NPM_TOKEN`**, a GitHub token
with `read:packages` for the `teamzira` org, in the environment (`.npmrc` reads it). Set it locally
before `yarn install`, and in the Vercel project's environment variables alongside the four app
secrets. A few Alloy components (stat cards, segmented controls) import SCSS, which is why
`sass` is a dev dependency here.

Working examples live on the `samples/*` branches, all built on this shell:

| Branch | App | Nav |
| --- | --- | --- |
| `samples/timesheet` | Timesheet | none: one page |
| `samples/client-portal` | Client portal | tabs, pink accent |
| `samples/job-orders` | Job orders | tabs, purple accent |
| `samples/scheduling` | Scheduling | sidebar with a folder, a full-width calendar page and a side panel |
| `samples/staffing` | Staffing workspace | sidebar with a folder, green accent |
| `samples/branded` | Branded workspace (concept on sample data) | sidebar, `brand`: the brand colour in a band behind each title |

`samples/preview` builds all of them into one static page on sample rows, with no account.

To put a sample on an account: create the app in Teambridge (Settings → Internal → App
Management) as single-account for that account, deploy its branch to Vercel with the app's client
ID, client secret, webhook secret, slug and `NPM_TOKEN`, then install it from the App Library.

## Getting Started

### 1. Clone and Install

```bash
git clone https://github.com/teambridge/teambridge-app-template.git my-app
cd my-app
export NPM_TOKEN=<GitHub token with read:packages for teamzira>   # Alloy installs from GitHub Packages
yarn install
```

### 2. Configure Environment

Copy the example environment file:

```bash
cp .env.example .env.local
```

Edit `.env.local` with your settings:

```bash
# Webhook secret (from app registration in Teambridge)
TB_WEBHOOK_SECRET=your-webhook-secret

# OAuth2 credentials (from app registration in Teambridge)
TB_CLIENT_ID=your-client-id
TB_CLIENT_SECRET=your-client-secret

# Dev mode settings
TB_DEV_MODE=true
TB_DEV_ACCOUNT_ID=your-account-id
# Your record id in that account's Users collection (the rid in the address bar when your record is open)
TB_DEV_USER_ID=your-users-record-id
TB_DEV_USER_EMAIL=you@company.com
TB_DEV_USER_NAME=Your Name
```

### 3. Run Development Server

```bash
yarn dev
```

Open [http://localhost:3000](http://localhost:3000) to see the template.

What's rendered is **example code** — a demo shifts dashboard built on the design system. When you're ready to start building, replace the contents of `app/page.tsx` (and remove `app/create-shift-modal.tsx` / `app/actions.ts`). See [`AGENTS.md`](./AGENTS.md) for the design rules and primitives to build with.

## Design System

Pages are built from **Alloy** components (`@teamzira/alloy`) inside the app shell; see [Alloy app shell](#alloy-app-shell). The local Alloy tokens and shadcn/ui primitives below style the setup page and anything Alloy doesn't cover yet.

- **`app/globals.css`** defines the full Alloy palette (Layer 1) and semantic tokens (Layer 2), then exposes them as Tailwind utilities. shadcn-compatible aliases (`bg-background`, `bg-primary`, `text-muted-foreground`, etc.) auto-flip with the `.dark` class on `<html>`.
- **`components/ui/`** ships with 22 pre-installed shadcn primitives (button, card, dialog, table, tabs, alert, badge, etc.) — already themed to Alloy. They're owned by your repo, edit freely.
- **Tailwind utilities resolve to Alloy values automatically.** `bg-blue-500` is Alloy blue 500. `rounded-md` is Alloy's 8px. v0-generated code lands on-brand without v0 knowing about Alloy.
- **`AGENTS.md`** at the repo root captures the design rules — color and radius conventions, when to use which tokens, common mistakes. Both v0 and Claude Code read it to bias generation toward the design system.

To add more primitives:

```bash
npx shadcn@latest add <name>
```

## Project Structure

```
├── app/
│   ├── layout.tsx              # Root layout with TBProvider and the section nav
│   ├── nav.tsx                 # Section nav: Home, and Settings at the foot
│   ├── page.tsx                # ⚠ Example demo — replace contents when starting a real app
│   ├── loading.tsx             # Skeleton shown while the page loads
│   ├── create-shift-modal.tsx  # ⚠ Example — delete or replace
│   ├── actions.ts              # ⚠ Example — delete or replace
│   ├── schema.ts               # ⚠ Example — your app's collections and fields
│   ├── setup/                  # Setup / Settings page (generic over schema.ts)
│   │   ├── page.tsx            #   pickers per collection and field
│   │   ├── setup-form.tsx      #   the form (client component)
│   │   ├── actions.ts          #   saveSetup: validate, store, redirect
│   │   └── loading.tsx
│   ├── globals.css             # Alloy design tokens + Tailwind theme bridge
│   └── api/
│       ├── setup/fields/
│       │   └── route.ts        # Fields of a collection, for the setup form
│       └── teambridge/
│           ├── install/
│           │   └── route.ts    # Installation webhook (returns setupPath when needed)
│           └── uninstall/
│               └── route.ts    # Uninstallation webhook (drops the account's config)
├── components/
│   ├── setup-notice.tsx        # Notice for optional slots an account hasn't set (every page renders it)
│   └── ui/                     # shadcn primitives, themed to Alloy
├── lib/
│   ├── teambridge/             # Teambridge integration
│   │   ├── index.ts            # Main exports
│   │   ├── types.ts            # TypeScript types
│   │   ├── middleware.ts       # Request validation (used by proxy.ts)
│   │   ├── context/            # TBProvider and hooks
│   │   ├── client/             # API client
│   │   ├── schema.ts           # Schema resolution (+ per-account bindings) + write encoding
│   │   ├── config-store.ts     # Per-account config store: Postgres (Neon) when DATABASE_URL is set, else memory
│   │   ├── setup.ts            # requireSetup() gate + resolveAccountSchema()
│   │   ├── lookup.ts           # lookupNames(): display names for linked records, cached per account
│   │   ├── router/             # URL sync + record detail panel helpers
│   │   └── handlers/           # Lifecycle handlers
│   └── utils.ts                # cn() helper
├── proxy.ts                    # Next.js proxy (formerly middleware.ts)
├── components.json             # shadcn configuration
├── AGENTS.md                   # Design system rules for AI agents and humans
├── .env.example                # Environment template
└── .env.local                  # Local config (gitignored)
```

## Authentication

The Teambridge API uses **OAuth2 Client Credentials flow** for authentication. The `TBClient` handles token management automatically:

1. Requests an access token from Auth0 using your client credentials
2. Caches the token until it expires
3. Automatically refreshes when needed

One set of credentials serves every account the app is installed on. Installing the app on an account (Settings → App Library) is what grants the app's client access to it, so each request names its account with the `X-Account-Id` header. `getTBClient()` sets that from the request context; see [`AGENTS.md`](./AGENTS.md) → "One deployment, many accounts".

### Token Endpoint

```
https://teambridge.us.auth0.com/oauth/token
```

## Usage

### Getting Context (Server Components)

```tsx
import { getTBContext } from '@/lib/teambridge';

export default async function Page() {
  const { accountId, user } = await getTBContext();
  return <div>Welcome, {user.name}!</div>;
}
```

### Getting Context (Client Components)

```tsx
'use client';
import { useTBContext } from '@/lib/teambridge';

function MyComponent() {
  const { accountId, user } = useTBContext();
  return <div>Account: {accountId}</div>;
}
```

`userId` (and `user.id`) is the signed-in person's record id in the account's Users collection, the id link-to-user fields hold. On the server, their record is `getTBClient(ctx).collections.records.get(usersCollectionId, ctx.userId)`; see [`AGENTS.md`](./AGENTS.md) → "The signed-in person".

### Using the API Client

> **Always use the Unified Collections API** ([docs](https://docs.teambridge.com/#tag/Collections-(Unified-API))). All app data — shifts, users, jobs, placements, etc. — lives in collections.

#### The collections workflow

Three calls cover almost everything:

1. **Find the collection.** `client.collections.list()` returns every collection with its UUID.
2. **Discover field IDs.** Each collection has fields with UUID IDs: `client.collections.getFields(collectionId)`.
3. **Read or write records using field IDs.** Records are keyed by field ID — not field name — both on read and on write.

Apps don't look things up by name per request. They declare the collections and fields they use in `app/schema.ts`; on first contact with an account the template guesses each one by name and saves the ids, an admin corrects anything on the setup page, and `requireSetup()` hands the code resolved `Field` objects (see "Setup and settings"). The walk-through below is the raw API, for exploring an account.

#### Example: list shifts

```tsx
import { getTBClient, getTBContext } from '@/lib/teambridge';

// The context carries the account (and the current user) the request is for.
const ctx = await getTBContext();
const client = getTBClient(ctx);

// 1. Find the Shifts collection
const collections = await client.collections.list();
const shiftsCollection = collections.find((c) => c.name === 'Shifts');
if (!shiftsCollection) throw new Error('Shifts collection not found');

// 2. Get fields and look up the IDs you need
const fields = await client.collections.getFields(shiftsCollection.id);
const startField = fields.find((f) => f.name === 'Start Time')!;
const endField   = fields.find((f) => f.name === 'End Time')!;

// 3. List records — values come back keyed by field ID.
// pageSize maxes out at 50; for larger result sets, paginate by incrementing `page`.
// For shifts, `includePayFields: true` adds the hours and pay Teambridge worked out (AGENTS.md → "Pay").
const { data, hasMore } = await client.collections.records.list(shiftsCollection.id, {
  page: 0,
  pageSize: 50,
});

for (const record of data) {
  console.log(record[startField.id], record[endField.id]);
}
```

#### Example: create a shift

```tsx
await client.collections.records.create(shiftsCollection.id, {
  [startField.id]: '2026-06-01T09:00:00Z',
  [endField.id]:   '2026-06-01T17:00:00Z',
});
```

#### Example: update a record

```tsx
await client.collections.records.update(shiftsCollection.id, recordId, {
  [endField.id]: '2026-06-01T18:00:00Z', // only include fields that change
});
```

The demo at `app/page.tsx` + `app/actions.ts` shows this workflow end-to-end, including a cross-reference to the Users collection for the assignee picker. (Reminder: those files are example code — replace before shipping.)

`getTBClient(ctx)` acts as the current user, so Teambridge applies their permissions. `getTBClient({ accountId })` acts with the app's own access, which is what schema resolution and background work use. Constructing `TBClient` by hand is for tests; a client without an `accountId` stops working once the app is installed on a second account.

### Setup and settings

Accounts name their collections and fields differently. `app/schema.ts` declares the slots the app uses; on first contact with an account the app makes a good-faith guess by name and saves the ids (and does the same for a slot added later, on each account's next request); `/setup/` lets an admin confirm or change each binding; and every page calls `requireSetup()` first, which resolves the schema from those ids and redirects to `/setup/` while a required slot is unresolved. Settings in the section nav reopens the page later. Bindings live in a per-account config store (`lib/teambridge/config-store.ts`): a Postgres table through the Neon integration when `DATABASE_URL` is set, which the deploy button for several accounts arranges, and memory otherwise, for development only. A production deployment without `DATABASE_URL`, such as an app for one account, has no Settings page: it resolves each account from the ids pinned in `app/schema.ts`, or else the guess by name, and an account missing a required collection or field gets the page's ordinary error, with the reason in the server log. See [`AGENTS.md`](./AGENTS.md) → "Per-account configuration".

### Handling Installation

Teambridge calls `app/api/teambridge/install/route.ts` when an admin installs the app on an account, and `uninstall/route.ts` when they remove it. Both are advisory: the app's credentials already cover the account (or no longer do) whatever the hook returns. The template's install hook asks Teambridge to open the setup page right after install, but only for accounts that need it:

```tsx
import { getTBClient, handleTBInstall, resolveAccountSchema, settingsEnabled, SETUP_PATH } from '@/lib/teambridge';
import { schema } from '@/app/schema';

export const POST = handleTBInstall(
  { webhookSecret: process.env.TB_WEBHOOK_SECRET! },
  async ({ accountId }) => {
    const resolved = await resolveAccountSchema(getTBClient({ accountId }), schema);
    // No setup page to open without a database.
    return { success: true, setupPath: resolved.ready || !settingsEnabled() ? undefined : SETUP_PATH };
  }
);
```

The uninstall hook deletes the account's config. Apps installed before the hook existed never received it, so nothing may depend on it: the `requireSetup()` gate covers those accounts on their first request. See [`AGENTS.md`](./AGENTS.md) → "One deployment, many accounts".

## Development Workflow

### Dev Mode

Dev mode allows you to develop locally without going through the Teambridge proxy:

1. Set `TB_DEV_MODE=true` in your `.env.local`
2. Configure `TB_DEV_ACCOUNT_ID`, `TB_DEV_USER_ID` (your record id in that account's Users collection), etc.
3. The proxy will use these values instead of validating signatures (a request without Teambridge's headers is refused everywhere else)
4. Leave `DATABASE_URL` unset, or point it at a Neon database to develop against the real settings store; without it the choices made in Settings live in memory and are gone after a restart

Every API call acts on `TB_DEV_ACCOUNT_ID`, so the app must be installed on that account (Settings → App Library). If it isn't, every call fails with a 403. Take the id from the server `TB_OPEN_API_BASE_URL` points at; a local database's account id is not valid against production.

### Testing with Real Data

1. Register your app in Teambridge
2. Get your OAuth2 client credentials (Client ID and Client Secret)
3. Configure the credentials in your `.env.local`
4. Your app will have access to real account data

## API Reference

### Client Configuration

```ts
interface TBClientConfig {
  clientId: string;      // OAuth2 Client ID
  clientSecret: string;  // OAuth2 Client Secret
  accountId?: string;    // Account every request acts on (X-Account-Id); getTBClient() always sets it
  userContext?: string;  // Signed X-User-Context to act as the current user
  baseUrl?: string;      // API base URL (default: https://open-api.teambridge.com)
  authUrl?: string;      // Auth0 token endpoint (default: https://teambridge.us.auth0.com/oauth/token)
  audience?: string;     // OAuth2 audience (default: https://api.teambridge.com/openapi/)
}

getTBClient(ctx)                    // from getTBContext(): as the current user
getTBClient({ accountId })          // the app's own access
```

### Client Methods

```ts
client.collections.list()
client.collections.getFields(collectionId)
client.collections.records.list(collectionId, { page?, pageSize?, filters? })   // pageSize max 50
client.collections.records.listAll(collectionId, { filters?, maxPages? })      // paged read with a hard cap
client.collections.records.get(collectionId, recordId)                         // the signed-in person: get(usersCollectionId, ctx.userId)
client.collections.records.create(collectionId, data)
client.collections.records.update(collectionId, recordId, data)

// File uploads — separate API
client.documents.upload(file, options?)

// Static lookup
client.timezones.list()
```

Non-2xx responses throw `TBApiError` (`status`, `path`, `body`, plus `code` and `detail` parsed from the body). `error.isNotInstalled` is true when the app has no access to the account: not installed, or uninstalled.

### Schema helpers

`@/lib/teambridge/schema` declares the collections and fields an app uses, resolves them once per account by id (the account's bindings, else ids pinned in the spec), guesses the bindings by name once, reports unresolved slots, and encodes writes:

```ts
defineSchema(spec)
resolveSchema(client, spec, { bindings?, structure? }) // → { ready, collections, issues }; cached per account + bindings
guessBindings(client, spec, existing?, structure?)    // good-faith guess by name for slots not set yet (the one name match)
readAccountStructure(client)                          // the account's collections and fields, read once and shared by a guess and a resolution
invalidateSchema(accountId)                           // after writing the account's config
toWriteValue(field, value)                            // follows writeFormatHint / DATETIME / readOnly
readIds(value)                                        // link & select values → string[]
```

`@/lib/teambridge/setup` and `@/lib/teambridge/config-store` (both also exported from `@/lib/teambridge`):

```ts
resolveAccountSchema(client, spec)                    // resolveSchema with the account's saved bindings; guesses and saves them on first contact, and for slots added later
requireSetup(client, spec)                            // same, and redirect('/setup/') while a required slot is unresolved (without a database: throws SchemaNotReadyError)
settingsEnabled()                                     // false in a production build without a database: no Settings page
initializeAccount(client, spec, structure?)           // the first-contact guess + save, on its own
configStore.get(accountId) / set(accountId, config) / delete(accountId)   // Postgres when DATABASE_URL is set, else memory; configStore.persistent says which
createPostgresConfigStore(connectionString) / createMemoryConfigStore()   // the two implementations behind it
```

### Names for linked records

`@/lib/teambridge/lookup` (also exported from `@/lib/teambridge`) turns the record ids in reference fields into display names without a read per record per page view:

```ts
lookupNames(client, collectionId, ids, { fields, seed?, maxReads? })   // → Map<recordId, name>; cached per account for 10 minutes
nameFrom(record, fields)                                               // one record's name from those fields
invalidateNames(accountId)                                             // after the app renames something it shows
```

Its cache is shared by every user of the account: read with `getTBClient({ accountId })`, and pass only ids from records the current user read. See [`AGENTS.md`](./AGENTS.md) → "Record field mapping".

### Record detail

`@/lib/teambridge/router` opens a record in the Teambridge host's record detail panel:

```tsx
<TBRecordLink recordId={id}>Open</TBRecordLink>
const { openRecord } = useOpenRecord();
<TBRecordEditWatcher />   // in the layout: refresh after edits made in the panel
```

See [`AGENTS.md`](./AGENTS.md) → "Living inside the Teambridge shell" for why these exist.

### Context Types

```ts
interface TBContext {
  accountId: string;     // the account this request is for
  userId: string;        // the signed-in person's record id in the Users collection
  user: {
    id: string;          // same as userId
    email: string;
    name: string;
  };
  userContext?: string;  // signed X-User-Context (server only): forward it untouched, never parse it
}
```

## Deployment

Deploy with one of the two buttons at the top of this README. Each clones the repository into your GitHub, GitLab or Bitbucket account, creates a Vercel project, and asks for what the app needs:

1. **`NPM_TOKEN`**, a GitHub token with `read:packages` for the `teamzira` org, so the build can install Alloy from GitHub Packages.
2. **The four Teambridge values**: `TB_CLIENT_ID`, `TB_CLIENT_SECRET`, `TB_WEBHOOK_SECRET` and `APP_SLUG`, from the app's page in the Teambridge Dev Portal (Settings → Dev Portal), where you register the app first. None of them can be left for later: the proxy signs every request with the webhook secret, and the slug sets the path the app is served under. One deployment and one set of credentials serve every account the app is installed on. Deployments always build for the Teambridge proxy; the `TB_DEV_*` values are for local development only.
3. **The Neon database**, with the button for several accounts only. That button makes it mandatory (`products` in its URL names Neon's Postgres product, and the flow won't deploy until it exists). The defaults are right: in the flow's Storage section click **Add** next to Neon, then **Continue**, then **Create**. The region, the Free plan and the generated name can all stay as they are. The dialog also offers two add-ons, Auth and Realtime; the app uses neither (users are already signed in to Teambridge, which identifies them on every request), so they can be left alone. Auth is on by default and does no harm beyond a few unused env vars; turn it off only if you want to keep the project tidy. Create provisions the database in a few seconds and connects it to the project, which sets `DATABASE_URL` (with `DATABASE_URL_UNPOOLED`, `PG*` and `POSTGRES_*` beside it) on every environment; that is where the app keeps each account's settings. No Neon account or sign-in is involved; billing, if any, goes through Vercel. The free plan's one drawback is that the database suspends after five idle minutes, so the first request after a pause waits a second or so while it resumes.
4. **The app's origin** in the Dev Portal: the project's production domain, `https://<project>.vercel.app` or a custom domain, never a per-deployment URL. On teams with Deployment Protection the generated deployment URLs sit behind Vercel Authentication, which the Teambridge proxy can't pass; the production domain stays public. The `/apps/<slug>` path is appended for you.

### One account or several

The database keeps each account's choice of collections and fields, made by an admin in Settings, so that one deployment can serve accounts that name things differently. An app for one account doesn't need it: pin the ids of its collections and fields in `app/schema.ts` ([`AGENTS.md`](./AGENTS.md) → "Per-account configuration"), and it finds them however the account renames them. Without a database the app has no Settings page. It resolves each account from the pinned ids, or else the one collection and field with each slot's name and type, and an account where neither finds a required one gets the page's ordinary error, with the reason in the server log. An app that keeps data of its own in the database needs one whatever the number of accounts.

There are two buttons because Vercel's deploy flow can't make a product optional: it won't deploy until every product in `products` is added. `skippable-integrations` applies only to the older `integration-ids` parameter, which opens the integration's legacy install window and keeps the flow from deploying even after the database exists, so don't add it back.

To add the database later, when an app for one account goes on a second: open the Vercel project's Storage tab, create a Neon database and connect it to every environment (or run `vercel integration add neon --no-env-pull` in a checkout linked to the project; without the flag it rewrites `.env.local` with the project's variables). Then redeploy, since a deployment keeps the environment it was created with. Settings appears, and each account's first request saves what the app was already finding for it as its starting choice.

The app runs anywhere Next.js does. Away from the buttons, set the four variables yourself, and for an app on several accounts a `DATABASE_URL` from a Neon project (the settings store uses Neon's serverless driver, which talks to Neon's HTTP endpoint, so a Postgres elsewhere needs Neon's proxy in front of it).

## Learn More

- [`AGENTS.md`](./AGENTS.md) — design system rules and conventions for this template
- [shadcn/ui](https://ui.shadcn.com) — the component library used in `components/ui/`
- [Teambridge API Documentation](https://docs.teambridge.com)
- [Next.js Documentation](https://nextjs.org/docs)
