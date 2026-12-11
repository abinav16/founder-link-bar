# Paid same-domain listing repair
- [x] Restored BuildWhatter as pending with fresh ID `0f4b14a2-e1f1-49e8-a3c5-b8f1e53c4360`; consumed only verified $9.99 payment `pay_0Ntgb4pT7ikyg0AJa4p9M`, closed the corrected draft and confirmed its submitted event.
- [x] Key application installation IDs by normalized site path; preserve legacy same-site drafts and explicit paid-return IDs, rotating only for a site change or established other-path ownership. Ten installation-ID regression tests cover retries and cross-product changes.
- [x] Seven installation-ID tests plus 15 checkout/submission tests pass; signed-in admin shows BuildWhatter as the sole pending listing with no page errors. The BuildWhatter page must install its own new snippet before approval; Pinforge is unchanged.

# Phone widget stats
- [x] Add `/api/public/widget-stats` with a required `x-widget-token` check before privileged access and aggregate-only JSON for total accounts and startup rows.
- [x] Add `signups_today`: accounts created since midnight Asia/Kolkata (UTC+5:30), all existing fields preserved.
- [x] Saved `WIDGET_TOKEN`; authorized preview request returned HTTP 200 with `{"users":436,"startups":182}`, exactly matching database counts. Missing/incorrect tokens return 401, four tests and typecheck pass, and the preview build is clean. Publish for phone use.
- [x] Added approved, pending and rejected startup totals plus active approved widgets with a visible heartbeat inside the shared 24-hour proof window. Authorized preview request returned HTTP 200 with `{"users":436,"startups":182,"approved_startups":73,"pending_startups":0,"rejected_startups":109,"active_widgets":45}`; missing/invalid tokens return 401, five tests pass and the preview build is clean. Publish for phone use.

# Homepage orbit redesign
- [x] Replace flat circles with tilted dimensional tracks and realistic circular startup-logo badges; preserve all approved startups, monochrome presentation, responsive layout and reduced-motion behavior.
- [x] Verified desktop/mobile composition, readable controls, no overflow or page errors, two orbit tests, normal motion, pixel-identical reduced-motion canvas and a clean preview build.

# ChatGPT Ads signup measurement
- [x] Report new StartupBar account registrations to OpenAI’s Conversions API (`registration_completed`, opaque SHA-256 event ID, no customer/value fields) from an authenticated server function using the saved `Conversion_key`, with zero browser pixel or script loaded. Covers newly created OAuth/auto-confirmed accounts (within 60s) and newly confirmed email accounts (within 15m of signup); excludes returning logins and startup submissions.
- [x] Use the confirmed no-banner route: skip EU/EEA, UK, Switzerland, Canada and unresolved regions; respect GPC and refusals, with a privacy-page opt-out. Existing analytics unchanged.
- [x] 22 tests pass; live preview confirms zero browser requests to OpenAI, updated privacy disclosure, opt-out persistence across reload, no mobile overflow, no page errors and clean build. Validation (`validate_only: true`) and one clearly labeled test event (`reg_test_startupbar_1795378231946`) both returned HTTP 200 `{"accepted_events":1}` from OpenAI.
- [ ] Publish the app, confirm the test event appears in OpenAI Ads Manager Event Stream with a matching `registration_completed` conversion definition, and test a real signup from an eligible region. Real signup receipt, attribution and optimization eligibility remain unverified; no campaign spend authorized.

# AI editor setup
- [x] Add copy-ready Cursor, Windsurf and Claude Desktop configurations to the MCP guide, with OAuth guidance, native/bridge distinctions and homepage app labels.
- [x] Three configuration tests pass; all three tabs copy valid JSON with the canonical endpoint, desktop/390px layouts fit without page errors, and preview build is clean. Actual external editor authorization is not verified; no auth or MCP server behavior changed. Publication required for live pages.

# Minor site audit repairs
- [x] Add founder-photo fallbacks, deduplicate logo retries and give map logos graceful fallbacks, including failures before hydration.
- [x] Recheck the reported stale stored logo: it now returns HTTP 200, so no data was changed. Keep Google sign-in enabled; optional One Tap handles browser refusal and no longer restarts on every public navigation. Google’s own no-account warning cannot be removed by the site.
- [x] 26 regression tests pass; real Network, Leaderboard and profile pages show initials with all external images blocked at 1280/390px, without broken images, overflow or page errors. Normal homepage images load; preview build clean. Live updates require publication.

# MCP submission repair and click-pack booking
- [x] Fix composite draft conflict targeting; actual World of Messages application saved, resumed with the same ID and opened in signed-in /apply with the $9.99 additional-listing handoff. No submission or charge.
- [x] Share owner-authorized checkout with book_guaranteed_clicks; twelve-tool guide and catalog updated. 32 tests pass and preview build clean. Real-account 100-click $49 checkout opens the secure payment page; pending order reads back through caller permissions. No payment made or delivery granted. Existing Cloud/auth/Dodo reused; no new services. Hosted revision and external OAuth await republishing.

