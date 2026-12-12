# Admin guide

The admin dashboard lives at **`/admin`** on your site, e.g. `https://yzeeyd.github.io/admin`. Everything visitors see comes from here. Publishing is instant: no code changes and no redeploys.

Only accounts on the database's admin allow-list can sign in successfully. See [DEPLOYMENT.md §4](DEPLOYMENT.md#4-create-your-administrator-account).

## The basics

### Status: draft, published, scheduled, archived
Every content item has a status:

| Status | Visible to the public? |
| --- | --- |
| **Draft** | No. Only you can see it. |
| **Published** | Yes, from its publication date onwards. |
| **Scheduled** | A published item whose publication date is in the future. It appears automatically at that time. |
| **Archived** | No. Kept for reference without deleting. |

The database enforces these rules, so a draft really is private. Images you upload for a draft are stored at unguessable URLs but are not encrypted; keep confidential files in the private library.

### Saving and publishing
- **Save draft** saves without changing visibility. **Publish** saves and makes the item public; if no publication date is set, it is set to now. **Unpublish** moves it back to draft.
- **Ctrl + S** (⌘ + S on a Mac) saves from anywhere in the editor.
- If you try to leave with unsaved changes, you are asked to confirm.
- **Preview** shows the item exactly as the public page will render it, including drafts and unsaved edits.

### Featured and order
- **Featured** items are listed first and highlighted on the desktop.
- Drag rows with the handle, or use the ↑/↓ buttons, to set the order visitors see. Clear any search or filter before reordering.

### English and Arabic
- Text fields come in EN/AR pairs. Arabic inputs are right-to-left automatically.
- Fill in both languages where you can. If one is empty, visitors in that language see the other language with a small "shown in English/Arabic" note, rather than a blank space.
- Article bodies, descriptions and results support **Markdown**: headings, lists, links, tables, code blocks with highlighting, and images. Use the **Preview** tab beside the editor. Raw HTML is stripped for safety.

### Honesty rule
Only enter real achievements, certificates, metrics and dates. The site never invents content: empty sections are hidden or show a neutral "nothing here yet" message.

---

## Profile
**Admin → Profile & CV.** Your name (EN/AR), headline, bio, location, availability, "open to work", public email, avatar, profile links (GitHub, LinkedIn, website, Kaggle, Hugging Face, Google Scholar), and your **CV**.

- **Replacing your CV:** upload a new PDF in the CV (English) or CV (العربية) field and save. The old file is deleted from storage, and the "Download CV" buttons immediately serve the new file.
- Links must start with `https://`.

## Projects
**Admin → Projects → New project.**

| Section | Fields |
| --- | --- |
| Basics | Title (EN/AR), URL slug (click **Generate** to make one from the title), summary, your role, category, technologies, tags, start/completion dates |
| Links & media | GitHub URL, live demo URL, cover image and its alt text (EN/AR) |
| Content | Description (Markdown), architecture write-up, **architecture diagram** image |
| Results | Results & evaluation (Markdown) and **key metrics**: label, value and optional note, in both languages, reorderable |

After the first save, the **Gallery & documents** panel becomes active. Use it to add gallery images, diagrams, documents (PDF) or external links to the project, each with a title, alt text and order.

The slug becomes the public URL: `/projects/<slug>`. Changing it later breaks links people have already shared.

## Blog posts
**Admin → Blog posts.** Title, slug, excerpt, cover, tags, and a Markdown body. Reading time is calculated automatically. You can schedule an article by setting a future publication date before you publish.

## Certifications
Certificate name, issuing organisation, issue and expiry dates, credential ID, **verification URL**, an image of the certificate, description and related skills. Expired certificates are labelled automatically.

## Skills and skill categories
Create categories first (e.g. "Machine Learning", "Programming Languages"), then add skills with a category, level (familiar → expert) and an optional short description.

