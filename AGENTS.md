# AGENTS.md

Guidance for AI coding agents (Claude Code, v0, Cursor, etc.) and human contributors working on apps built from this template.

## What this template is

A Next.js starter for apps embedded inside the Teambridge interface (iframe). All apps built from this template should look and feel like Teambridge by following the **Alloy design system** — replicated locally via Tailwind tokens + shadcn/ui (no runtime dependency on the Alloy package).

## ⚠️ Example code — replace before shipping a real app

These files exist only as a working demonstration of how to read Teambridge data and render it with the design system. Treat them as scaffolding to learn from, not a foundation to build on:

- `app/page.tsx` — sample shifts dashboard (file required by Next.js — replace its contents, don't delete the file)
- `app/create-shift-modal.tsx` — sample modal (delete or replace)
- `app/actions.ts` — sample server action (delete or replace)
- `app/schema.ts` — sample schema spec (replace with your app's collections and fields)

When the user starts building their actual app, **replace this content** before adding real features. Don't extend the demo — start fresh from these files.

The Teambridge integration in `lib/teambridge/`, the API route handlers in `app/api/teambridge/`, the setup flow in `app/setup/` and `app/api/setup/`, the section nav in `app/nav.tsx`, the layout in `app/layout.tsx`, the styling in `app/globals.css`, and the shadcn components in `components/ui/` are all part of the template and should be kept.

## Navigation & data fetching

Apps render inside the Teambridge proxy at `https://api.teambridge.com/apps/<slug>/…`. Next.js's `basePath` config (set in `next.config.ts` from the `APP_SLUG` env var) tells the framework about the prefix, so the routing primitives all handle it automatically — `<Link>`, `useRouter`, `redirect`, and `usePathname` from `next/link` and `next/navigation` work the way you'd expect, and you write app-local paths (`/dashboards/123`, not `/apps/<slug>/dashboards/123`).

```tsx
// ✓ on-template — write paths relative to your app, Next adds the prefix
import Link from 'next/link';
import { useRouter, redirect } from 'next/navigation';

const router = useRouter();
router.push('/dashboards/123');                // navigates to /apps/<slug>/dashboards/123
redirect('/dashboards/789');                   // server actions
<Link href="/reports/456">View report</Link>
```

**The one exception is `fetch`.** Native `fetch` doesn't honor `basePath`, so a bare `fetch('/api/dashboards')` hits `/api/dashboards` instead of `/apps/<slug>/api/dashboards` and 404s through the proxy. Use `tbFetch` from `@/lib/teambridge/fetch` for same-origin requests. ESLint will error on bare `fetch` calls.

```tsx
import { tbFetch } from '@/lib/teambridge/fetch';

await tbFetch('/api/dashboards');              // prepends /apps/<slug>
```

Import `tbFetch` (and `tbPath` / `TB_APP_BASE_PATH`) from their sub-paths rather than the top-level `@/lib/teambridge` barrel. The barrel also re-exports `TBProvider`, which imports `next/headers` and is server-only; pulling it into a Client Component's import graph trips Turbopack's server/client boundary check. Sub-path imports load only the helper itself.

In dev mode (`TB_DEV_MODE=true`), `basePath` is empty and `tbFetch` is a no-op — paths pass through unchanged. The prefix is derived at build time from `APP_SLUG` and inlined into the client bundle via `NEXT_PUBLIC_TB_APP_BASE_PATH` (also accessible via `import { TB_APP_BASE_PATH } from '@/lib/teambridge/url'`) for the rare cases where you need to construct a same-origin URL manually.

A few cases to be careful with manually:

- **`redirect()` inside a Server Action.** Return a result from the action (`{ ok: true }`) and navigate in the client with `useRouter().push(...)`, as `app/setup/setup-form.tsx` does. Inside Teambridge, a redirect from a Server Action can't navigate client-side, so it reloads the whole iframe at the target page. `redirect()` from a Server Component render is fine: that is a document redirect, and the gate relies on it.
- Raw `<a href="/foo">` and `<form action="/foo">` — `basePath` only applies to Next.js's own primitives. For native HTML, prepend the prefix yourself with `tbPath()` (imported from `@/lib/teambridge/url`) if the URL needs to be same-origin.
- Self-fetching your own route handlers from a server component. Don't; call the underlying logic directly instead (per [Vercel's guidance](https://vercel.com/blog/common-mistakes-with-the-next-js-app-router-and-how-to-fix-them)).
- `lib/teambridge/client/TBClient.ts` deliberately uses raw `fetch` — it talks to external Teambridge APIs at absolute URLs, not to your app's own routes.

## Living inside the Teambridge shell

The app is not a standalone site. It runs in an iframe inside the Teambridge web app (the "host" or "shell"), and the two share responsibilities:

| The host owns | The app owns |
|---|---|
| Global navigation, account switcher, breadcrumbs, sign-in | Its own pages and, if it has several, a section nav inside the iframe |
| The browser address bar (it mirrors the app's path and query) | Its app-local routes (`/`, `/reports/123?tab=open`) |
| **The record detail panel** for any Teambridge record | Deciding *when* to open one (`?rid=`) |
| **The broadcast composer**, and sending messages to people | Linking to it with the message filled in |
| Who the user is, and the signed `X-User-Context` | Passing that context to every user-scoped API call |
| Installing the app on accounts, which grants the app's client each one | Naming the account (`X-Account-Id`) on every API call, via `getTBClient()` |

### URL sync and deep links

`TBRouter` (mounted in `app/layout.tsx`) posts every app-local path **including its query string** to the parent, which mirrors it into its own URL. When the user uses back and forward, or opens a deep link, the parent sends the path back down and `TBRouter` applies it with `router.replace`. So:

- Put view state that should survive a reload or a shared link (selected tab, filters, the open record) in the URL.
- `trailingSlash: true` in `next.config.ts` is required. Don't remove it.
- The URL is visible to the host, so never put secrets or personal data in it.

### Record detail: open the host's panel, don't build one

Teambridge already has a full record detail panel: every field, permissions, activity, and editing. **Never build your own record detail modal or page for a Teambridge record.** Open the host's instead by setting `?rid=<recordId>` on the app's URL. The host watches for it and opens that record.

Use the template's helpers, which handle the details that broke hand-written versions:

```tsx
import { TBRecordLink, useOpenRecord, isRecordId } from '@/lib/teambridge/router';

// A link: a real anchor, so hover shows the URL and cmd-click opens a new tab
<TBRecordLink recordId={shift.id} className="text-primary hover:underline">Open</TBRecordLink>

// On a shadcn button
<Button asChild variant="outline" size="sm"><TBRecordLink recordId={id}>View</TBRecordLink></Button>

// From a handler (e.g. a clickable table row)
const { openRecord } = useOpenRecord();
onClick={() => openRecord(record.id)}
```

What they get right, and what to watch if you ever change them:

- **History API, not `<Link>`.** A `<Link href="?rid=…">` or `router.push` is a route navigation: Next re-renders the whole page on the server, re-running every Teambridge read, and the URL only updates once that finishes (~0.5 s). Nothing on the server reads `rid`, so the helpers use `history.pushState`. Next keeps `useSearchParams` in sync, so `TBRouter` still tells the parent. Opening takes about 10 ms, with no network requests.
- **Reopening the same record.** The host only reacts when `rid` *changes*. Dismissing the panel by clicking away leaves the host holding the old `rid`, so the helpers clear it and set it again in two separate commits, with a nonce (`ridClear`) so `TBRouter`'s echo suppression doesn't drop the clear.
- **Only real ids.** Use `isRecordId()` to hide the control for drafts or synthetic ids the host can't find.
- **Refresh after edits.** The host panel writes straight to Teambridge, so none of the app's code runs. `TBRecordEditWatcher` (in the layout) calls `router.refresh()` when the panel closes. Pass it `onPanelClosed` to clear your own caches first.

**Test checklist for anything touching record detail.** Open a record, close it **by saving**, reopen it. Close it **by clicking away**, reopen it. Repeat several times. Then do it after the list holding the link has re-rendered or remounted (change a filter, switch tab), because a fix that works for repeated clicks can still fail after an unmount. This only works embedded in Teambridge. Standalone dev mode has no host, so say so rather than claiming it verified.

### Broadcasts: link to the host's composer, don't build one

When the app should let someone message a group of people, such as everyone who could take an open shift, link to Teambridge's broadcast composer. **Never build your own form for messaging people.** The API has no endpoint that sends a message. The link opens the composer filled in and sends nothing by itself: the person checks the draft, chooses who gets it and sends it.

```tsx
// Where people sign in to Teambridge. If the organization has its own address,
// such as https://yourcompany.teambridge.com, use that.
const TEAMBRIDGE_URL = 'https://app.teambridge.com';

const broadcastLink = `${TEAMBRIDGE_URL}/engage?${new URLSearchParams({
  broadcast: '1',
  to: 'matches', // the best matches for this record
  record: shift.id,
  collection: resolved.collections.shifts.id!, // a required slot, so set once requireSetup returns
  message: 'Open shift tonight, 7pm to 3am. Reply if you want it.',
})}`;

<Button asChild variant="outline" size="sm">
  <a href={broadcastLink} target="_blank" rel="noopener noreferrer">Message matches</a>
</Button>
```

- **Always a new tab, with a plain `<a>`.** The app's iframe can't navigate the page around it, and Teambridge doesn't load inside an iframe, so `<Link>`, `router.push` and `target="_top"` don't work.
- **To let the person choose who gets it**, leave out `to` and `collection`. `record` on its own still attaches the record.
- **Put the details in `message`.** The record shows as a card in the app, but a text message carries only the words. No personal data: the link ends up in browser history and logs.
- **Use only the documented parameters**, listed with their limits under [Broadcast links](https://docs.teambridge.com/#tag/Broadcast-links). There is none for the sending inbox or for filters; the person sets those in the composer.
- **Offering a shift to specific workers** doesn't need a broadcast. `POST /v1/shifts/{shiftId}/recommendations` does it from code.
- **Testing.** The link opens the real Teambridge, from standalone dev mode too. Use a record from the account you're signed in to, or the composer leaves it off.

### Layout and in-app navigation

The iframe fills the host's content area, and the host provides the page chrome.

- No global nav, account switcher, app title bar, or breadcrumbs. Teambridge owns those.
- A multi-section app may have its **own section nav**. Put it on the left, keep it compact, and let the content scroll beside it:

```tsx
// app/layout.tsx, inside <TBProvider>
<div className="flex min-h-0 flex-col md:h-dvh md:flex-row">
  <nav className="flex shrink-0 gap-1 overflow-x-auto border-b border-border p-2
                  md:w-56 md:flex-col md:overflow-visible md:border-r md:border-b-0 md:p-3">
    {/* items: rounded-md px-2.5 py-2 text-sm, icon size-4, active = bg-accent font-medium */}
  </nav>
  <main className="min-w-0 flex-1 md:overflow-y-auto">{children}</main>
</div>
```

  - Width `w-56` (224 px). Don't go wider; the host's own sidebar already sits to the left of the iframe. Labels are one line (`whitespace-nowrap`); if they don't fit, shorten them.
  - `h-dvh` is the *iframe's* height, so the nav stays put and only `<main>` scrolls. Use `min-w-0` on `<main>` so wide tables scroll inside it instead of widening the page.
  - Below `md` the nav becomes a horizontal strip across the top. The iframe is often narrow.
  - Keep configuration (settings) at the foot of the nav, apart from the day-to-day sections.
- Default to full width. Constrain with a max width (e.g. `max-w-6xl`) only inside content containers, not at the page root.
- Don't set `min-h-screen` on the body or page roots. Page background is `bg-background`, not a colored hero.
- Give each route a `loading.tsx` (skeletons). Next prefetches it, so in-app navigations show the skeleton at once. The *first* load can't stream, because the proxy buffers the whole response, so that one just has to be fast. Wrap slow reads in a layout in their own `<Suspense>`, or they hold up every page.

### Error messages

The app lives inside Teambridge, so an error must never say the app "can't connect to Teambridge" or "can't reach your Teambridge account". To the user, they are *in* Teambridge. Say what couldn't load and what to do:

- ✓ "Couldn't load shifts. Try again, and if it keeps happening check the app's installation."
- ✓ "You don't have permission to edit this location."
- ✓ "This app isn't installed on this account." (`TBApiError.isNotInstalled`, see "Errors")
- ✓ "This app needs a "Start Time" field on Shifts." (a setup notice, not an error)
- ✗ "Cannot connect to Teambridge account" / "Teambridge API error: 500 …"

Log the full `TBApiError` (status, path, body) with `console.error` on the server, and map it to a short message for the UI: 403 → permission, 404 → not found or removed, 400 → the values being saved.

## Design system rules

### Use shadcn primitives, not hand-rolled HTML

Buttons, inputs, dialogs, tables, alerts, etc. live in `components/ui/`. They're already styled to match Alloy. Reaching for raw `<button>` or `<input>` with custom Tailwind drifts off-system and forces inconsistency across apps.

```tsx
// ✓ on-system
import { Button } from '@/components/ui/button';
<Button>Save</Button>

// ✗ drift
<button className="bg-blue-600 px-4 py-2 rounded text-white">Save</button>
```

To add primitives the template doesn't already include:

```bash
npx shadcn@latest add <name>
```

Already installed: `alert`, `avatar`, `badge`, `button`, `card`, `checkbox`, `dialog`, `dropdown-menu`, `input`, `label`, `popover`, `radio-group`, `scroll-area`, `select`, `separator`, `skeleton`, `sonner`, `switch`, `table`, `tabs`, `textarea`, `tooltip`.

### Colors

Two namespaces, both already wired into Tailwind:

**Semantic aliases (preferred for surfaces and text)** — adapt to light/dark automatically:

| Class | Use for |
|---|---|
| `bg-background` / `text-foreground` | Page surface and primary text |
| `bg-card` / `text-card-foreground` | Card surface |
| `bg-popover` / `text-popover-foreground` | Floating menus, tooltips |
| `bg-primary` / `text-primary-foreground` | Primary action (Alloy blue) |
| `bg-secondary` / `text-secondary-foreground` | Secondary surface |
| `bg-muted` / `text-muted-foreground` | Recessed surface, supporting text |
| `bg-accent` / `text-accent-foreground` | Hover / selected state |
| `bg-destructive` / `text-destructive-foreground` | Destructive action (Alloy red) |
| `border-border`, `border-input`, `ring-ring` | Borders, input edges, focus ring |

**Alloy palette (for color accents — badges, charts, status tags)**:

`blue`, `azure`, `purple`, `pink`, `red`, `orange`, `yellow`, `matcha`, `green`, `slate`, `grey`/`gray`. Each has stops `50, 100, 150, 200, 300, 400, 500, 600, 700, 800, 850, 900, 950`. Examples: `bg-azure-500`, `text-matcha-700`, `border-purple-200`.

`gray` is aliased to Alloy `grey`. `gray-*` and `grey-*` resolve to the same value.

Do not introduce new hex values in component code. If you find a need for a color outside this palette, raise it — the design system needs to grow rather than be bypassed.

Direct CSS variable access for places where utilities aren't a fit: `var(--color-content-secondary)`, `var(--color-bg-tertiary)`, `var(--color-border-opaque)`, etc. (defined in `app/globals.css`).

### Spacing

4 px scale. Tailwind's defaults already match Alloy: `p-1` = 4 px, `p-2` = 8 px, `p-4` = 16 px. Stay on this scale; don't introduce arbitrary values like `px-[7px]`.

### Border radius

| Class | Value | Use |
|---|---|---|
| `rounded-button` | 6 px | Buttons, inputs, selects, textareas (Alloy convention) |
| `rounded-sm` | 4 px | Inset elements (menu items, etc.) |
| `rounded-md` | 8 px | General surfaces |
| `rounded-lg` | 12 px | Cards, dialogs, alerts |
| `rounded-xl` | 16 px | Large cards |
| `rounded-2xl` | 24 px | Hero surfaces |
| `rounded-full` | pill | Avatars, badges, switches, status dots |

### Shadows

Use `shadow-sm` / `shadow-md` / `shadow-lg` (mapped to Alloy `below-low` / `below-md` / `below-high`). For shadows projecting upward (toasts, bottom sheets), use `shadow-above-low` / `shadow-above-md` / `shadow-above-high`.

### Charts

Use the `Chart*` primitives from `components/ui/chart.tsx` (Recharts under the hood). Reference series colors via `var(--chart-1)` through `var(--chart-5)` in your `ChartConfig` — these map to Alloy's default chart palette (blue, green, yellow, red, purple). Don't reach for raw hex values or pick arbitrary palette stops.

### Typography

Geist (sans) and Geist Mono are the only sanctioned faces — already loaded via `next/font` in `app/layout.tsx`. Use `font-mono` for IDs / code, default sans everywhere else. Don't introduce other fonts.

Type scale: Tailwind defaults (`text-xs` 12 px → `text-7xl` 96 px) match Alloy.

### Icons

Use `lucide-react`. Import the **`Icon`-suffixed** names to match the convention shadcn uses internally:

```tsx
import { CalendarDaysIcon, UserIcon, AlertTriangleIcon } from 'lucide-react';

<UserIcon className="size-4 text-muted-foreground" />
```

Default size in shadcn buttons / alerts / badges is `size-4` (16 px). Use `size-3.5` inside small chips, `size-5` for prominent action icons.

Don't hand-roll inline `<svg>` icons — lucide covers the same coverage as Alloy's icon set.

### Dark mode

`.dark` class on `<html>` flips all semantic aliases automatically. Don't write `dark:` variants for surface colors — they're handled. Only add `dark:` overrides when a specific element needs different behavior than the semantic token implies (rare).

### Iframe context

See "Living inside the Teambridge shell → Layout and in-app navigation" above.

## Data access

All app data — shifts, users, jobs, placements, anything — lives in **collections** (custom data tables). Every read and write goes through the Unified Collections API: `client.collections.list()`, `client.collections.getFields(id)`, `client.collections.records.{list,get,create,update}`. The full canonical workflow with examples lives in README → "Using the API Client". The notes below cover gotchas that have tripped up agents in practice.

### One deployment, many accounts

An app is registered once and installed on any number of accounts. One set of OAuth2 credentials (`TB_CLIENT_ID` / `TB_CLIENT_SECRET`) serves all of them: installing the app is what grants its client an account, and uninstalling revokes it. So every API call has to say which account it acts on. The template does that for you as long as clients come from `getTBClient()`:

```ts
const ctx = await getTBContext();                      // accountId from the proxy's X-TB-Account-Id
const client = getTBClient(ctx);                       // as the current user: X-Account-Id + X-User-Context
const resolved = await resolveSchema(getTBClient({ accountId: ctx.accountId }), schema); // app's own access
```

- `X-Account-Id` is what scopes the call; `X-User-Context` is what applies the user's permissions. Send both for user-scoped work, and only the account for schema resolution and background work.
- A call without the account header still works while the app is installed on exactly one account, then fails with 400 ("name one with the X-Account-Id header") on the second install. That error means a client was built without `getTBClient()`.
- The rate limit of 720 requests/minute is per app client **per account** when the header is sent.
- In dev mode the account is `TB_DEV_ACCOUNT_ID`, and the app must be installed on it (Settings → App Library). Otherwise every call is a 403. Use the account id from the server `TB_OPEN_API_BASE_URL` points at: a local database's account id gets a 403 from production, and the other way round.

**How the app learns about its accounts.** Teambridge sends the install webhook (`app/api/teambridge/install/route.ts`) when an admin installs the app, and the uninstall webhook when they remove it. They arrive as direct POSTs to `<base URL>/api/teambridge/install/` and `/uninstall/`, trailing slash included, signed with the app's webhook secret rather than through the proxy. Both are advisory: the grant is already made or revoked whatever the hook returns, so keep them fast and idempotent. An app that keeps nothing per account (reads and writes on request, state in Teambridge collections) can ignore both. An app that keeps per-account state (settings, schema bindings, background jobs) should:

1. Record the account in the install hook, and drop it in the uninstall hook.
2. Also accept an account the first time the proxy sends a request for it. Apps installed before the hook existed never received one; an admin can resend it from the Dev Portal, but don't depend on that.
3. Treat `TBApiError.isNotInstalled` (a 403 for the account from the Open API) as uninstalled, and stop background work for it. There is no endpoint that lists the app's accounts.

Include `accountId` in every cache key, alongside the user, filters and page.

### API constraints

- **Page size limit**: the Teambridge API enforces a max of **50 records per page** (default 20). The template client forwards `pageSize` as the API's `size` query param; it does not clamp the value for you. Never request more than 50 in a single call. To fetch all records, loop with `pageSize: 50`, incrementing `page` (0-indexed), until a page comes back with `hasMore: false`, or use `listAll`. The API reports no total count.

### User-scoped Teambridge clients

For user-scoped reads and writes in Server Components, Server Actions, and app API routes, pass the request context into the OpenAPI client:

```ts
import { getTBClient, getTBContext } from '@/lib/teambridge';

export async function GET() {
  const ctx = await getTBContext();
  const client = getTBClient(ctx);
  // ...
}
```

Do **not** use a module-level singleton or `getTBClient({ accountId })` alone for user-scoped collection operations. Embedded production requests include a signed `X-User-Context` header. `getTBContext()` reads that header on the server, and `getTBClient(ctx)` forwards it (with the account) to OpenAPI so Teambridge evaluates collection access as the current embedded user. If you drop that context, the app can work locally but show empty or incorrectly scoped data in production.

`X-User-Context` is opaque to the app. It is a signed credential that only Teambridge makes and checks, so pass it through untouched and never parse it or use anything inside it. Its value looks like `{uuid}.{timestamp}.{signature}`, and that uuid is an internal id, not the person's Users record id: it never matches `ctx.userId`, and isn't meant to. Who the person is comes from `ctx.userId` (see "The signed-in person").

Use `getTBContext()` only in Server Components, Server Actions, and app API routes; it depends on `next/headers`. In Client Components, read current account/user metadata through `TBProvider` and `useTBContext()`. Client Components should call your app's API routes with `tbFetch()` rather than instantiating `TBClient` directly.

### The signed-in person

`ctx.userId` (also `ctx.user.id`) is the signed-in person's record id in the account's Users collection: the id the proxy sends in `X-TB-User-Id`, and the same id link-to-user fields hold. So scoping a view to them needs no lookup. Filter on it (``{ [`${assignee.id}_is`]: ctx.userId }`` for their shifts) or compare it with a link value. For fields on their own record, such as their name or their Locations, read the record from the Users collection:

```ts
// app/schema.ts: users: { name: 'Users', fields: { locations: { name: 'Locations', type: 'LINK_TO_LOCATION' } } }
const ctx = await getTBContext();
const { users } = (await requireSetup(getTBClient({ accountId: ctx.accountId }), schema)).collections;
const me = users.id ? await getTBClient(ctx).collections.records.get(users.id, ctx.userId) : null;
const myLocationIds = me && users.fields.locations ? readIds(me[users.fields.locations.id]) : [];
```

- Don't look the person up by their email. The id already names their record.
- Don't compare `ctx.userId` with anything in `X-User-Context`. That header carries a different, internal id for the same person, and the app only forwards it.
- Reading as the person (`getTBClient(ctx)`) answers 404 (`RECORD_NOT_FOUND`) when their access groups can't read the Users collection or its visibility conditions hide their record. Handle that 404 as "no details", not as a failed page. An app that can't work without the record reads it with its own access (`getTBClient({ accountId: ctx.accountId })`) and shows the person only what the page needs.
- In dev mode the person is `TB_DEV_USER_ID`, which must be your record id in that account's Users collection: open your record in Teambridge and copy the `rid` from the address bar.

### Large collection performance

Do not assume the first page is the full dataset. For data-heavy views, fetch and filter records in API routes, then return a paged response to the browser:

```ts
type PagedResponse<T> = {
  data: T[];
  page: number;
  size: number;
  totalCount: number;
  hasMore: boolean;
};
```

Recommended pattern:

- Scope records to the current Teambridge user before returning anything.
- Fetch records in batches of 50.
- Use page-based pagination with `page` and `pageSize`; this template's Teambridge client exposes those pagination inputs.
- Deduplicate records by `id` when querying multiple owner/user aliases.
- Enforce a max page cap and log when the cap is hit.
- Return only the requested browser page, even if the backend scanned more records to compute exact counts or search matches.

Search must also be backend-backed. Do not implement global or page-level search by filtering only the records currently loaded in the browser; that silently misses matches beyond the first 50 records. The client should send `search`, `page`, and `pageSize`; the API route should search the full current-user-scoped dataset and return `totalCount` / `hasMore`. If the app owns a database, use indexed database queries for search. If the app only uses Teambridge Collections, search in the API route after batched owner-scoped loading, with caching where appropriate.

Board views need special care: do not derive columns or counts from only the first loaded page. Return group metadata from the server, such as `{ key, label, count }`, or load cards per group/column with a per-column "Load more". Field options are fine for select-like columns such as status, role, or candidate status; dynamic groups such as state, client, facility, or owner need server-computed group counts.

Cache batched datasets carefully. Include owner/user scope, search, filters, archived flags, group-by fields, page size, and page in cache keys. Never cache unscoped collection results for user-specific views.

### Field mapping: declare it once, pin the ids

Records come back **keyed by field UUID**, and collections and fields are found by name. Don't scatter `fields.find(f => f.name === …)` through the code. Declare what the app uses in one schema file and resolve it once:

```ts
// app/schema.ts
import { defineSchema } from '@/lib/teambridge/schema';

export const schema = defineSchema({
  shifts: {
    name: 'Shifts',
    id: '6d1f…',                                   // pin once known
    fields: {
      start:    { name: 'Start Time', type: 'DATETIME', required: true, id: 'a41c…' },
      location: { name: 'Location', type: 'LINK_TO_LOCATION' },
    },
  },
});

// in a server component (actions and routes use resolveAccountSchema and check `ready`)
const { accountId } = await getTBContext();
const resolved = await requireSetup(getTBClient({ accountId }), schema); // the gate: see "Per-account configuration"
const start = resolved.collections.shifts.fields.start; // Field; required, so never null here
```

- **Ids resolve, names guess.** A slot resolves from the id bound to it for the account, or from the `id` pinned in the spec as the default; the resolver never looks a collection or field up by name. Names are used once, by `guessBindings`, to make a good-faith first guess at an account's bindings (the one collection or field with the slot's name and type), which is saved as ids. After that a rename in Teambridge ("Location" becomes "Facility") changes nothing. Pin ids when the app is built for a known account; other accounts get the guess and correct it in setup (see "Per-account configuration").
- **Give every slot a `type`.** The setup page offers only fields of that type, which is also what tells apart two fields sharing a name (a BOOLEAN and a MULTI_SELECT both called "Affiliate Vendor"), and a bound or pinned field of another type is rejected (`wrong-type`). A slot without a type offers every field.
- **Name slots the way the account does.** The name is what the guess looks for and what the admin sees next to the picker, so look at a real field list before choosing it: "Roles", not "role"; "Location", not "facility". A slot that is unresolved is always `null`, so every read of it silently yields nothing; the resolver reports it in `issues` instead.
- **Resolve with the app's own access** (`getTBClient({ accountId })`, no user context). The schema is account structure, not user data. `resolveSchema` caches it per account, keyed by the client's `accountId`; never key anything on `userContext`, which is re-signed on every request, so nothing would ever hit.

### When a field or collection doesn't exist

Accounts differ, so plan for the one that lacks a field the app wants:

1. Mark it `required: true` only if the app truly can't work without it. Otherwise leave it optional and degrade the feature that uses it: hide the column, disable the action.
2. Pages call `requireSetup()` first (see "Per-account configuration"). While a required slot is unresolved it sends the user to the setup page, where an admin binds the slot to whichever collection or field their account has for it, whatever it is called. Non-blocking issues stay in `resolved.issues`: render `<SetupNotice issues={resolved.issues} />` (`components/setup-notice.tsx`) and degrade.
3. When building, **tell the user** which fields their account is missing and what type each should be. Don't invent a substitute field, repurpose a similarly named one, or hard-code values. The setup page lets an admin pick any field of the right type; it can't create one. Creating the missing fields during app onboarding is planned, but not built yet.

### Collection name matching

Name matching lives in one place: `guessBindings` in `lib/teambridge/schema.ts`, which makes the first guess at an account's bindings and whose result is saved as ids. Don't add lookups like `collections.find((c) => c.name === 'Shifts')` elsewhere in app code: they break on the first account that calls it something else, and `includes()` grabs `"Shifts Group"` or `"Archived Users"`, whichever comes first. Collections and fields come from the resolved schema (`requireSetup` / `resolveAccountSchema`).

The guess itself is deliberately strict — exact, case-insensitive equality, filtered by the slot's type, and only when exactly one candidate matches. Two collections named "Shifts" means no guess, and the admin chooses:

```ts
// ✓ How the guess matches (and the only acceptable way to match a name anywhere)
const matches = collections.filter((c) => c.name.trim().toLowerCase() === 'shifts');
const shifts = matches.length === 1 ? matches[0] : null;

// ✗ Partial — silently picks "Shifts Group" or similar
const shifts = collections.find((c) => c.name.toLowerCase().includes('shift'));
```

### Record field mapping

Records come back **keyed by field UUID, not by semantic property name**. There is no `record.locationId` or `record.startTime` — only `record["<uuid>"]`. The workflow:

1. Resolve the schema: `const resolved = await requireSetup(getTBClient({ accountId }), schema)`.
2. Take the field: `const location = resolved.collections.shifts.fields.location` (`Field | null`).
3. Read the value via its `id`: `const locationId = location ? record[location.id] : null`.

```ts
// ✓ Resolve the slot, then index by the field's id
const { location } = resolved.collections.shifts.fields;
const locationId = location ? record[location.id] : null;

// ✗ Records have no semantic keys — this is always undefined
const locationId = record.locationId;
```

**Reference fields** (e.g. `Location` on a Shift, `Assignee` linking to Users) store the **record ID** of the related record, not its display name. To render names, use `lookupNames` (`lib/teambridge/lookup.ts`): pass the ids from the records on screen and the fields that make up the name, and it returns a `recordId → name` map. The Open API can't read several records by id in one call, so reading each linked record on every render is what spends the rate limit: 50 shifts with 50 different assignees is 50 calls a page view, from the account's 720 a minute. `lookupNames` keeps names per account for ten minutes, shares reads between concurrent requests, and reads at most 25 new records per call, leaving the rest for the next. Its cache is shared by every user of the account, so call it with the app's own access (`getTBClient({ accountId })`) and only with ids taken from records the current user read; pass records you already read in the request as `seed`. Never fetch the whole related collection to build the map. The `app/page.tsx` demo does this for the Assignee column.

### Reading values

- **Links and selects come in several shapes.** Multi-selects and multi links read back as JSON arrays, single ones as a bare string, and some as a comma-joined string. Use `readIds(value)` from `@/lib/teambridge/schema`, which handles all three. Otherwise a multi-select silently resolves to nothing.
- **A person's Locations are on their Users record.** The Users collection's native Locations field (`LINK_TO_LOCATION`) comes back in `records.get` and `records.list` with the ids of the locations the person is assigned to, comma-joined, so read it with `readIds`. It is left out of the record when they have none: treat a missing value as no locations, not as a field that failed to load.
- **Native system fields are not normal fields.** A user's access groups (`NATIVE_USER_ACCESS_GROUP_IDS`) look like a multi-select but support no filter operator. Read them and filter in the route (see Filtering).
- If a value you expect is `undefined`, check that the field resolved and that it is actually present in the response before rewriting the reading code. Log one raw record (`console.log(JSON.stringify(record))`) to see.

### Filtering

Filter on the server with `filters`, never over a page you already loaded:

```ts
await client.collections.records.list(shifts.id, {
  pageSize: 50,
  filters: {
    [`${start.id}_gte`]: weekStart.toISOString(),
    [`${location.id}_is`]: locationId,
  },
});
```

| Field type | Operators |
|---|---|
| TEXT, EMAIL, PHONE | `_is`, `_contains` |
| NUMBER, DATETIME | `_is`, `_gt`, `_gte`, `_lt`, `_lte` |
| BOOLEAN | `_is` |
| SINGLE_SELECT, MULTI_SELECT (custom) | `_is` with the option **name**, case-insensitive; a multi-select matches if any option does |
| LINK_TO_* / linked records | `_is` with the linked record's id |

- Keys are `{fieldUUID}_{op}`, never the field name. Up to 10 filters, combined with AND. There is **no OR** (e.g. first name OR last name takes one request per field) and **no sort parameter**, so sort in the route.
- **Not filterable:** COMPUTED fields (Created At, etc.), native system selects (they report as `SINGLE_SELECT` just like custom ones, so you can't tell from the field list), native system fields such as access groups, and ADDRESS, FILE, GEOFENCE, AGGREGATE, DATETIME_RANGE.
- **A bad filter isn't always an error.** An unsupported field type returns 400 `UNSUPPORTED_FIELD_TYPE`, but an **operator that doesn't exist** (`_in`, `_has`, `_includes`) is accepted and **silently ignored**, returning everything. Use only the operators above, and the first time you filter on a field, check that the filter actually narrowed what came back. If a field can't be filtered, narrow with the filters that do work, then filter the rest in the API route, paging with `listAll`.

### Writing values

Encode every write with `toWriteValue(field, value)` from `@/lib/teambridge/schema`. It follows the field's `writeFormatHint` and type:

- **`readOnly` fields can't be written.** A native Status, for example. Writing one is often an unhelpful 500. `toWriteValue` throws first, with a clear message.
- **`comma_separated_uuids`** (multi links such as a user's Locations or Roles) takes a single string `"id1,id2"`, **not** an array. A one-element array happens to work, so the bug only appears with two or more ids. Clear it with `null`, not `''`.
- **DATETIME** needs a timezone: an ISO string ending in `Z` or an offset. Convert `<input type="datetime-local">` values **in the browser** (`new Date(v).toISOString()`), where the user's timezone is known. The server would read them in its own zone.
- `update` sends only the fields you pass. Don't round-trip a whole record back.

### Pay: Teambridge works it out

Every rule that decides what someone is paid lives in Teambridge, never in an app: rates, overtime, holidays, breaks, penalties, minimums and differentials. Teambridge's pay engine applies them to every shift, and payroll reads its result. Pay an app works out for itself is a number payroll never sees, and two apps on one account working it out differently give two answers.

Where each kind of rule goes:

| Rule | In Teambridge |
|---|---|
| A role's rate | Default Rates |
| A person's own rate, such as an apprentice rate or a raise from a date | The person's wage, with its effective date |
| Overtime and double time | An overtime policy: daily and weekly limits, over the workweek the account's settings start |
| Holidays | Holiday Pay |
| Meals and rest breaks | Breaks, recorded by the time clock; the break policy says which are unpaid |
| Anything else: meal and rest penalties, minimum or reporting-time pay, differentials, per diem | A currency field on Shifts that counts toward Total Pay, set by a pay rule (Payment Rules, beside Default Rates) |

What a pay rule can do:

- **Conditions read only fields on the shift.** A rule can't look at the person, the job role or the event, so copy what it needs onto the shift (a Rate type from the event, say) or name the people or roles in the condition. A rule's conditions are all AND or all OR.
- **A custom condition is a Policy Builder violation**, for what a field can't say. A meal that started late, for example: a policy reads the shift's breaks (`get_breaks_for_shift`) and fails, and the pay rule pays the penalty. Pay reads the policy's stored result, so check on a test account that the policy has run by the time pay is worked out.
- **An adjustment** sets a field, adds an amount or a percentage, or pays per unit of another field: one hour at the shift's rate is 1 per unit of Pay Rate.
- **Formulas are Excel**: `IF`, `AND`, `MAX` and date arithmetic work, and date-times arrive in the account's time zone, so `(Clock Out Time - Clock In Time) * 24` is hours. They read number, currency and date-time fields, not yes/no or hours fields. **A formula that reads an empty field skips its rule**, so split the rule with `is empty` and `is not empty` conditions instead of testing for blanks in the formula. Pay 2.0 hands a shift that a formula rule matches back to Pay 1.0.

In the app:

- **Read pay; don't work it out.** Shifts read with `includePayFields: true` (`records.list`, `listAll` and `get`) carry Teambridge's hours, rates and pay for regular, overtime, double and holiday time, and Total Pay. Declare each one the app shows in `app/schema.ts` like any other slot, custom pay fields too: `totalPay: { name: 'Total Pay', type: 'CURRENCY' }`, `mealPremium: { name: 'Meal premium', type: 'CURRENCY' }`. Hours read as `NUMBER`.
- **Explain pay, don't set it.** An app can flag a late meal or show why a shift was topped up, but the amount it shows is Teambridge's. Don't write Pay Rate or a pay field to change what someone earns: a Pay Rate written to a shift can be kept as set by hand, which stops pay rules from applying to it. Change the rate or the rule in Teambridge.
- **A missing rule is a setting to add**, like a missing field: tell the user which one. Apps can't create pay rules (the Open API has none), and account templates can't install them yet.

### Performance

Every Teambridge read is a network round trip from the app server, and the host adds its own boot time before the iframe even loads. Budget accordingly:

- **The proxy times out at 30 seconds** and returns a 504, which the host shows as a failed load. It also buffers the response, so nothing paints until the whole page is ready. By the time the iframe loads, the host has already spent seconds booting, so the app's own render must stay far from that limit.
- **Rate limit: 720 requests/minute per app client per account**, shared by every user and every render on that account. A full scan of a 2,000-user collection is 40+ requests.
- **Never full-scan big collections** (Users, Shifts, Locations) per render, and never inside a per-record loop. Filter server-side, and get the names behind reference fields from `lookupNames`, which caches them per account across requests, rather than reading linked records one by one on every render.
- `listAll(collectionId, { filters, maxPages })` pages 50 at a time, a few pages at once, and stops at `maxPages` (default 20) with a warning. If you hit the cap, the view needs a filter or paging, not a higher cap.
- **Share work within a request.** Don't construct a separate client and schema lookup in every function. The token cache is module-wide (one token request per client, however many `TBClient`s you create), and `resolveSchema` is cached per account.
- **Cache keys use `accountId` and `userId`, not `userContext`.** The signed context rotates every request, so keying on it means nothing is ever cached. Include every input that scopes the result: account, user, filters, page, search.
- **Next's Data Cache rejects items over 2 MB.** Cache projected rows (just the fields you render), not raw API records.
- **Keep payloads small.** Everything passed from a server component to a client component is serialized into the page. Pass the rows on screen, not 90 days of records for a nudge that shows three.

### Errors

- **Never swallow Teambridge errors.** A `try { … } catch { return [] }` around a read or write turns a 403 or 400 into "no data" or "nothing happened", and that sends debugging down the wrong path. Catch at the edge (the route, action or page), `console.error` the `TBApiError`, and show a specific message (see "Error messages" above).
- `TBApiError` has `status`, `path` and `body`, plus `code` and `detail` parsed from the Open API's `{ error: { message, code } }`. The body usually names the bad field or format. Read it before changing code.
- **A 403 can mean two things.** `TBApiError.isNotInstalled` is the app's own access being refused: the app is not installed on that account, or was uninstalled. Say so ("This app isn't installed on this account") and stop background work for it. Any other 403 is the current user's permissions.
- When a write "does nothing", first log the exact request body and the response. The usual causes are, in order: wrong encoding (`toWriteValue`), a read-only field, a field that didn't resolve (`undefined` key), and a permission error that was caught and ignored.

## Per-account configuration

Accounts differ: the collection this app calls "Shifts" may be "Rota" on one account, and its "Start Time" a field called "Shift Start". So the app declares slots, makes a good-faith guess at them by name once, and from then on works from the ids each account has bound. The template ships that flow, generic over `app/schema.ts`:

- `app/schema.ts` declares the app's **slots**: each collection and field it reads or writes, with a `name`, a `type`, and whether it is `required`.
- On **first contact** with an account (the install hook, or its first request if the hook never came) `resolveAccountSchema` runs `guessBindings`: each slot gets the one collection or field with its name and type, and the result is saved as ids. An account whose collections carry the expected names works without a visit to setup. A slot added to the spec later is guessed the same way on each account's next request (see "Adding a collection or field").
- `/setup/` (`app/setup/`) lets an admin **bind** each slot to a collection and field on their account. Pickers offer only fields of the slot's `type`, and anything not set yet arrives prefilled with the same guess, marked once at the top of the form rather than under every field. Saving validates by resolving the schema with the new bindings, stores them, and opens the app.
- The **config store** (`lib/teambridge/config-store.ts`) keeps the bindings per account, behind a small interface: in Postgres when `DATABASE_URL` is set (the Neon integration), in memory otherwise, for development. See "The config store".
- `requireSetup()` (`lib/teambridge/setup.ts`) is the **gate** every page calls: it resolves the schema with the account's bindings and redirects to `/setup/` while a required slot is unresolved.
- The **install hook** returns `setupPath: '/setup/'` only when a required slot is still unresolved after the guess, so Teambridge opens setup right after install for those accounts and the app itself for the rest. The uninstall hook deletes the account's config.
- An **account template** can come with the app (its `apps`, by slug). Teambridge installs it last, once everything the template sets up exists, so the first-contact guess sees the template's collections and fields. Name each slot as the template names what it binds to, and a new account from that template works without a visit to setup.
- **Settings** in the section nav (`app/nav.tsx`) reopens `/setup/` prefilled with the current choices, so an admin can rebind later, when a field was renamed or a different collection should be used, without reinstalling.
- **Without a database**, which an app for one account doesn't need, a production deployment has no Settings at all and resolves each account from the ids pinned in the spec, or else the guess by name. See "Without a database".

### Adding a collection or field

Add it to `app/schema.ts` and nothing else: the setup page, its fields route, the gate and the save validation all read the spec.

```ts
shifts: {
  name: 'Shifts',
  fields: {
    start:    { name: 'Start Time', type: 'DATETIME', required: true },
    location: { name: 'Location', type: 'LINK_TO_LOCATION' },   // optional: degrade without it
  },
},
```

- The `name` is what the guess looks for and what the admin sees next to the picker, so use the term accounts actually use (check a real field list). Always give a `type`: the guess and the picker consider only fields of that type, and a bound field of another type is rejected. A slot without a type considers every field.
- **Pin the id** when the app is built for a known account (`id: '…'` next to the name). The resolved id is `resolved.collections.shifts.fields.start.id`; log it once, or read it off the account's field list. A pinned id is the default for every account; an account's binding overrides it. An app meant for many accounts pins nothing and relies on the guess plus setup. An app for one account deployed without a database pins every slot, so that nothing it needs depends on a name (see "Without a database").
- **Existing accounts** get the guess for a new slot on their next request, and only for that slot: `resolveAccountSchema` guesses each slot once per account (the config's `guessedSlots` records which), saves what it finds, and never guesses over an admin's choices, "Not used" included. Where the guess can't fill the slot, it is `not-set`. If it is optional, the page shows a notice until an admin opens Settings, picks a field (or marks it "Not used"), and saves. If it is required, the gate sends the account back to `/setup/` for just that slot, with everything it chose before intact. The gate reasons from `resolved.issues`, never from "this account has saved something".
- **Renaming a key** in the spec (`start` → `startsAt`) orphans its bindings on every account: bindings for keys the spec doesn't have are ignored, and the slot is `not-set` again. Rename the display `name`, not the key.

### Required, or degrade

Mark a slot `required` only when the app cannot do anything useful without it. Everything else stays optional, and the feature that needs it is hidden or disabled when it resolves to `null`. The difference is what the user sees:

| Slot | Unresolved | What happens |
|---|---|---|
| required | | `ready` is false, the issue is `blocking`, `requireSetup` redirects to `/setup/`, the install hook returns `setupPath`. Without a database: `requireSetup` throws, and the page fails like any other load error. |
| optional | | `ready` stays true, the issue is non-blocking, the page renders. Show `SetupNotice` above the content, and degrade. |

`SetupNotice` (`components/setup-notice.tsx`) lists the non-blocking issues with a link to Settings. It leaves out `not-used`, which means the admin chose "Not used" for an optional slot in Settings: a decision, not a problem. `not-set` (nobody has chosen yet), `not-found` (the chosen field was deleted) and `wrong-type` are worth a notice. Without a database it renders nothing, since nobody using the app could change anything there.

### How bindings and pinned ids interact

`resolveSchema(client, spec, { bindings })` resolves every slot by id and nothing else. The bindings themselves may have come from the first-contact guess, an admin, or both; the resolver doesn't know or care. For each slot, in order:

1. **The account's binding**, if the setup page saved one. An id binds the slot to that collection or field. `null` means "Not used": the slot resolves to nothing and reports `not-used` (blocking only if the slot is required, which the setup page doesn't allow).
2. **The id pinned in the spec**, when there is no binding for the slot (the key is absent from the saved bindings).
3. **Nothing**, otherwise: the slot is `not-set` until an admin sets it. A bound or pinned id that no longer exists on the account is `not-found`; one that points at a field outside the spec's types is `wrong-type`. All three are blocking when the slot is required.

Names never enter into resolution. Two accounts can call the same thing "Start Time" and "Shift Start" and both work (the first by the guess, the second by a choice in setup), and a rename on either changes nothing afterwards.

`resolveAccountSchema(client, spec)` is the same call with the bindings loaded from the config store (or, without a database, from a fresh guess: `resolveByGuess`); `requireSetup` adds the redirect. Resolve with the app's own access, `getTBClient({ accountId })`.

The cache: resolutions are cached per account for five minutes, keyed by the spec's content and the bindings. New bindings miss the cache on their own on every server instance; `invalidateSchema(accountId)` clears the entry for *unchanged* bindings (and the account's cached guess, without a database), so call it after every write to the config store (the setup action does) and in the lifecycle hooks. The caches and the in-memory store all live on `globalThis`, because Next bundles each route separately and a module-level map in the uninstall hook is not the one the page reads.

### The gate

```tsx
import { unstable_rethrow } from 'next/navigation';
import { getTBClient, getTBContext, requireSetup } from '@/lib/teambridge';
import { SetupNotice } from '@/components/setup-notice';
import { schema } from './schema';

export default async function Page() {
  const { accountId } = await getTBContext();
  try {
    const resolved = await requireSetup(getTBClient({ accountId }), schema);
    const start = resolved.collections.shifts.fields.start; // never null past this line when required
    // … render the page, with <SetupNotice issues={resolved.issues} /> above the content
  } catch (e) {
    unstable_rethrow(e); // the redirect travels as an exception
    // log, and show the page's usual error (SchemaNotReadyError lands here too)
  }
}
```

- Every page calls it before reading records. `redirect()` throws, so either keep the call outside your `try`, or open the `catch` with `unstable_rethrow(e)` as above. A `catch` that maps every error to a message turns the redirect into an error alert.
- Without a database there is no Settings page to redirect to, so the gate throws `SchemaNotReadyError` instead. Let it fall into the page's ordinary error state, like any failed load: log it and show the usual "Couldn't load …" message. Its message, for the server log, names the account and what is missing; nothing about it is for the people using the app.
- Don't gate `/setup/` itself, API routes, server actions or the lifecycle hooks. Those use `resolveAccountSchema()` and handle `ready === false` as a result, not a redirect.
- Nothing restricts who reaches `/setup/` or the save action: no role or permission reaches the app from Teambridge yet, so anyone who can open the app can change its settings. Say so in your app's docs rather than inventing a check. When a signed permission claim arrives, gate the page and `saveSetup` on it in one place.

### The config store

`configStore` (`lib/teambridge/config-store.ts`) is the one place per-account state is kept. It chooses its backing store from the environment the first time it is used:

- **Postgres** when `DATABASE_URL` is set. The README's deploy button for several accounts adds the Neon integration, which sets it (with `DATABASE_URL_UNPOOLED`, `PG*` and `POSTGRES_*` beside it) on every environment of the project, so an app deployed from that button keeps its settings from the first request. The store goes through Neon's serverless driver over HTTP, one request per call, so there is no connection pool to keep alive on Fluid Compute. It creates its one table itself, once per instance, with `CREATE TABLE IF NOT EXISTS`:

  ```sql
  account_config(account_id text primary key, config jsonb not null, updated_at timestamptz not null)
  ```

  `set` is an upsert, `get` is `null` for an account with no row, and `delete` is what the uninstall hook calls.
- **Memory** otherwise. It is empty after every restart or deploy and each instance has its own copy, so it is for development only (`next dev`), where the whole flow works against it. A production build without `DATABASE_URL` doesn't save into it at all: it hides Settings (see "Without a database"), and the server log says so once.

Locally `DATABASE_URL` is optional: in `next dev` the memory store is enough to develop against, and nothing in the flow behaves differently. To develop against the real store, pull the project's variables into a file of their own (`vercel env pull .env.development.local`; Next loads it beside `.env.local`) or paste a Neon connection string into `.env.local`. Neon's free plan suspends an idle database after five minutes, so the first query after a pause waits a moment while it resumes.

Whatever the store:

- Keep `AccountConfig` as the stored shape, and add the app's own per-account settings to it rather than inventing a second store. Call `invalidateSchema(accountId)` after every `set`.
- Never cache the store's contents without the account id in the key, and never key anything on `userContext`.

**The app's own tables.** The database is the app's, so its own data goes beside `account_config` in tables of its own, each scoped by account id (one deployment serves every account the app is installed on). The template creates its one table on first use because that table never changes; the app's tables will, so once there are any, manage them with migrations rather than more `CREATE TABLE IF NOT EXISTS`. Drizzle fits this driver: `drizzle-orm/neon-http` over the same `neon()` connection, `drizzle-kit generate` and `migrate` for the migrations, run with the environment loaded, which its CLI doesn't do on its own (`npx dotenv -e .env.local -- npx drizzle-kit migrate`). `account_config` can stay as it is or move into those migrations; the store doesn't mind a table that already exists.

To use a different database, change `chooseConfigStore` in `lib/teambridge/config-store.ts` (a `ConfigStore` is `get`, `set` and `delete`, keyed by account id, and `persistent: true` for a store that keeps data across restarts and instances). The setup page, the gate and the hooks all go through the `configStore` export and don't change.

### Without a database

A production build without `DATABASE_URL` has nowhere durable to save an admin's choices. That is how an app for one account is meant to run (the README's deploy button for one account adds no database), and also what a project whose database was removed, or a host other than Vercel, gets. Saving into memory would look like it worked and then be lost at the next cold start, on one server instance of several, so the app doesn't offer it. `settingsEnabled()` (`lib/teambridge/setup.ts`) is false there, and:

- **Settings is hidden.** The section nav has no link, `/setup/` redirects home, and the save action and the setup page's fields route refuse.
- **Each account resolves from the guess alone** (`resolveByGuess`): the id pinned in the spec when the account has it, or else the one collection and field with each slot's name and type. Nothing is stored. The guess is cached per account for five minutes, but not while it leaves a required slot unresolved, so a fix in Teambridge shows on the next load.
- **When the guess can't fill a required slot, the app fails.** `requireSetup` throws `SchemaNotReadyError`, the page shows its ordinary load error, and the error's message in the server log names the account, the missing slots and the cause. `SetupNotice` renders nothing, so optional slots that don't match just leave their features off.
- **The install hook asks for no `setupPath`**, since there is no setup page to open.

**An app for one account** pins every slot's id in `app/schema.ts` (read them off the account's field list, see "Adding a collection or field"). Then it finds its collections and fields by id, a rename in Teambridge changes nothing, and the name is only a fallback. An app that keeps data of its own in tables (see "The config store") needs the database whatever the number of accounts. When an app for one account goes on a second, add the database (README → "Deployment") and redeploy: Settings appears, and each account's first request saves what the guess was already finding as its starting bindings.

What people using the app see never mentions a database, a deployment, configuration or a workaround: they know Teambridge, not how the app is built, and without Settings there is nothing they could do. The app works or it fails like any other error; the cause goes to the server log, which also notes once that there is no database. `next dev` keeps Settings with the memory store, so developing the flow needs no database; to see a deployment without one, run a production build (`next build && next start`) without `DATABASE_URL`.

### Testing the flow

Standalone (`TB_DEV_MODE=true`) proves most of it: an account whose names match renders at once, with the guessed bindings visible in Settings; an account missing a required name lands on `/setup/` with the rest prefilled; saving redirects home and the page reads through the bindings; the install hook answers with `setupPath` for the second kind of account and without it for the first; the uninstall hook deletes the config, so the next contact guesses again. A production build without `DATABASE_URL` (`TB_DEV_MODE=true next build`, then `next start`) shows the other mode: no Settings link, `/setup/` redirecting home, the page's ordinary error for an account missing a required name (with `SchemaNotReadyError` in the server log), and the app appearing as soon as the name is fixed. Sign a hook by hand with the webhook secret (hex HMAC-SHA256 of `timestamp.body`, headers `x-tb-timestamp` and `x-tb-signature`, trailing slash on the path). What only the embedded app can show: Teambridge opening the app at `setupPath` right after install, and the section nav and URL sync inside the host.

## Project structure

```
app/
  layout.tsx          # Root layout: TBProvider, section nav beside <main>
  nav.tsx             # Section nav (Home, Settings at the foot)
  page.tsx            # ⚠ Example — replace
  loading.tsx         # Skeleton for the page above
  schema.ts           # ⚠ Example — your app's collections + fields (the slots setup binds)
  setup/              # Setup / Settings page: pickers per slot, save action, skeleton
  globals.css         # Alloy tokens + Tailwind theme bridge — keep
  api/setup/fields/   # Fields of one collection + the guess for each slot, for the setup form
  api/teambridge/
    install/route.ts  # Lifecycle webhooks (advisory; install returns setupPath when needed)
    uninstall/route.ts
components/ui/        # shadcn primitives (own them, edit freely)
components/setup-notice.tsx  # Notice for optional slots an account hasn't set, linking to Settings; every page renders it
lib/
  teambridge/         # Teambridge integration — keep
    client/           # TBClient (token cache, filters, listAll, TBApiError)
    schema.ts         # defineSchema / resolveSchema (by id) / guessBindings (by name, once) / invalidateSchema / toWriteValue / readIds
    config-store.ts   # Per-account config behind ConfigStore (Postgres via Neon when DATABASE_URL is set, else memory)
    setup.ts          # resolveAccountSchema / requireSetup (the gate) / initializeAccount (first-contact guess) / settingsEnabled / SETUP_PATH
    lookup.ts         # lookupNames: display names for linked records, cached per account
    router/           # TBRouter (URL sync), TBRecordLink / useOpenRecord / TBRecordEditWatcher
    fetch.ts, url.ts  # tbFetch / tbPath for the /apps/<slug> base path
  utils.ts            # cn() helper
proxy.ts              # Request validation
```

## Common mistakes to avoid

- Adding hex colors or `text-[#...]` arbitrary values. Use the tokens.
- Using `<button>` / `<input>` directly instead of shadcn's `Button` / `Input`.
- Importing fonts other than Geist.
- Editing `app/globals.css` to inject app-specific colors. Extend the Alloy palette there only with semantic justification.
- Treating `app/page.tsx` as the starting point of a real app instead of replacing it.
- Adding `dark:` variants for surface colors that the semantic tokens already handle.
- Setting `min-h-screen` on root containers (breaks iframe sizing).
- Dropping `/` from the matcher in `proxy.ts`. Under `basePath` the catch-all no longer matches the app root, and the dev server renders it as an empty page inside Teambridge while every other page works. Production builds are unaffected, so the bug only shows when developing embedded.
- Building a record detail modal, or opening one with `<Link href="?rid=…">`. Use `TBRecordLink` / `useOpenRecord`.
- Building a form to message people, or opening the broadcast composer with `<Link>` or in an iframe. Use a plain `<a target="_blank">` (see "Broadcasts: link to the host's composer, don't build one").
- Matching collections or fields by name on every request instead of resolving a schema once and pinning ids.
- Rendering a page without `requireSetup()`, so an account that hasn't been set up gets a broken page instead of the setup page; or wrapping it in a `catch` that doesn't `unstable_rethrow` first, which turns the redirect into an error alert.
- Finding a collection or field by name in app code. The one name match is the first-contact guess (`guessBindings`); everything after it is by id.
- Writing to the config store without `invalidateSchema(accountId)`, or keeping per-account state in a module-level map (routes don't share module state; use the store).
- Calling `redirect()` from a Server Action. The proxy drops the redirect header; return a result and navigate in the client (see "Navigation & data fetching").
- Deploying an app for several accounts without `DATABASE_URL`. It still runs, but on the pinned ids and the guess by name alone, with Settings hidden; an account whose names don't match gets an error page. Use the README's deploy button for several accounts, or add the Neon integration and redeploy. An app for one account doesn't need the database: pin its ids instead.
- Telling people using the app about a database, a deployment, configuration or a workaround. They only know Teambridge. When the app can't work, it fails like any other load error, and the cause goes to the server log.
- Filtering or searching over a loaded page in JS when the API can filter, or full-scanning Users/Shifts/Locations per render.
- Reading linked records one by one on every render to show their names, such as an assignee per shift. Use `lookupNames`.
- Writing multi links as arrays, datetimes without a timezone, or read-only fields.
- Working pay out in the app (overtime, penalties, minimums, holiday or differential rates), or writing a worked-out Pay Rate back. Teambridge's pay engine does it; read the result (see "Pay: Teambridge works it out").
- Catching Teambridge errors and returning empty data.
- Error copy that says the app can't connect to Teambridge.
- Using `userContext` in a cache key, or leaving `accountId` out of one.
- Parsing `userContext` (`X-User-Context`) or reading an id out of it. It is opaque: forward it untouched, and take the person from `ctx.userId`.
- Building a `TBClient` without its account (`new TBClient` by hand) — it works until the app is installed on a second account. Use `getTBClient()`.

## When in doubt

If a component or pattern doesn't have a shadcn equivalent already in this template, prefer composing it from existing primitives over reaching for new dependencies. When stuck on visual choices, lean on the semantic tokens (`bg-muted`, `text-muted-foreground`, etc.) — they're calibrated to match Alloy without you needing to remember the exact values.
