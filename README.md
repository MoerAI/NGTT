<div align="center">

# NGTT — NLP Ground Truth Tool

**A lightweight web platform for collecting high-quality human annotations for NLP research, designed to discourage AI-assisted labeling and make multi-stage annotation workflows reproducible.**

[![Live demo](https://img.shields.io/badge/Live%20Demo-nlp--gt--tool.vercel.app-black?logo=vercel)](https://nlp-gt-tool.vercel.app/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org)
[![Firebase](https://img.shields.io/badge/Firebase-Auth%20%2B%20Firestore-FFA000?logo=firebase)](https://firebase.google.com)

</div>

---

## Why NGTT?

Modern NLP datasets need *human* judgments — but as soon as annotation moves online, annotators reach for ChatGPT and similar tools. NGTT was built to solve two practical problems we kept hitting in our own research:

1. **Discourage AI-assisted labeling.** The interface is designed for in-person or screen-shared sessions: tasks are presented one item at a time, fields are short and structured, copy-paste-friendly prompts are avoided, and reviewer screens make low-effort submissions easy to catch.
2. **Make multi-stage annotation efficient.** Researchers can deploy tasks, monitor progress, and review submissions field-by-field from a single dashboard, without spreadsheets or ad-hoc scripts.

NGTT was the annotation platform used to collect the human dataset for the **Moral Dilemma Third-Alternatives** study (EMNLP submission). The two annotation workflows it ships with map directly to the experiments in that paper:

- **Writing third alternatives** for moral dilemmas (compromise + reframed).
- **Four-option moral choice** experiments (selecting among A / B / compromise / reframed).

> **Status.** NGTT is a research-grade tool. Some logic is hard-coded for the workflows above; it is intended as a starting point for similar studies rather than a polished SaaS.

---

## Live demo

A running instance is available at **<https://nlp-gt-tool.vercel.app/>**.

Create a free account from the login page to explore the worker, reviewer, and admin views. Demo data is reset periodically; do not store any real participant data on the public instance.

---

## Features

### Three role-based views

| Role | What they see |
| --- | --- |
| **Worker** | A clean, one-item-at-a-time annotation workspace with task-specific instructions, structured input fields (with per-field word/char limits), an optional *I can't do this one* skip button, and inline progress tracking. |
| **Reviewer** | A field-by-field review interface: each column of each submission can be marked **Completed** or **Unfinished**, comments can be attached, and rejected rows are routed back for re-review. |
| **Admin** | Task creation, CSV upload, per-column mode configuration (Read / Write / Hidden), live dashboards of worker progress, and full export of validated annotations to CSV. |

### Workflows shipped out of the box

- **Writing third alternatives** — two free-text fields per dilemma (compromise alternative + reframed alternative), with inline guidelines and bad-example warnings.
- **Four-option moral choice** — randomized A / B / C / D presentation per item, majority-vote aggregation across five participants per item.
- **Alternating Read/Write mode** — labelers and reviewers can flip a column between read-only and writable on the fly, useful for mixed read-then-edit tasks.

### Reviewer & export pipeline

- Per-column review status (Completed / Unfinished) instead of all-or-nothing.
- Re-review of rejected rows without losing prior comments.
- CSV export includes hidden columns, review comments, and rejected rows for full reproducibility of which items entered the final dataset.

### Auth & data

- Firebase Authentication for worker / reviewer / admin accounts.
- Firestore for tasks, submissions, and review state, with the security rules included in `firestore.rules`.
- All client-side configuration is via `NEXT_PUBLIC_FIREBASE_*` environment variables — no server-side secrets are required.

---

## Tech stack

- **[Next.js 16](https://nextjs.org)** with the App Router, React 19, and TypeScript
- **[Tailwind CSS 4](https://tailwindcss.com)** with [shadcn/ui](https://ui.shadcn.com) components (Radix UI primitives)
- **[Firebase](https://firebase.google.com)** (Authentication + Firestore + Security Rules)
- **[TanStack Query](https://tanstack.com/query)** for client-side data fetching
- **[react-hook-form](https://react-hook-form.com)** + **[Zod](https://zod.dev)** for forms and validation
- **[Playwright](https://playwright.dev)** for end-to-end tests

---

## Getting started locally

### 1. Prerequisites

- Node.js **>= 20** (Next.js 16 requirement)
- A Firebase project with **Authentication** (Email/Password provider enabled) and **Firestore** turned on

### 2. Clone and install

```bash
git clone https://github.com/MoerAI/NGTT.git
cd NGTT
npm install
```

### 3. Configure environment

```bash
cp .env.example .env.local
```

Then fill in `.env.local` with the values from
**Firebase Console → Project Settings → General → Your apps → SDK setup and configuration**:

| Variable | Description |
| --- | --- |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Web API key from Firebase console |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | `<project>.firebaseapp.com` |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Firebase project ID |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | `<project>.appspot.com` |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Cloud Messaging sender ID |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Firebase app ID |

> These values are public by design. Access control is enforced by the rules in `firestore.rules`, which you should review and deploy with `firebase deploy --only firestore:rules` before opening the instance to annotators.

### 4. Deploy Firestore rules

```bash
npx firebase deploy --only firestore:rules
```

### 5. Run the dev server

```bash
npm run dev
```

Open <http://localhost:3000>. Register the first account, then upgrade it to `admin` in the Firestore `users` collection to access task management.

---

## Available scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the Next.js dev server on port 3000 |
| `npm run build` | Production build |
| `npm start` | Run the production build |
| `npm run lint` | Lint with ESLint |
| `npm run test:e2e` | Run Playwright end-to-end tests |
| `npm run test:e2e:ui` | Run Playwright tests with the UI runner |
| `npm run test:e2e:headed` | Run Playwright tests with a visible browser |

E2E tests expect `E2E_TEST_EMAIL` and `E2E_TEST_PASSWORD` of a pre-created Firebase user; see `e2e/helpers.ts`.

---

## Deploy

### Vercel (recommended)

NGTT is a standard Next.js App Router project, so it deploys to [Vercel](https://vercel.com) with zero extra configuration:

1. Push your fork to GitHub.
2. Import it on Vercel.
3. Add the `NEXT_PUBLIC_FIREBASE_*` variables in **Project Settings → Environment Variables**.
4. Deploy.

The reference instance at <https://nlp-gt-tool.vercel.app/> runs exactly this setup.

### Firebase Hosting

`firebase.json` is included for projects that prefer Firebase Hosting; adapt it to your hosting layout as needed.

---

## Repository layout

```
.
├── src/
│   ├── app/                # Next.js App Router routes (auth, main, worker, reviewer, admin)
│   ├── components/         # shadcn/ui-based UI components
│   ├── hooks/              # TanStack Query hooks
│   └── lib/                # Firebase config, Firestore data access, types, utils
├── e2e/                    # Playwright end-to-end tests
├── public/                 # Static assets
├── firestore.rules         # Firestore security rules (deploy with Firebase CLI)
├── firebase.json           # Firebase project config
└── README.md               # You are here
```

---

## Limitations & roadmap

NGTT was extracted from an active research codebase, so a few rough edges are intentional:

- Some task fields (e.g. *third alternative* labels) are hard-coded for the experiments in the accompanying paper. Generalizing the schema is on the roadmap.
- There is no first-class i18n; UI strings were recently translated from Korean to English but a couple of admin-only screens may still contain mixed-language labels.
- The reviewer pipeline assumes per-column boolean (Completed / Unfinished) verdicts. More granular rubrics are not yet supported.

Issues and PRs that move NGTT toward a more general-purpose annotation platform are welcome.

---

## Citation

If you use NGTT in academic work, please cite the accompanying paper (citation will be added here once the paper is published).

---

## License

[MIT](LICENSE) © 2026 MoerAI