## Experience, Education, Roadmap
- **Experience:** type (work, internship, research, teaching, volunteer, leadership…), role, organisation, location, dates or "current", logo, and responsibilities and achievements in Markdown.
- **Education:** institution, degree, field, dates. Tick "expected" for a future graduation date. Grade/GPA is optional; leave it empty if you prefer not to show it.
- **Roadmap:** goals by track (career, learning, research, project) with progress (planned, in progress, completed) and a target date.

## AI demos
**Admin → AI demos.** Each demo uses a **runner**, the code that runs it in the browser:

| Runner | What you provide |
| --- | --- |
| `digit-recognizer` | An ONNX model that takes a `[1, 784]` float input (a 28×28 drawing, ink = 1, background = 0) and outputs 10 class scores. The bundled starter model already works: click **Add built-in digit recognizer**, which creates a draft you can review and publish. |
| `image-classifier` | Your own ONNX image model (upload the `.onnx` file or give an https URL), class labels (one per line), and a JSON config such as `{"inputSize":224,"mean":[0.485,0.456,0.406],"std":[0.229,0.224,0.225],"layout":"NCHW"}`. |
| `external-link` | A link to a demo hosted elsewhere. |
| `embed` | An embeddable URL (e.g. a Hugging Face Space). Its host must be on the **embed allow-list** in Site settings. |

A demo that needs a model shows **"requires a trained model"** to visitors until you add one. The site never shows fake predictions. Write a **model card** for every demo covering the data, metrics, intended use and limitations. Models run entirely in the visitor's browser; nothing is sent to a server.

## Media library
**Admin → Media library.** Every file you upload is listed here, filterable by folder and searchable.

- **Public library** (`media`): images, CVs and models used on public pages.
- **Private library** (`private`): backups and documents only you can open. Links you open are temporary signed URLs.
- Click a file to edit its alt text, copy its URL or path, or **delete** it. Deleting removes the file from storage immediately; make sure no published item still uses it.
- Limits: images up to 10 MiB (PNG, JPEG, WebP, GIF, AVIF); documents, data and models up to 25 MiB (PDF, TXT, MD, JSON, ONNX); ZIP in the private library only. SVG is not accepted because SVG files can contain scripts.

## Site settings
**Admin → Settings.** Site name and tagline (EN/AR), SEO description, the note shown in Recruiter Mode, default language, whether the boot animation plays, analytics on/off and retention, and the **embed allow-list** (host names such as `huggingface.co`, without `https://`).

## Analytics
**Admin → Analytics** shows page views, CV downloads, demo runs and outbound clicks over 7, 30, 90 or 365 days, with top pages, referrers, devices and languages.

**What is collected:** only the event type, the page path (no query strings), the referring *site name*, the language, a coarse device class, and the time. There are no cookies, no IP addresses, no user agents and no visitor IDs. Visitors who send Do Not Track or Global Privacy Control, or who opt out in the System app, are not counted. The admin area is never counted.

**Retention:** set the number of days in Site settings, then press **Delete data older than the retention period** on the Analytics page. To purge automatically, you can enable the `pg_cron` extension in Supabase (Database → Extensions) and schedule this in the SQL editor:

```sql
select cron.schedule('purge-analytics', '17 3 * * *', $$
  delete from public.analytics_events
  where created_at < now() - make_interval(days => (select analytics_retention_days from public.site_settings where id = 1))
$$);
```

## Backup and restore
**Admin → Backup & export.**

- **Export** downloads a JSON file with all content, settings and the media index. Tick **Also save a copy to private storage** to keep one in Supabase as well. Files themselves (images, PDFs) are not inside the JSON; they stay in storage.
- **Import** restores from such a file. Existing items with the same ID are overwritten with the backup version and missing ones are added; nothing is deleted. Admin accounts are never part of a backup.
- Make a backup before large edits, and keep a copy outside Supabase.

## Search engines
Pages are live as soon as you publish. Separately, a nightly build refreshes the sitemap and the meta tags that search engines and link previews read. To refresh them right away, open the repository on GitHub and go to **Actions → Deploy to GitHub Pages → Run workflow**.