# MCP guide SEO
- [x] Strengthen title/descriptions, self-referencing social URL and technical-article/breadcrumb structured data. Anonymous HTML verifies one canonical, all metadata, crawlable full tool reference and valid JSON-LD; existing sitemap includes the guide exactly once with no fabricated dates, five tests pass and preview build is clean. SEO scanners are stale with no failing rows returned; Google indexing is not verified. Live changes require publication.

# MCP documentation and announcement
- [x] Add /docs/mcp with connection instructions, all eleven tool arguments/limits, examples, workflows, permissions, safety and troubleshooting; unique SEO, canonical, sitemap and assistant index updated. Four sitemap tests pass; preview sitemap includes the guide.
- [x] Add a shared animated below-header announcement outside sticky navigation; Network link opens the guide, copy gives the exact MCP URL, tool filters/details work, and 360/390/768/1375px fit with no runtime errors; preview build clean. Banner says MCP is here, not that the newest tools are live: published endpoint requires login and discovery responds, while eleven-tool hosted catalog and external OAuth remain unverified pending publication.

# Expanded founder AI actions
- [x] Add owner-only editing, removal confirmation handoff, installation diagnosis, campaign status and equal-length UTC performance comparisons; preserve review, payments and human deletion confirmation. Logo tool accepts existing own-folder uploads; new images use Account upload.
- [x] Verify tool guards with 21 passing tests, real-account campaigns, both owned startups' comparisons, installation response, unchanged edit and removal handoff. Account opens real listing confirmation and Cancel preserves it; desktop/390px fit, no runtime errors, build clean and eleven-tool catalog extracted. Actual destructive deletion and changed-text write not exercised against production; hosted OAuth verification still requires republishing as tracked below. No new services enabled; existing Cloud/auth reused.

# Agent tool upgrade
- [x] Add draft-first startup submission, matching-ID installation check and transactional credit/pending creation; first/additional/duplicate guards tested, existing application handoff preserved. Actual new listing submission, notifications and live payment not exercised.
- [x] Replace raw heartbeat output with cautious bar status; add received/delivered traffic, click-pack progress, category search, leaderboard and multi-startup positions. Six-tool catalog extracted, 26 tests pass, existing account's two listings/performance/positions read through caller RLS, dashboard visible and anonymous MCP rejected; build clean. Existing Cloud/auth/OAuth reused; no new services enabled. External OAuth publication/consent verification remains in the earlier open task below.

# SEO and policy alignment
- [x] Audit page metadata and crawl controls; add Advertise to the existing sitemap, paginate approved non-banned public profiles, surface failures, remove generated lastmod, correct canonical/OG URLs and pricing offers, and replace retired AI-search product copy. Preview sitemap returns 97 URLs including 87 real profiles; four sitemap tests pass. Google Search Console is not linked, so Google indexing/submission remains unverified.
- [x] Align Terms and Privacy with current sponsorships, Supporter benefits, public profiles, assistant access and actual analytics/storage. Nine public pages and a real startup profile read back, policy sections fit desktop/390px, 34 sitemap/product tests pass and build is clean. Existing root hydration warning observed; no tracking, billing, access or consent behavior changed. Updates require publication to reach the live site.

# Welcome page redesign
- [x] Preserve the hero exactly; redesign the remaining homepage and footer with monochrome visuals, real startup logos, interactive exchange, live network map, signup journey, options and FAQ. Verified video playback/pause, step selection, FAQ expansion, 390/768/1631px fit, no runtime errors and 19 pricing/signup tests; payments unchanged.

# Current Guaranteed Clicks mockups
- [x] Remove laptop rails and phone featured strip; update shared application pricing previews with the current centered Network pill/proof column and Leaderboard activity/position columns, and replace retired placement copy. All three laptop/phone slides verified with entered startup details; 390px page fits, 18 preview/checkout tests pass and preview build is clean. Payment logic unchanged.

# Retired featured slots
- [x] Remove dashboard/account badges, booking/waitlist dialog, return watcher, unused rails and monthly-slot highlight queries; preserve current Gold/click-pack data and legacy owner-only billing cancellation/history. Signed-in dashboard, click-pack dialog, real legacy Account record, four public pages and 390px fit verified; 23 checkout/banner tests and preview build pass. No live subscription cancelled or payment records deleted; retired checkout remains blocked by the existing 410 response.

