# Gabes Adventure: Supabase

The Postgres schema and row-level security behind the team app ([ADR-0034](../../../../docs/adr/0034-gabes-adventure.md)). Until a hosted project exists, the app runs on its demo park and never calls Supabase.

| File                                                     | What it holds                                                                                   |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `migrations/…_gabes_core.sql`                            | Roles and permissions, staff, activities, the check log, `private.has_permission()`, the guards |
| `migrations/…_checklists.sql`                            | `checklist_item`, `save_checklist()`, `check_event.answers`                                     |
| `migrations/…_rota_permission.sql`, `…_board_inputs.sql` | `rota.manage`, `wind_reading`, `duty`, `save_rota()`                                            |
| `seed.sql`                                               | The demo park's five activities, for local development, with no staff                           |
| `spec/security.spec.ts`                                  | The migrations and seed run against PGlite, acting as each person                               |
| `spec/supabase-stand-in.sql`                             | The bits of Supabase the tests stand in for: API roles, `auth.uid()`, storage tables            |

## Who can do what

Rights are **rows**, edited in the admin panel: a role has permissions, a person has one role.

| Role       | Permissions                                                                                      |
| ---------- | ------------------------------------------------------------------------------------------------ |
| owner      | all of them. **Locked**: can't be deleted, lose a permission or be left without an active member |
| supervisor | record checks, clear a failure, record wind, set the rota                                        |
| operator   | record checks, record wind                                                                       |

- `private.has_permission()` reads the caller's **current** role and `active` flag from `staff`, never from the token. Demoting or deactivating someone takes effect at their next request (architecture review §3.1).
- The check log is append-only: insert and read, never update or delete, for every role. A check's id is made on the phone, so `insert … on conflict (id) do nothing` makes resending harmless.
- A check is recorded only in your own name, and a clearance needs `checks.clear`.
- The anonymous key reaches no table. Someone signed in who isn't active staff sees nothing.

## Checklists

Each activity has an opening and a closing checklist (`checklist_item`), written in Arabic, French and English. Staff read them. Only `activities.manage` writes them, through `save_checklist(activity, kind, lines)`, which replaces one list whole in a single transaction.

A check that comes from a checklist carries its `answers`, item words included, so the day's sheet still reads right after a list changes. Only opening and closing checks may carry answers.

## Wind and the rota

- `wind_reading` is append-only like the check log: a reading is recorded once (its id is made on the phone), only as yourself, with `wind.record`.
- `duty` is the day's rota. `save_rota(day, lines)` replaces one day whole and needs `rota.manage`. One person fills one post per activity (a unique key), until the owner decides otherwise.

## Accounts

There is no public sign-up (`enable_signup = false`) and no email (ADR-0034). The admin creates each staff account and hands over a one-time password in person. The Edge Function that does this comes next. Until then, the first owner is created once, by hand:

1. In the dashboard, **Authentication → Users → Add user**, with an email as the sign-in name and a password.
2. In the SQL editor (which bypasses RLS):

   ```sql
   insert into public.staff (user_id, full_name, role_id)
   values ('<the new user id>', 'Full name', 'owner');
   ```

## Tests

```bash
pnpm nx test product-gabes-supabase
```

They need no Docker: PGlite is Postgres compiled to WebAssembly.

## Local Supabase

Needs Docker. Its ports (54331–54333) differ from Greenhouse's, so both stacks can run at once.

```bash
npx -y supabase@3.1.0 --workdir apps/products/gabes start      # migrations + seed on first start
npx -y supabase@3.1.0 --workdir apps/products/gabes db reset   # start over
```

Studio is at http://127.0.0.1:54333.
