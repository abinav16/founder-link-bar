<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Report OpenAI registration conversions through an authenticated server function behind the shared browser consent gate, without loading OpenAI's browser pixel; validate account freshness and event-ID derivation server-side so no customer matching or third-party form scraping runs in visitors' browsers.

- Keep StartupBid overview panels in its route and define their visual tokens and animations in the global stylesheet, so live data remains separate from presentation.
- Keep leaderboard ranking controls in the route with accessible design-system buttons and a global CSS selection indicator, so presentation changes leave ranking data untouched.
- Keep homepage promo playback in a dedicated component with CDN media, native video events and custom accessible controls; load video only on demand to protect homepage performance.
- Use SiteHeader for all site navigation, including policy and account pages; application progress and admin tools use its children slot so navigation stays consistent without losing page-specific controls. Embedded widgets and callback endpoints do not render site navigation.
- Share the featured-glass treatment and semantic featured color tokens across desktop slot cards and compact banners; keep card links separate so profile and founder actions remain accessible.
- Use content-sized featured cards with flexible empty slots in a viewport-bounded scrollable desktop rail, so complete listing text remains accessible without wasting available space.
- Keep exit detection in the host loader and the compact attention effect in the widget route; authenticate frame messages and keep the compact row in normal flow so both placements remain visible and info-panel height is measured correctly.
- Detect host widget colors in the existing loader, validate contrast in a browser-safe palette module, and derive every widget surface from global CSS tokens; send live updates only to the widget origin without reloading or changing analytics.
- Homepage and application previews share the site palette probe and widget contrast validation; probes read bounded same-origin stylesheets and resolve root CSS variables before theme metadata, because browser chrome colors need not match the visible page. Preserve the application preview across placement switches so detected colors are not reset.
- Keep the application details preview in a viewport-sized sticky grid with a flexible site surface and content-sized labels and benefits, so the form scrolls without hiding preview content behind navigation or adding a second scrollbar.
- Keep profile insights in a dedicated public RPC and vouches behind database-enforced founder eligibility and ownership rules; use daily rollups rather than raw analytics scans to keep profiles fast.
- Vouch rows expose each founder's approved, non-banned startups through the profile insights RPC; keep legacy single-startup fields for deployed-client compatibility and provide separate accessible profile links.
- Share the live visitor history limit across seed, realtime feed and map pins so incoming visits preserve the same history window.
- Native-widget detection requires an actual iframe source, not CSP permissions or slot placeholders, so blocked loaders cannot bypass script checks.
- Admin "Removed" requires both a negative page scan and no widget heartbeat inside the shared proof window, because static scans miss bundled and inner-page installs while heartbeats come from the running bar.
- Dashboard RPC values and labels use oldest-first UTC periods; rolling-day totals and buckets share identical boundaries so charts accurately represent their selected range.
- Keep weekly digest rendering in a pure adjacent template module with inline email-safe tokens, separate from recipient selection and sending, so presentation can be previewed without sending emails.
- Verify static snippet evidence per startup immediately before weekly composition and store it in service-only snippet_install_checks; preserve prior evidence on unreachable scans so reminders do not mislabel updated sites or change send frequency.
- Share app-email delivery policy and monochrome shells independently of send triggers; authentication templates share a React Email layout and never copy access links or security codes to another recipient.
- Supporter has no free trial: checkout sends trial_period_days 0. Use the shared Supporter price constant in public copy and Dodo's next billing date for membership expiry, and end benefits when Dodo puts the subscription on hold, so failed payments and webhook retries never grant unpaid years; all Dodo paths use live-only credentials and webhook verification.
- Keep partner attribution in dedicated owner-scoped settings and service-only event tables; hash referral capabilities, enforce expiry and deduplication in the database, isolate consent-gated browser reports from widget rendering, and distinguish signed partner confirmations from success-page reports so proof never implies independently audited signups.
- Share a server-first two-step signup setup and one instruction generator between application and inline dashboard views; size every dashboard state from the same CSS footprint, never from measured results content, with scroll confined to detailed instructions or lists and global CSS transitions; keep key handling owner-authenticated so presentation cannot change attribution logic.
- Keep application signup tracking in a draft-only wrapper around the shared compact setup and journey, so it matches the dashboard without creating keys or saving settings before a startup exists.
- Keep application Step 2 in a viewport-height flex shell with installation-only scrolling and a non-scrolling order grid track; this pins payment controls without overlaying instructions on desktop or phones.
- Share the startup category vocabulary and selector across application, owner editing and directory filters; validate stored values in the database and leave legacy listings uncategorized rather than guessing their category.
- Banner sponsorships use server-priced weekly quantities, payment-verified review and atomic approval timestamps in ad_campaigns; equal random rotation and expiry checks govern serving, while service-only events count analytics without debiting money. Side featured rails stay retired.
- Advertise uses DashboardLayout's opt-in full-width canvas and a pure placement-guide component with fixture-only page diagrams and global presentation tokens, so examples never record campaign analytics or change payment logic.
- Founder MCP writes use caller-scoped ownership checks and existing edit review; removal hands off to Account's human confirmation, preserving billing records and preventing assistant-driven irreversible deletion.
- MCP comparisons use bounded per-startup daily reads over equal complete UTC windows, excluding today, so database response caps and partial days cannot distort comparisons.
- Keep the MCP guide in its public content route with browser-safe reference data; shared announcements follow SiteHeader outside its sticky box so existing page offsets remain unchanged.
- Keep editor MCP configurations in browser-safe reference data and copy them through a dedicated setup view; distinguish native remote connections from local OAuth bridges so documentation never suggests sharing account tokens.
- Website and OAuth MCP click-pack bookings share an owner-authorized server checkout helper and payment-verified fulfillment, so assistants can return checkout links without granting reach or charging users.
- Share deduplicated startup logo sources across canvas and image views, and use the design-system Avatar fallback for founder photos, so failed external media cannot produce repeated retries or broken portraits.
- Phone stats use `/api/public/widget-stats`; verify `x-widget-token` before loading admin access and return aggregate counts only, so public callers cannot reach private user records. `signups_today` counts accounts created since midnight Asia/Kolkata using a fixed UTC+5:30 day window.
- Pin install IDs by site path; preserve same-site draft and paid-return IDs because legacy host pins alone cannot prove another product owns the snippet.

- Lazy-load client-only Startup City from approved rows and global tokens; cameras never change analytics.
