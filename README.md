# YAZEED AI OS

An interactive portfolio built as an **AI research lab operating system**: a desktop of apps for projects, in-browser AI demos, a computer-vision lab, certifications, skills, a roadmap, a blog, a terminal and a one-page recruiter view. It is available in **English and Arabic (RTL)**, in dark and light themes, and respects reduced-motion preferences.

All content is managed from a secure **admin dashboard** and stored in **Supabase**. Publishing is instant; no code changes or redeploys are needed.

**Live site:** <https://yzeeyd.github.io/> · **Admin:** `/admin`

---

## Features

**Public site**
- **OS desktop:** draggable windows, a dock, a command palette (Ctrl/⌘ + K) and live widgets. On phones, a launcher with full-screen apps.
- **Projects Explorer:** search and filters; case studies with architecture diagrams, results, metrics, galleries and links.
- **AI Playground:** real models running in the browser with ONNX Runtime Web. It ships with a handwritten-digit recognizer and supports your own image classifiers. Every demo has a model card.
- **Computer Vision Lab:** blur, Sobel, Canny, Otsu threshold, sharpen and a live histogram, on your image, your camera or a test pattern. Everything is processed locally.
- **Certifications, Skills & Experience, Education, Roadmap, Blog** (Markdown with code highlighting).
- **Terminal:** `help`, `whoami`, `projects`, `open <app>`, `cv` and more, backed by the same live data.
- **Recruiter Mode:** a fast, printable one-page summary with CV download.
- English/Arabic with full RTL, dark/light themes, reduced motion, keyboard navigation, and WCAG 2.1 AA checks in CI.
- SEO: per-page titles and Open Graph tags, pre-rendered entry pages, `sitemap.xml`, clean URLs on GitHub Pages.

**Admin dashboard** (`/admin`)
- Create, edit, delete, **reorder**, feature, schedule, publish and unpublish projects, articles, certifications, skills, experience, education, roadmap items and AI demos.
- Bilingual editors with a Markdown preview, a live **preview** using the real public components, and **drafts**.
- Uploads with type, size and content checks: cover images, galleries, architecture diagrams, certificates, **CV replacement**, ONNX models.
- Media library (public and private), profile and links, site settings and the embed allow-list.
- **Privacy-conscious analytics**: no cookies, no IPs, honours Do Not Track and GPC, configurable retention.
- **Backup and restore** of all content as JSON.

## How it works

```
GitHub Pages (static React app)  ──▶  Supabase: Postgres + Row Level Security, Auth, Storage
```

There is no backend server. The browser reads published content with Supabase's public key, and **Postgres Row Level Security** enforces that only the administrator on the `admin_users` allow-list can change anything. Public sign-up is disabled. Details: [docs/SECURITY.md](docs/SECURITY.md).

| | |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4, Framer Motion, TanStack Query, React Router |
| Backend | Supabase (Postgres, Auth, Storage), SQL migrations, pgTAP |
| AI | ONNX Runtime Web (wasm), a scikit-learn → ONNX training pipeline, classical CV in TypeScript |
| Quality | Vitest, Testing Library, Playwright, axe-core, ESLint, GitHub Actions |
| Hosting | GitHub Pages (Actions deployment) |

## Quick start (local)

```bash
npm ci
npm run db:start                      # local Supabase (needs Docker)
cp .env.example .env.local
SUPABASE_URL=http://127.0.0.1:54321 \
SUPABASE_SECRET_KEY="$(npx supabase status -o json | jq -r .SECRET_KEY)" \
ADMIN_EMAIL=admin@example.test npm run admin:create
npm run dev                           # http://localhost:5173
```

Full instructions: [docs/SETUP.md](docs/SETUP.md). Going live: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Documentation

| Doc | For |
| --- | --- |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Creating the Supabase project, the admin account and the GitHub Pages deployment |
| [docs/ADMIN_GUIDE.md](docs/ADMIN_GUIDE.md) | Using the dashboard: publishing, uploads, CV, demos, analytics, backups |
| [docs/SETUP.md](docs/SETUP.md) | Local development, scripts, tests, schema changes |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | How the app, routing on static hosting, data flow and the CMS fit together |
| [docs/DATABASE.md](docs/DATABASE.md) | Tables, functions, storage buckets |
| [docs/SECURITY.md](docs/SECURITY.md) | Threat model, RLS, storage rules, sanitisation, CSP, how it's tested |
| [docs/AI.md](docs/AI.md) | What the AI features really do, the starter model, adding your own models |
| [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) | Tokens and measured contrast, typography, motion, RTL rules, accessibility |
| [AGENTS.md](AGENTS.md) | Conventions for anyone (human or AI) changing the code |

## Honesty

- **No portfolio content is hard-coded.** Projects, certificates, skills, experience, metrics and articles come only from the database, entered by the owner. A fresh install shows empty states, not sample achievements.
- **No simulated AI.** Predictions come from real models in the browser. Demos without a model say "requires a trained model".
- The bundled digit model is a **starter demo trained in this repository** (`ml/digits/train.py`). Its 98.52 % MNIST test accuracy is measured by the script, not claimed.

## License

[MIT](LICENSE) for the code. Portfolio content (text, images, CVs) belongs to its author and is not covered by the code license.
