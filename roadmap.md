# Account and cloud library scope
## Current requests
- [ ] Revise the 60-second Reel to open driniarranges.app in a new browser tab and show real desktop-layout website footage within vertical 9:16; retain approved intro and music. Rendering delegated; awaits completed video and checks.
- [x] Restore readable instrument names on white score examples in dark mode; landing and Studio browser checks pass, build OK, all 151 tests pass.
- [x] Render and verify the approved 60-second vertical Reel using the previous intro, real website features and extended existing music; delivered at `media/videos/driniarranges_web_showcase_reel_60s.mp4` (1080×1920, 30 fps, exactly 60.000 s, AAC stereo). Frames sampled every 2.5 s and at every scene change; audio measured at −1.6 dBFS true peak, −13.1 LUFS, no silent gaps. Not watched in real time or listened to.

## Sheet Music Shop
- [x] Add owner admin role, products, verified purchases, and PDF storage. Preview bucket is private because workspace policy blocks public buckets; published previews use expiring read-only links.
- [x] Add server checkout, signed payment handling, protected downloads, and stamped admin uploads.
- [x] Add shop, product detail, purchases, admin pages, EN/SQ navigation, and legal notes.
- [x] Verify shop permissions, PDF stamping, payment matching, existing tests, and browser flows; all 123 tests pass. Authenticated draft upload, preview, download and edit succeeded; non-admin uploads/downloads, forged purchases and admin grants were denied. Visual PDF inspection confirmed both pages retain original footers, have no overlap, and preview has the diagonal watermark. Temporary draft/files and test role removed; no products remain.
- [ ] Finish an actual shop payment and signed notification after Paddle approval; add `transaction.completed` to the live notification destination.
- [ ] Switch sheet-previews to public if the owner enables public buckets in workspace Privacy & Security; secure previews already work without this.

- [x] Email/password, Google, login and password recovery with EN/SQ text.
- [x] Profiles and saved scores with owner-only policies and signup trigger.
- [x] Preserve the synchronous library API; add account cache, migration and deletion.
- [x] Verify authenticated migration, new saves, reload, opening, confirmed deletion, sign-out, signed-out access denial, and unchanged protected files; 15 targeted tests cover account and cache rules.

Verification limitations: Google browser authorization, delivered signup/reset emails, and a real password recovery session were not exercised. Account and recovery calls were tested with mocked responses; storage was exercised with a real temporary account.

# Custom Paddle Billing
- [x] Implement custom credential configuration without Lovable Payments; environment configured for live use. Secure entry instructions are in PADDLE_SETUP.md (no secret-request form offered here).
- [x] Implement idempotent EUR catalog setup: Pro €29.99 weekly, Studio €59.99 monthly, no Free product; persisted environment-scoped IDs and setup leases.
- [x] Wire signed-in overlay checkout on pricing and landing cards, login return, success notification and plan refresh.
- [x] Add signed webhook, account/subscription mapping and customer portal with EN/SQ text; preserve plan protection and limits.
- [x] Verify signature/status/catalog rules, rollback-only database mapping and access rules, and signed-in/out browser flows; provide exact webhook URL and domain-approval instructions in PADDLE_SETUP.md.
- [x] Owner credentials configured securely: PADDLE_API_KEY, PADDLE_CLIENT_TOKEN, PADDLE_ENV, and PADDLE_WEBHOOK_SECRET.
- [x] Create Pro and Studio in the owner's Paddle account and connect pricing to their persisted production price IDs. Verified EUR 29.99 week/1 and EUR 59.99 month/1 via Paddle API; 26 Paddle tests pass.
- [x] Exercise both pricing buttons while signed in; diagnose the provider refusal without submitting a payment. Paddle returns transaction_checkout_not_enabled because account onboarding is incomplete.
- [x] Enable Paddle for this project (user request 2026-12-07): built-in payments re-checked with seller country XK — Lovable reports no built-in Paddle and no built-in Stripe for this project, so the owner's own custom Paddle Billing integration stays as the payment path.
- [ ] Complete Paddle onboarding and checkout approval. Readiness recheck 2026-12-08: Paddle still returns `transaction_checkout_not_enabled` on a Pro-price transaction probe; no payment was submitted.
- [ ] Configure the live Paddle notification destination at `https://driniarranges.app/api/public/paddle-webhook` and securely replace the signing secret with that destination's secret. Readiness recheck 2026-12-08: `GET /notifications` returns 0 destinations; the published endpoint rejects unsigned requests with HTTP 401.
- [ ] Verify approved-domain overlay checkout, signed notification delivery, a purchase, and a real portal session. Blockers: Paddle onboarding/checkout approval and notification destination setup. Published `/pricing` responds HTTP 200; no payment or publication performed in this recheck.
- [x] Enable Paddle for this project (user requests 2026-12-07 and 2026-12-08): built-in payments re-checked with seller country XK — Lovable reports no built-in Paddle and no built-in Stripe for this project, so the owner's own custom Paddle Billing integration stays as the payment path.
