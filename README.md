# ProofPatch — Parallel Repair Lab

> **"Three strategies. One original dataset. Zero silent changes."**

[![Archil Holiday Hackathon](https://img.shields.io/badge/Hackathon-Archil%20Holiday%20Hackathon-3159C9)](#hackathon-information)
[![TypeScript](https://img.shields.io/badge/TypeScript-7.0-3178C6)](#technology-stack)
[![React](https://img.shields.io/badge/React-19-61DAFB)](#technology-stack)
[![Archil SDK](https://img.shields.io/badge/Archil%20SDK-disk%401.21.1-171B22)](#archil-integration)

**ProofPatch** is a deterministic, evidence-based CSV repair workbench built for the **Archil Holiday Hackathon** by team **Midnight Ciphers**. It runs three independent repair strategies against the exact same immutable dataset snapshot, compares measurable outcomes side by side, lets a human inspect and approve or reject individual cell changes, and exports the validated CSV alongside reproducible SHA-256 audit reports.

---

## Table of Contents

- [Project Overview](#project-overview)
- [How It Works](#how-it-works)
- [What Makes ProofPatch Different](#what-makes-proofpatch-different)
- [Screenshots](#screenshots)
- [Archil Integration](#archil-integration)
- [Architecture](#architecture)
- [Technology Stack](#technology-stack)
- [Installation and Setup](#installation-and-setup)
- [Environment Variables](#environment-variables)
- [Running Locally](#running-locally)
- [Example Workflow](#example-workflow)
- [Validation and Audit](#validation-and-audit)
- [Running Tests and Checks](#running-tests-and-checks)
- [Demo Video](#demo-video)
- [Hackathon Information](#hackathon-information)
- [License](#license)
- [Acknowledgements](#acknowledgements)

---

## Project Overview

Ordinary automatic CSV cleaning tools often overwrite a file in place using a single set of assumptions. That creates quiet risks:

- **Silent data loss** — duplicate rows may be dropped even when two records share an ID with *conflicting* values (for example, two different order totals for the same `order_id`).
- **Over-eager guessing** — unmapped categories, invalid emails, missing totals, or negative quantities can be coerced or dropped without telling the analyst.
- **No audit trail** — once a script rewrites a CSV, it is hard to prove what the original file contained, which rule changed each cell, or whether the exported file actually matches the reviewed output.

ProofPatch solves this by keeping the original dataset untouched, running three transparent deterministic repair strategies in parallel against that single snapshot, surfacing every conflict and change, and persisting verification artifacts to **Archil** disk storage when configured.

---

## How It Works

1. **Upload a CSV** — Use the built-in synthetic `customer_orders.csv` sample or upload a custom `.csv` file with the required columns (`order_id`, `customer_email`, `order_date`, `category`, `order_total`, `quantity`, `status`).
2. **Profile the original dataset** — Normalize line endings, compute the original dataset's **SHA-256** digest, and measure baseline metrics (rows retained, missing values, invalid formats, category consistency %, duplicate counts, and ambiguous records).
3. **Identify data quality issues** — Detect missing values, malformed emails, non-ISO dates, currency formatting inconsistencies, non-positive quantities, invalid statuses, category drift, exact duplicates, and conflicting duplicates.
4. **Run three deterministic repair strategies**:
   - **A. Conservative** — Applies only unambiguous fixes: whitespace trimming, unambiguous ISO-8601 date formatting (`YYYY/MM/DD` and named months like `Dec 5, 2026`), and numeric currency formatting (`$249.50` → `249.50`, `"1,199.00"` → `1199.00`). Never alters categories or drops rows.
   - **B. Standard** — Applies all Conservative fixes plus approved canonical category normalization (`Electronics`, `Home Goods`, `Apparel`, `Office`) and removes *exact* duplicate rows after normalization. Conflicting duplicates are preserved for human review.
   - **C. Investigative** — Applies Conservative fixes while preserving 100% of rows, appending explicit `review_flag` (`CLEAN` / `NEEDS_REVIEW`) and `review_reason` columns to highlight every ambiguous, malformed, or conflicting record without guessing fixes.
5. **Compare the results** — Review real measured metrics side by side across all three strategies with explicit trade-off summaries.
6. **Inspect changes and flagged records** — Examine cell-by-cell diffs (`before` → `after`, rule name, certainty level) and rows flagged for human attention.
7. **Approve or reject changes** — In **Review & Export**, approve or reject individual cell diffs, toggle whether exact deduplication is applied (for Standard), and execute the approved change set.
8. **Validate and export** — Run schema and quality validation on the resulting records and export the repaired `.csv` plus Markdown (`.md`) and JSON (`.json`) audit reports.

---

## What Makes ProofPatch Different

Instead of forcing users to trust one opaque cleaning pass, ProofPatch lets you **compare three well-defined repair philosophies against the exact same original dataset**:

| Aspect | Typical Auto-Cleaner | ProofPatch — Parallel Repair Lab |
| :--- | :--- | :--- |
| Original dataset | Often overwritten | Preserved intact with SHA-256 digest |
| Repair approach | One fixed opinion | Three deterministic strategies compared side by side |
| Conflicting duplicates | Silently merged or dropped | Preserved and flagged for human review |
| Cell-level control | All or nothing | Approve or reject individual diffs before export |
| Persistence proof | Local file only | Optional Archil disk write + separate-client SHA-256 read-back verification |
| Auditability | Minimal logs | Downloadable Markdown (`.md`) and JSON (`.json`) audit reports |

---

## Screenshots

> No verified UI screenshots are committed in this repository yet. Add captured PNGs under `docs/screenshots/` and link them below before final submission.

| Screen | Screenshot Placeholder |
| :--- | :--- |
| **Repair Lab** (dataset upload, baseline metrics, SHA-256 digest) | `![Repair Lab](docs/screenshots/01-repair-lab.png)` *(pending capture)* |
| **Strategy Comparison** (Conservative vs. Standard vs. Investigative) | `![Strategy Comparison](docs/screenshots/02-strategy-comparison.png)` *(pending capture)* |
| **Archil Evidence** (live disk persistence & separate-client read-back) | `![Archil Evidence](docs/screenshots/03-archil-evidence.png)` *(pending capture)* |
| **Review & Export** (cell diffs, validation status, audit report downloads) | `![Review & Export](docs/screenshots/04-review-export.png)` *(pending capture)* |

---

## Archil Integration

Server-side Archil integration lives in [`src/lib/archilAdapter.ts`](src/lib/archilAdapter.ts) and uses only the `disk@1.21.1` SDK. No Archil credentials are ever sent to or read by the frontend.

### What Is Implemented

- **Connecting to an existing persistent disk**:
  - Uses `new Archil({ apiKey, region })` and `client.disks.get(targetId)` where `targetId` comes from `ARCHIL_DISK_ID` (defaulting to the pinned disk ID in `src/lib/archilAdapter.ts`). ProofPatch **never creates a new disk automatically**.
  - Normalizes `us-east-1` (dashboard display) to `aws-us-east-1` (SDK format).
- **Saving original datasets and strategy outputs**:
  - During a repair run (`POST /api/proofpatch/run`), ProofPatch writes the immutable original CSV to:
    `workspace/proofpatch/runs/<original-hash-12>/original.csv`
  - It persists each strategy output either to an isolated strategy path:
    `workspace/proofpatch/runs/<original-hash-12>/strategies/<strategy-id>.csv`
    or, when a valid committed checkpoint name is supplied via `fromCheckpoint`, attempts `disk.createBranch({ name, fromCheckpoint })` for each strategy (falling back to the isolated path if branching fails).
- **Separate-client read-back verification**:
  - After writing an artifact (`disk.putObject`), ProofPatch instantiates a **second** `new Archil({ apiKey, region })` client, re-opens the disk via `readClient.disks.get(disk.id)`, reads the object back with `getObject(...)`, computes its SHA-256 digest, and records whether it matches the written bytes exactly.
- **Persistence check endpoint (`POST /api/archil/persistence-test`)**:
  - Lists top-level entries via `disk.listObjects('', { singlePage: true, limit: 50 })` without overwriting existing files, checks branch metadata (`disk.getBranch` / `disk.listBranches`), writes a timestamped verification CSV under `workspace/proofpatch/verify-<timestamp>.csv`, and verifies read-back via a separate client instance.

### Important Honesty Notes

- **No fabricated branch claims**: Separate Archil branches are **only** created if a caller explicitly supplies an existing committed `fromCheckpoint` name and the disk supports checkpoints. Otherwise, ProofPatch writes isolated strategy outputs to separate paths on the configured branch (default `main`).
- **No separate remote sandbox execution**: Repair strategies execute deterministically in TypeScript inside the ProofPatch server/app (not in a separate cloud sandbox VM).
- **Graceful `local-only` mode**: If `ARCHIL_API_KEY` is not configured, ProofPatch runs in `local-only` mode and explicitly reports `UNCONFIGURED` instead of fabricating disk IDs, checkpoints, or branch results.
- **Security boundary**: Separate Archil branches isolate experiment writes for comparison and do **not** constitute a security boundary.

---

## Architecture

```mermaid
flowchart LR
    UI["React 19 Frontend<br/>(AppShell, 4 Views)"] -->|"POST /api/proofpatch/run"| API["Express Server<br/>(server.ts)"]
    UI -->|"POST /api/archil/persistence-test"| API
    UI -->|"GET /api/archil/status"| API
    API --> Engine["Deterministic Repair Engine<br/>(src/lib/proofpatch.ts)"]
    Engine -->|"3 Strategy Outputs<br/>+ SHA-256 Digests"| Adapter["Archil Adapter<br/>(src/lib/archilAdapter.ts)"]
    Adapter -->|"disk@1.21.1<br/>Write & Separate Read-Back"| Archil[("Archil Persistent Disk<br/>workspace/proofpatch/...")]
    UI --> Review["Human Review & Validation<br/>(src/lib/reviewWorkflow.ts)"]
    Review --> Export["Exported CSV, Markdown (.md)<br/>& JSON (.json) Reports"]
```

### Project Structure

```text
.
├── index.html                        # Entry HTML (IBM Plex Sans & Mono fonts)
├── server.ts                         # Express API server + Vite dev middleware / static prod server
├── package.json                      # Dependencies and npm scripts
├── tsconfig.json                     # TypeScript configuration
├── vite.config.ts                    # Vite + React + Tailwind v4 config
├── .env.example                      # Safe environment variable template
└── src/
    ├── App.tsx                       # Root state, view navigation, API calls, local fallback
    ├── main.tsx                      # React entry point
    ├── index.css                     # Tailwind CSS v4 styles
    ├── styles/tokens.ts              # Shared design tokens
    ├── components/redesign/          # Active 4-screen workbench UI
    │   ├── AppShell.tsx              # Sidebar shell & connection badge
    │   ├── RepairLabScreen.tsx       # CSV upload, sample loader, baseline profiling
    │   ├── StrategyComparisonScreen.tsx  # Side-by-side metrics & trade-offs
    │   ├── ArchilEvidenceScreen.tsx  # Archil status, checkpoint input, write/read verification
    │   ├── ReviewExportScreen.tsx    # Cell diff approval, validation, CSV/MD/JSON export
    │   └── utils.ts                  # Formatting & download helpers
    └── lib/
        ├── proofpatch.ts             # CSV parser, SHA-256, 3 repair strategies, MD report builder
        ├── proofpatch.test.ts        # Tests for repair strategies & metrics
        ├── reviewWorkflow.ts         # Per-cell approve/reject execution & validation
        ├── reviewWorkflow.test.ts    # Tests for human review workflow
        ├── archilAdapter.ts          # Verified disk@1.21.1 integration & read-back verification
        ├── archilAdapter.test.ts     # Tests for Archil adapter behavior
        ├── hackathon.ts              # Helper validation logic (used by optional /api/join)
        ├── hackathon.test.ts         # Unit tests
        ├── research.ts               # Helper utilities (used by optional /api/research)
        └── research.test.ts          # Unit tests
```

> **Note:** If the backend API is unreachable during client execution, `src/App.tsx` falls back to running the deterministic repair engine (`runProofPatchStrategies`) directly in the browser so users can still inspect results (without Archil persistence).

---

## Technology Stack

Only technologies actually used in this repository are listed below:

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, `lucide-react`, `motion`
- **Backend:** Node.js, Express 4, `tsx`, `dotenv`
- **Storage / Persistence:** Archil SDK (`disk@1.21.1`)
- **Cryptography:** Web Crypto API (`globalThis.crypto.subtle.digest('SHA-256', ...)`)
- **Optional Research Endpoint:** `@google/genai` (only used by `/api/research` when `GEMINI_API_KEY` is configured; not required for ProofPatch CSV repair or Archil persistence)
- **Testing:** Node built-in test runner (`tsx --test`)

---

## Installation and Setup

### Prerequisites

- Node.js (v20+ recommended)
- npm (or Bun, as `bun.lock` is included)

### Steps

```bash
git clone https://github.com/Laukikrathod2007/PROOFPATCH.git
cd PROOFPATCH
npm install
cp .env.example .env
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Then edit `.env` locally with your own Archil credentials (never commit `.env`).

---

## Environment Variables

Copy [`.env.example`](.env.example) to `.env` and fill in the values you need. Never commit real credentials to GitHub or expose them in screenshots/logs.

| Variable | Required | Description |
| :--- | :---: | :--- |
| `ARCHIL_API_KEY` | For live Archil persistence | Your Archil API key. When omitted, ProofPatch runs in `local-only` mode without failing. |
| `ARCHIL_REGION` | For live Archil persistence | Archil disk region (e.g., `aws-us-east-1`). If set to `us-east-1`, ProofPatch normalizes it to `aws-us-east-1`. |
| `ARCHIL_DISK_ID` | For live Archil persistence | ID of an existing Archil disk (`client.disks.get`). ProofPatch never creates a new disk automatically. |
| `ARCHIL_BRANCH` | Optional | Target branch name on the existing Archil disk (defaults to `main`). |
| `GEMINI_API_KEY` | Optional | Only required for the optional `/api/research` endpoints. Not used by the ProofPatch CSV repair workbench. |
| `APP_URL` | Optional | Reference URL when deployed in a hosted environment. |

---

## Running Locally

### Development Mode

Starts the Express API server with Vite middleware on `http://localhost:3000` (automatically tries the next port up to 10 attempts if port 3000 is busy):

```bash
npm run dev
```

To run explicitly on port `3001`:

```bash
npm run dev:alt
```

### Production Build

```bash
npm run build
```

This builds the frontend bundle into `dist/` (and copies `src/assets` into `dist/src/assets` if present).

To serve the production build via `server.ts`:

```bash
NODE_ENV=production npx tsx server.ts
```

On Windows PowerShell:

```powershell
$env:NODE_ENV="production"; npx tsx server.ts
```

---

## Example Workflow

1. Start the app with `npm run dev` and open `http://localhost:3000`.
2. In **Repair Lab**, ProofPatch automatically loads the built-in synthetic `customer_orders.csv` (13 data rows with deliberate messy formatting, a typoed category, an unmapped category, a missing total, an invalid email, a negative quantity, one exact duplicate `ORD-1002`, and one conflicting duplicate `ORD-1011`).
3. Alternatively, upload your own `.csv` containing these required header columns:
   `order_id,customer_email,order_date,category,order_total,quantity,status`
4. Open **Strategy Comparison** to compare Conservative, Standard, and Investigative side by side.
5. Open **Archil Evidence** to view your connection state, optionally run **Verify Write & Read** (when `ARCHIL_API_KEY` is configured), and inspect separate-client SHA-256 verification events.
6. Open **Review & Export**, select a strategy, approve or reject individual cell changes, toggle exact deduplication (Standard only), run **Execute Approved Changes** and validation, and download the repaired `.csv`, Markdown audit report (`.md`), and JSON audit report (`.json`).

---

## Validation and Audit

- **Original-file integrity**: The uploaded CSV is never overwritten. Line endings are normalized (`\r\n`/`\r` → `\n`) and hashed with **SHA-256** (`sha256Hex`).
- **Output hashing**: Each strategy output CSV—and any custom approved execution output—receives its own SHA-256 digest.
- **Validation checks**: `validateOrderRecords` checks missing required values, email format, ISO-8601 date format (`YYYY-MM-DD`), currency format (`0.00`), positive integer quantity, valid order statuses (`pending`, `processing`, `shipped`, `delivered`, `cancelled`), exact duplicates, conflicting duplicates, and canonical category consistency (`100%` expected).
- **Review flags**: The **Investigative** strategy preserves every row and appends `review_flag` (`CLEAN` / `NEEDS_REVIEW`) and `review_reason`.
- **Exported reports**:
  - Repaired dataset (`.csv`)
  - Reproducible audit report in **Markdown** (`.md`) containing dataset name, timestamp, original & output SHA-256 digests, execution mode, metrics table, cell modifications, removed rows, flagged records, and Archil event logs.
  - Structured audit report in **JSON** (`.json`) for downstream automated checks.

---

## Running Tests and Checks

```bash
npx --yes tsx --test src/lib/proofpatch.test.ts src/lib/reviewWorkflow.test.ts src/lib/archilAdapter.test.ts src/lib/hackathon.test.ts src/lib/research.test.ts
npm run lint
npm run build
```

---

## Demo Video

`DEMO_VIDEO_URL_PENDING`

*(Replace the placeholder above with the YouTube demo link after upload.)*

---

## Hackathon Information

- **Event:** Archil Holiday Hackathon
- **Team:** Midnight Ciphers
- **Author:** Laukik Rathod
- **Affiliation:** Jayawant Shikshan Prasarak Mandal's Rajarshi Shahu College of Engineering, Pune, India
- **Repository:** https://github.com/Laukikrathod2007/PROOFPATCH

---

## License

No root `LICENSE` file is currently present in this repository. (`src/App.tsx` includes an `SPDX-License-Identifier: Apache-2.0` header comment.) Please confirm and add the desired `LICENSE` file at the repository root before treating the project as licensed for redistribution.

---

## Acknowledgements

- **Archil** (`disk@1.21.1`) for persistent disk storage and the Archil Holiday Hackathon.
- Open-source maintainers of React, Vite, Express, Tailwind CSS, `lucide-react`, `motion`, and `tsx`.
