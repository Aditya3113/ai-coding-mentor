# AI Coding Mentor

> A zero-build **Chrome Extension (Manifest V3)** that turns LeetCode into a structured interview prep workspace—featuring a pressure timer, editor themes, one-click formatting, company-tagged problem filtering, contest fair-play lockdown, and automatic GitHub solution syncing.

---

## Key Features

- **Side Panel Interview Dashboard** — Tracks the active LeetCode problem, displays difficulty badges, and runs a configurable countdown pressure timer (`00:00` with low-time warning under 5 minutes).
- **Contest Fair-Play Lockdown** — Automatically disables prep features on `leetcode.com/contest/*` URLs.
- **Editor Utilities** — Applies **Default**, **Monokai Dark**, or **GitHub Dark** themes to LeetCode's Monaco editor and triggers code formatting from the side panel.
- **Accepted-Submission GitHub Sync** — Detects accepted submissions on LeetCode, prompts with filename and complexity notes, and commits/updates solutions directly to your GitHub repository via the GitHub Contents API.
- **Company Prep & Solved History** — Filters problems by company, topic, frequency, and difficulty, syncing historical accepted submissions from LeetCode's algorithms API.
- **Google Sign-In & Premium Gating** — Authenticates via `chrome.identity.launchWebAuthFlow` + Firebase Auth/Firestore.

---

## Architecture

### Extension Component Topology

```mermaid
flowchart LR
    subgraph LeetCode["LeetCode Tab (leetcode.com/problems/*)"]
        CS["Content Scripts<br/>src/content/{index,tracker,themes,formatter}.js"]
        DOM["Monaco Editor &<br/>Submission Result DOM"]
        CS <--> DOM
    end

    subgraph SidePanel["Chrome Side Panel (src/sidepanel/*)"]
        UI["UI & State<br/>main.js, ui.js, state.js"]
        AUTH["Auth Service<br/>auth.js + vendor/firebase/*"]
        API["API Client<br/>api.js"]
        UI --> AUTH
        UI --> API
    end

    subgraph SW["Service Worker (src/background/*)"]
        BG["Message Router<br/>index.js"]
        GH["GitHub Sync Engine<br/>github-sync.js"]
        BG --> GH
    end

    STORE[("chrome.storage.local<br/>Tokens, Repo, Cache, Solved List")]

    UI <-->|"chrome.tabs.sendMessage<br/>(GET_PROBLEM, APPLY_THEME, FORMAT_CODE)"| CS
    CS -->|"chrome.runtime.sendMessage<br/>(PUSH_TO_GITHUB)"| BG
    BG <--> STORE
    UI <--> STORE

    GH -->|"HTTPS PUT/GET"| GITHUB["GitHub REST API<br/>(api.github.com)"]
    AUTH <-->|"OAuth + Firestore"| FIREBASE["Google OAuth & Firebase"]
    API <-->|"HTTPS + Bearer JWT"| BACKEND["Prep Backend API<br/>(configurable in config.js)"]
    API -->|"GET"| LCAPI["LeetCode Algorithms API"]
```

### Accepted Submission → GitHub Push Flow

```mermaid
sequenceDiagram
    actor User
    participant LC as LeetCode Page (tracker.js)
    participant BG as Service Worker (index.js)
    participant GH as GitHub Sync (github-sync.js)
    participant API as GitHub REST API

    User->>LC: Click Submit / Press Cmd+Enter
    LC->>LC: Arm MutationObserver (30s window)
    LC->>LC: Detect "Accepted" submission result
    LC->>User: Open "Push to GitHub" modal (filename + notes)
    User->>LC: Click "Push to GitHub"
    LC->>BG: sendMessage(PUSH_TO_GITHUB, payload)
    BG->>GH: pushToGitHub({ title, code, filename, notes })
    GH->>API: GET /user (verify PAT & login)
    GH->>API: GET /repos/{owner}/{repo}/contents/{path} (fetch SHA if exists)
    GH->>API: PUT /repos/{owner}/{repo}/contents/{path}
    API-->>GH: 200 / 201 Created
    GH-->>LC: { success: true }
    LC-->>User: Show "Success!" & close modal
```

---

## Repository Structure

