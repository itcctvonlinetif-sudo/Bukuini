---
name: Bukuini onboarding flow
description: How new user onboarding works and the redirect guard mechanism.
---

## Flow
1. User signs up with Clerk
2. JIT user creation sets `is_onboarded = false` in DB
3. `OnboardingGuard` (in App.tsx) wraps every `ProtectedRoute`
4. Guard calls `useGetMe()`, checks `(me as any).isOnboarded`
5. If false → redirects to `/onboarding`
6. Onboarding form collects: displayName (required), address (required), phone (required), social media (optional)
7. On submit: `PATCH /users/me` with `{ ...fields, isOnboarded: true }`
8. Redirect to `/feed`

## Existing users fix
On first deployment of this feature, all pre-existing users must be marked as onboarded:
```sql
UPDATE users SET is_onboarded = true WHERE is_onboarded = false;
```
This was done once (June 2026) for 2 existing users.

## Onboarding page location
`artifacts/bukuini/src/pages/onboarding.tsx` — 2-step form, step 1 = personal info, step 2 = social media.

**Why:** Two-step wizard reduces form fatigue; social media step is optional so it doesn't block completion.
