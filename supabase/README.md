# supabase/

| Path | Purpose |
| --- | --- |
| `config.jsonc` | Local stack configuration. Sign-up and anonymous sign-in are **disabled**; minimum password length is 12. |
| `migrations/` | Schema, Row Level Security, storage buckets and policies, RPCs. Applied in filename order. Never edit an applied migration; add a new one. |
| `seed.sql` | Local-only seed: the built-in handwritten-digit demo. `db push` to a hosted project does **not** run it. |
| `tests/database/` | pgTAP tests (`npm run db:test`): RLS on every table, grants, `search_path` pinning, policy behaviour per role. |

See [docs/DATABASE.md](../docs/DATABASE.md) for the schema reference and [docs/SECURITY.md](../docs/SECURITY.md) for the security model.
