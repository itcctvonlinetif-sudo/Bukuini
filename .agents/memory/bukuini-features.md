---
name: Bukuini DB schema and feature additions
description: New fields added to users table and messages; new settings table; key frontend pages added.
---

## DB Schema additions (June 2026)

### users table — new columns
- `phone`, `address`, `instagram`, `tiktok`, `facebook`, `twitter`, `youtube` — all text, nullable
- `is_onboarded` — boolean, default false
- `is_admin` — boolean, default false

### messages table — new column
- `image_url` — text, nullable (allows image/video sharing in chat)
- `content` — now has `default("")` so messages can be image-only

### site_settings table (new)
- `key`, `value`, `updated_at` — upsert-based key/value store for admin settings

## Backend route additions (admin.ts)
- `GET /admin/users` — lists all users with all fields (admin only)
- `DELETE /admin/users/:id` — deletes a user (admin only)
- `PATCH /admin/users/:id` — toggles isAdmin (admin only)
- `GET /admin/settings`, `PATCH /admin/settings` — site settings CRUD (admin only)

## Frontend pages added
- `/onboarding` — collects name, address (required), phone (required), social media (optional)
- `/admin` — admin dashboard with user list + site settings editor

## Important: type casts needed
Since the OpenAPI spec was NOT updated and codegen NOT rerun, new fields (phone, address, social media, isOnboarded, isAdmin) require `(me as any).fieldName` and `as Parameters<...>["data"]` casts in frontend code.

**Why:** Running codegen after every backend change is expensive; as-any casts are the pragmatic workaround until a full codegen pass is done.

## Groups feature (added)
- DB: `groups` table (id, name, createdAt) + `group_members` table (id, groupId, userId, title, createdAt; unique constraint groupId+userId)
- API routes in `artifacts/api-server/src/routes/groups.ts`: `GET /api/users/me/groups`, admin CRUD at `/api/admin/groups` and member management at `/api/admin/groups/:id/members/:mid`
- Admin tab "Grup": create/delete groups, inline user search to add members with custom title/jabatan, edit title inline, remove members
- Feed right sidebar: `GroupsWidget` — colored circle icons per group, click → modal with members (avatar, name, title, profile link, chat shortcut to /messages?userId=X)

## Comments bug fix
`useGetComments` returns `Comment[]` directly (not `{ comments: [] }`). Fix: use `comments` variable as array. Also hook must be called with `id` (number), not `id.toString()`.

## Custom sign-up flow
`auth.tsx` `SignUpPage` uses Clerk `useSignUp` 3-step: (1) email+password → (2) name/phone/address → (3) email verification code. After `setActive`, saves profile via `PATCH /api/users/me` with `isOnboarded: true`, redirects to /feed. New users bypass the /onboarding page.