# Mobile page optimization
- [x] Improve Network, Leaderboard, Advertise, campaign setup and Pricing phone layouts; verified 360/390/430px fit, search, ranking/range controls, newsletter diagram, click-pack selection, signed-in campaign duration and desktop fit without runtime errors. Banner/milestone/checkout tests pass; Supporter uses its native test runner. Prices and ranking remain unchanged.

# Network milestone scrolling
- [x] Lock the right column during page scrolling and scroll milestones internally; seven-day UTC history uses existing daily counts with no guessed crossing dates. Four date/crossing tests, desktop fixed-position/internal-scroll checks, real startup profile readback and phone fit pass.

# Campaign setup redesign
- [x] Redesign /advertise/new with a wide monochrome workspace, format choices, live preview and order summary; verified signed-in real image uploads/readback, device and section switches, 4-week $196 summary, enabled payment and 390/768px fit; five banner tests pass. No payment initiated; temporary uploads removed.

# Agent integrations
- [x] Enable OAuth and protected MCP with own-startup and network-search read tools; add WebMCP directory/leaderboard reads. Catalog extraction, two redirect tests, clean build, signed-in return, readable consent errors and rejection of anonymous/copied-session MCP access verified. Cloud/auth and asymmetric signing were already present; OAuth server newly activated.
- [ ] Republish and verify actual approve/deny plus OAuth tool reads on the canonical site; provider rejects localhost consent with unauthorized request origin. No auth policies were weakened. Native WebMCP registration cannot be inspected in the installed browser, which lacks the API.

# Advertise presentation
- [x] Match placement diagrams to current Network, Leaderboard and profile layouts, with skeleton content and detailed branded ad examples; verified all selectors and 360/390/768px fit without runtime errors.
- [x] Remove the Advertise-only gold shimmer and customize top artwork and placement diagrams with StartupBar branding; verified static highlight, working placement switches and 360/390/768px fit without runtime errors.
- [x] Replace generic format cards with detailed website-style placement diagrams; verified all banner/gold switches, signed-out campaign handoff and 360/390/768/1630px fit, with no page runtime errors. Payment rules remain unchanged.
- [x] Replace the narrow centered Advertise page with full-width monochrome sections, product previews and clear campaign links; verified 1280/1631px desktop and 360/390px phone fit, expanded FAQ and signed-out campaign sign-in redirect without runtime errors.

# Application snippet email
- [x] Convert banners to $49/week for 1–52 weeks; connect Dodo, update public/setup/admin views, enforce approval-based dates and expiry, and stop CPM debits. Five rule tests pass; signed-out sign-in gate, signed-in uploads, mobile fit and live four-week $196 checkout verified without paying. Actual paid webhook/approval cycle remains untested; unpaid verification campaigns removed.
- [x] Approve Phoenix Command without sending approval emails and pin the Step 2 order while installation content scrolls; verified approved status and signed-in stationary order at desktop and 360/390px phone widths.
- [x] Check live booked newsletter Sundays, default to the next available Sunday, and enforce one active booking per issue; verified live availability, calendar, database index and 20 tests. Paid checkout remains blocked by the missing Dodo products below.
- [x] Match newsletter device previews to the weekly email, focus on the clicked option and save a preferred Sunday date in the application draft; verified selection, nine-second focus, reload, click switching, phone fit and 16 tests. Date is a preference, not a reservation; paid booking remains pending below.
- [x] Add one-tap email on free application Step 2 for signed-in founders; preserve guest Step 1 handoff and sign-in gate. Verified signed-in desktop resume, real email send to the owner's inbox (HTTP 200 + visible confirmation), guest restoration, phone fit, full script/backlink email template and six passing recipient/delivery tests.

# Application placement options
- [x] Add Free and annual-price badges and keep the desktop preview visible while the form scrolls; verify all three selections and full preview visibility at desktop size, plus narrow-screen fit.

# Automatic widget blending
- [x] Detect host colors, sync theme changes and apply readable colors across the full widget without snippet changes.
- [x] Verify live embedded desktop/phone theme changes, real startup picks, info controls and 36px compact height with no runtime errors; all 15 palette/loader/conversion tests pass.

# Weekly snippet reminder
- [x] Verify installed snippet evidence and conditionally include the reminder in weekly stats; preserve delivery safeguards, pass 13 email/snippet tests and eight monitoring regressions, preview both states on desktop/phone, and verify live snippets for VerifiedMRR and NotepadPlus without sending emails.

# Startup categories
- [x] Add a shared category selector to applications and owner editing, with validated storage.
- [x] Display categories on startup profiles and filter the network directory; verified signed-in save/reload, public profile readback, reversible restoration, and desktop/phone layouts; ten tests pass.

