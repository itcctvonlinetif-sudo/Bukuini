---
name: Bukuini admin access bootstrap
description: How to make the first admin user; admin dashboard behavior.
---

## Bootstrapping the first admin

There is no self-promotion UI. The first admin must be set directly in the database:

```sql
UPDATE users SET is_admin = true WHERE id = <user_id>;
```

Or by username:
```sql
UPDATE users SET is_admin = true WHERE username = '<username>';
```

## Admin dashboard behavior
- Route: `/admin`
- Access check: `me.isAdmin === true` (from GET /users/me response)
- Non-admins see a polite "Akses Ditolak" message
- Admins see: user table (all users, delete, promote/demote admin) + site settings (title, logo URL)
- Admin link appears in the header dropdown only for admin users

**Why:** Simple role check via DB column; no separate auth system needed for MVP.