```text
ai-coding-mentor/
├── .github/
│   ├── dependabot.yml            # Weekly dependency & GitHub Actions update PRs
│   └── workflows/
│       ├── ci.yml                # Runs lint, tests, coverage (Node 20 & 22) + packaging
│       └── release.yml           # Builds & attaches extension .zip + checksums on v* tags
├── manifest.json                 # Chrome MV3 extension manifest
├── package.json                  # Zero-dependency Node test, lint & packaging scripts
├── package-lock.json             # Locked dependency metadata for repeatable npm ci
├── README.md
├── .nvmrc                        # Pinned Node.js runtime version (22)
├── .editorconfig
├── .gitignore
├── docs/
│   └── screenshots/              # Add extension UI screenshots here
├── scripts/
│   ├── check-syntax.js           # Runs `node --check` on all first-party JS
│   ├── lint.js                   # Checks formatting, JSON validity, JS syntax & unsafe APIs
│   └── package-extension.js      # Builds dist/ai-coding-mentor-v<version>.zip
├── vendor/
│   └── firebase/                 # Vendored Firebase App, Auth, Firestore SDKs
├── src/
│   ├── shared/
│   │   ├── config.js             # API_BASE_URL, Firebase config, OAuth Client ID, TTLs
│   │   ├── constants.js          # Message actions, storage keys, LeetCode URL patterns
│   │   ├── sanitize.js           # HTML escaping, URL host checks, repo path validation
│   │   └── storage.js            # Promise wrapper over chrome.storage.local
│   ├── background/
│   │   ├── index.js              # MV3 service worker & message listener
│   │   └── github-sync.js        # GitHub REST API commit/update engine
│   ├── content/
│   │   ├── index.js              # Content script message router
│   │   ├── tracker.js            # Problem context & accepted-submission modal
│   │   ├── themes.js             # Monaco editor theme injector
│   │   └── formatter.js          # Code formatting trigger
│   └── sidepanel/
│       ├── sidepanel.html        # Side panel markup
│       ├── sidepanel.css         # Side panel stylesheet
│       ├── auth.js               # Google OAuth & Firestore premium checks
│       ├── state.js              # Shared UI state & cached DOM elements
│       ├── api.js                # Cloud DB, LeetCode sync, & checkout client
│       ├── ui.js                 # Dashboard, timer, company grid, & paywall card
│       └── main.js               # Bootstrap & DOM/tab event listeners
└── tests/
    ├── manifest.test.js          # MV3 manifest & asset path validation
    ├── sanitize.test.js          # XSS escaping, URL & path traversal tests
    ├── storage.test.js           # chrome.storage.local promise wrapper tests
    ├── github-sync.test.js       # GitHub API payload & sync unit tests
    ├── background-router.test.js # Service worker message routing tests
    ├── content-scripts.test.js   # Content themes, formatter & router tests
    ├── sidepanel-api.test.js     # Caching, Bearer auth, & LeetCode sync tests
    └── sidepanel-ui.test.js      # Formatter, timer & UI state tests
```

---

## Screenshots

> Capture these views directly from Chrome after loading the unpacked extension and place them in `docs/screenshots/`:

| View | Expected File | Description |
| :--- | :--- | :--- |
| **Active Problem Dashboard** | `docs/screenshots/sidepanel-dashboard.png` | Timer, theme switcher, format button, and company tags |
| **Company Prep Filter** | `docs/screenshots/company-prep.png` | Filterable problem table with solved indicators |
| **GitHub Push Modal** | `docs/screenshots/github-push-modal.png` | In-page modal injected after an Accepted submission |

---

## Getting Started (Load Unpacked)

No build step is required.

1. Clone this repository:
   ```bash
   git clone https://github.com/Aditya3113/ai-coding-mentor.git
   ```
2. Open `chrome://extensions/` in Google Chrome and enable **Developer mode**.
3. Click **Load unpacked** and select the `ai-coding-mentor/` root directory.
4. Open any problem on `https://leetcode.com/problems/...` and click the **AI Coding Mentor** toolbar icon.

### Configuration

- **GitHub Sync**: Click the gear icon in the side panel, enter a GitHub Classic Personal Access Token (`repo` scope), set your target repository name (defaults to `LeetCode-Solutions`), and save.
- **Backend API**: Update `API_BASE_URL` in [src/shared/config.js](src/shared/config.js) (defaults to `http://localhost:3000` for local development; see security notes below for production).

---

## Testing & CI/CD

Requires **Node.js >= 20** (uses the built-in `node --test` runner with zero third-party dependencies):

```bash
npm run lint           # Format, JSON, syntax, and unsafe-pattern lint checks
npm test               # 27 unit & manifest tests
npm run test:coverage  # Unit tests with Node coverage report
npm run check          # Runs lint + test
npm run package        # Build dist/ai-coding-mentor-v<version>.zip
```

- **Continuous Integration** ([.github/workflows/ci.yml](.github/workflows/ci.yml)): Runs `npm run lint`, `npm test`, and `npm run test:coverage` across Node `20` and `22` on every push and pull request to `main`, then builds and uploads the extension `.zip` as a 7-day artifact.
- **Automated Releases** ([.github/workflows/release.yml](.github/workflows/release.yml)): Triggered on pushing a `v*` tag (e.g., `git tag v1.0.0 && git push origin v1.0.0`), verifying tests and publishing the `.zip` archive plus `SHA256SUMS.txt` to GitHub Releases.

---

## Security Notes

- **Backend & Premium Verification**: Ensure your backend validates Firebase ID tokens (`Authorization: Bearer <token>`) on `/api/premium-database`, `/create-order`, and `/verify-order`, and sets `isPremium: true` server-side via the Firebase Admin SDK rather than relying on client Firestore writes.
- **Production HTTPS**: Replace `http://localhost:3000` in [src/shared/config.js](src/shared/config.js) with an `https://` origin and add it to `host_permissions` in [manifest.json](manifest.json) before publishing.
