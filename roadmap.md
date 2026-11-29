# Account and cloud library scope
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
- [ ] Complete Paddle onboarding and checkout approval. Readiness recheck: Paddle still returns `transaction_checkout_not_enabled`; no payment was submitted.
- [ ] Configure the live Paddle notification destination at `https://driniarranges.app/api/public/paddle-webhook` and securely replace the signing secret with that destination's secret. Readiness recheck: Paddle lists no notification settings; the published endpoint rejects unsigned requests with HTTP 401.
- [ ] Verify approved-domain overlay checkout, signed notification delivery, a purchase, and a real portal session. Blockers: Paddle onboarding/checkout approval and notification destination setup. Published `/pricing` responds HTTP 200; no payment or publication performed in this recheck.