# End-to-end tests

The customer-flow test walks one plan from the landing page to a booked event, switching between
a guest, the customer and a Mehflix team member.

Needs the API (with a seeded database) and the web app running, and test sessions for the seeded
`customer@mehflix.pk` and `coordinator@mehflix.pk` accounts, because local Supabase SMS sign-in is off.
Mint them from `api/` (tokens are signed with `SUPABASE_JWT_SECRET`, valid 2 hours):

```bash
cd api && pnpm e2e:tokens > ../apps/web/e2e/.tokens.json
cd ../apps/web && E2E_BASE_URL=http://localhost:3000 E2E_TOKENS_FILE=e2e/.tokens.json npx playwright test
```

Each run books the seeded venue on a random future date, so run it against a local or test database only.