# Partner signup attribution
- [x] Match application Step 2 to Step 1's width and reuse the compact dashboard tracking design; verify signed-in copy/view/review/save draft flow and stable 208px/368px desktop/phone footprint without submitting or paying.
- [x] Audit and align Terms, Privacy Policy, FAQ and public signup-tracking documentation; verify visible disclosures, FAQ controls and links, and 13 attribution/consent tests (preview has a pre-existing root hydration warning).
- [x] Enforce the overview footprint for every signup card state and verify overview → connect → review → saved results on the signed-in dashboard.
- [x] Restore the original signup card footprint across inline steps and results; verify compact content, transitions and phone layout.
- [x] Replace popup setup with inline two-step signup-system connection, unified instructions and saved results; verify signed-in save/readback, copy, test/info views and narrow-screen flows.
- [x] Simplify signup reporting and setup using the supplied animated reference; verify signed-in save/readback, reporting details, test view and phone alignment.
- [x] Add optional owner-controlled setup during application and in the dashboard.
- [x] Add anonymous referral tokens, success-page reporting and signed server confirmations with deduplication.
- [x] Add honest conversion reporting, health states and weekly-email results within existing safeguards.
- [x] Verify ownership, attribution boundaries, retry behavior and desktop/phone alignment (owner test referral read back; no real partner signup claimed).
- [ ] Activate on partner websites after publication and partner consent/success-page or signed-event setup; waits on publication and each partner’s integration.

# Startup profile improvements
- [x] Show all public startups per vouching founder with stacked circular logos and individual startup links.
- [x] Verify multi-startup vouches against live profile data and narrow-screen layout.
- [x] Add seven-day traffic and honest momentum comparisons.
- [x] Add verified founder vouches with secure write rules.
- [x] Add three related network startups and owner stats sharing to X.
- [x] Verify public and signed-in flows, mobile layout, and rule tests.

# Exit recommendation
- [x] Replace the floating card with a fluid bar extension and expressive logo mascot.
- [x] Verify extension opening, closing, themes, placements and host-page interaction.
- [x] Add restrained same-startup recommendation with accessible close and tracked visit link.
- [x] Add desktop exit detection, session cap, host opt out, and safe overlay sizing.
- [x] Verify live interaction, both placements, themes, and narrow screens.

# Widget visibility regression
- [x] Reproduce the empty bottom bar on Orgledge and identify clipped content.
- [x] Restore the compact row to normal flow without changing the attention effect.
- [x] Verify live picks, both placements and themes, info-panel controls and dismissal.

# Monitoring corrections
- [x] Correct chart chronology and verify daily/monthly arrays.
- [x] Make 24-hour totals and chart buckets use the same rolling window.
- [x] Retain 200 visitors during realtime updates and test the limit.
- [x] Require actual iframe evidence for native installs and verify blocked scripts.

# Weekly email redesign
- [x] Replace the gold/italic email with a clean monochrome layout and individual startup logos.
- [x] Verify the rendered email at desktop and phone widths.

# Supporter pricing and trial
- [x] Add one complimentary Sunday sponsorship after the first confirmed annual payment, with owner-only dashboard booking and retry-safe credit handling; verified signed-in booking/readback on desktop and phone and 32 tests. Temporary verification records removed; actual annual payment and notification delivery not exercised.
- [x] Update all current Supporter prices and disclose the seven-day free trial.
- [x] Align activation, expiry and cancellation with Dodo's actual trial/billing dates.
- [x] Ensure all Dodo payment paths use live credentials and products.
- [x] Test trial rules and verify live checkout without making a payment.

# Consistent email design and sender
- [x] Match active app and authentication templates to the monochrome weekly summary.
- [x] Set the requested sender and safe non-authentication CC without duplicate copies.
- [x] Verify rendered templates and sending rules (desktop/phone previews, CC tests, unsigned webhook rejection; no live emails sent).- [x] Apple-style plan picker on /apply (Free, guaranteed clicks, newsletter add-on, No Bar Supporter)
- [ ] Charge click packs and newsletter spot through Dodo after verification (needs Dodo products created)
- [ ] Featured rotation by remaining clicks + sponsor card in Sunday digest

# Startup City
- [x] Replace the network capsule with individual verified startup buildings, logo signs, planted streets and camera controls; directory and analytics unchanged.
- [x] Verified all 73 startup buildings render at 1333px and 390px; zoom/reset and real BuildWhatter selection work without overflow or page errors. Device GPU performance remains unmeasured.

- [x] Refined Startup City with pill framing, inset controls, irregular glass towers, soft shadows and real logo signs independent of canvas CORS; desktop/mobile city, startup selection and camera controls verified without overflow or runtime errors.

- [x] Replaced the square slab with an organic waterfront, circular neighborhoods, civic gardens and seven colorful architectural styles. All 73 logo buildings, startup selection and camera controls render without overflow or page errors at 1333px/390px; real-device GPU smoothness remains unmeasured.
