# Mahden Saleh — Software Engineer Portfolio

A fast, responsive, accessible portfolio site built with **plain HTML, CSS, and JavaScript** — no frameworks, no build step, nothing to install. It deploys automatically to **GitHub Pages** on every push.

**Live site:** https://smahden.github.io/

## Features

- 🏘 **Mahden Town tour**: the whole site is a pixel-art town drawn on a canvas with no assets or libraries. As you scroll, your guide walks from building to building while a clock runs from 7:00 to 21:30, so the town turns from morning to golden hour to night with glowing lamps. Each section is a panel shaped like its building (a note pinned to a board, a wooden sign, graph paper, a pegboard, a museum gallery, a scroll, a trophy cabinet, an airmail envelope), and the scroll itself pins, nails, hangs, unrolls or stamps it into place. **Explore freely** turns it into a walkable town (WASD, arrow keys, tap, or the touch joystick).
- 🖼 **The gallery**: all nine projects hang as framed screenshots. The room stays put while you scroll and the frames slide past, each one hung as it arrives. `?focus=security` (or `ml-ai`, `front-end`, `back-end`, `software-engineering`) hangs that discipline's projects first.
- 📱 Fully responsive (mobile menu, fluid type, grid layouts)
- ♿ Accessible: semantic HTML, skip link, keyboard navigation (tabbing into a hidden gallery frame scrolls it into view), reduced-motion support, text that meets WCAG AA contrast
- ⚡ Zero dependencies — loads instantly, easy to maintain
- 🔎 SEO ready: descriptive title and meta description, canonical URL, Open Graph and Twitter cards with a generated 1200x630 share image, JSON-LD structured data (Person, WebSite, ProfilePage, and an ItemList of projects), `sitemap.xml`, and `robots.txt`
- ✨ Every animation is tied to the scroll, so it plays backwards when you scroll up. Under `prefers-reduced-motion` everything is shown in place with no movement, and the first panel offers to play the animations anyway
- 🚀 CI/CD: every project's test suite runs on push, and the site auto-deploys to GitHub Pages

## Project structure

```
├── index.html                    # All page content (edit your info here)
├── styles.css                    # Panel styles, palette, scroll animations
├── script.js                     # The tour: clock, guide, scroll-linked panels, sliding gallery
├── town.js                       # Mahden Town: the canvas town behind the page
├── reveal.js                     # Staggered text reveal inside each panel
├── cv.pdf                        # Downloadable résumé
├── resume/Mahden_Saleh_Resume.md # Editable résumé source
├── assets/covers/                # SVG covers for projects without a live UI
├── assets/og-cover.png           # 1200x630 social share image
├── sitemap.xml, robots.txt       # search engine crawling
├── projects/                     # Six complete, tested projects ↓
│   ├── recolab/                  # ML & AI     — recommender, 56 pytest tests
│   ├── sentinel/                 # Security    — audit toolkit, 90 pytest tests
│   ├── uikit/                    # Front End   — a11y components, 27 Playwright tests
│   ├── taskflow/                 # Software Eng — Kanban app, 22 Jest tests
│   ├── shoplite/                 # Back End    — e-commerce API, 22 pytest tests
│   └── devmetrics/               # Front End   — GitHub analytics, zero deps
├── scripts/split-projects.sh     # Promote each project to its own GitHub repo
└── .github/workflows/ci.yml      # Runs all five project test suites on every push
```

## Deployment

The live site is served from the **[smahden/smahden.github.io](https://github.com/smahden/smahden.github.io)** repository, which GitHub Pages publishes automatically from its `main` branch — that is what https://smahden.github.io/ serves. This repository is the source of truth for the content; copy changes across (or edit there directly) and Pages redeploys within a minute.

This repo deliberately has **no Pages workflow**. Publishing a second copy at `/Portfolio/` would need Pages enabled here first (**Settings → Pages → Source: GitHub Actions**), which only a repo admin can do — a workflow token is not permitted to turn it on, so an automated deploy job here just fails on every push.

## The projects

Nine portfolio entries across five disciplines. Six are complete applications in `projects/`, each self-contained with its own README, test suite, `.gitignore`, and CI workflow:

| Project | Track | Stack | Tests | Live |
|---|---|---|---|---|
| **RecoLab** | 🧠 ML & AI | Python (stdlib only), JS | 56 pytest | [demo](projects/recolab/web/) |
| **Sentinel** | 🛡️ Cybersecurity | Python (stdlib only) | 90 pytest | [sample report](projects/sentinel/docs/report.html) |
| **UIKit** | 🎨 Front End | JavaScript, ARIA | 27 Playwright | [demo](projects/uikit/) |
| **TaskFlow** | ⚙️ Software Engineering | Node, Express, SQLite | 22 Jest | — |
| **ShopLite** | 🗄️ Back End | FastAPI, SQLAlchemy | 22 pytest | — |
| **DevMetrics** | 🎨 Front End | Vanilla JS, GitHub API | browser-verified | [demo](projects/devmetrics/) |

**195 tests in total**, all run by the root CI workflow on every push.

Two further entries — **IDA** (thesis) and the **Employee Management System** (ToonCity internship) — are described on the site with SVG covers rather than screenshots, since their source is not public.

The gallery can be deep-linked by discipline: `?focus=security` hangs the security work first, which is useful when applying to a role in one specific area.

**To give each project its own GitHub repository** (separate repos look better on a profile): install the [GitHub CLI](https://cli.github.com), run `gh auth login`, then:

```bash
./scripts/split-projects.sh
```

Each new repo ships its own CI workflow and goes green on the first push. Afterwards, point the `Code ↗` links in `index.html` at the new repo URLs.

## Keeping it up to date

All content lives in plain HTML in `index.html` (experience, education, certifications, and projects are real, synced from smahden.github.io). When something changes:

- **New job or project** — add a `.job` to the guild hall or an `<article class="card">` frame to the gallery in `index.html` (the gallery slides however many frames it holds), and mirror it in `resume/Mahden_Saleh_Resume.md`.
- **Résumé** — `cv.pdf` at the repo root is the canonical download; the Markdown copy in `resume/` is the editable source.
- **Splitting projects into their own repos** — run `./scripts/split-projects.sh`, then point the `Code ↗` links at the new repos.

## Local preview

No build step — just open the file, or serve it:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```
