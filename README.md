# SENTPORTAL

Software Engineering Transcript Portal for the Department of Software Engineering, FUTO. A desktop app for class advisors to keep student results and for the HOD to sign unofficial transcripts.

- What it does and why: [SPEC.md](SPEC.md)
- How the encryption works: [SECURITY.md](SECURITY.md)

## Layout

```
packages/crypto    all encryption, one file per job, with tests
packages/shared    types and the api contract shared by the app and the api
apps/api           the server: login codes, devices, stores ciphertext
apps/desktop       the electron app
  electron/          main process: keys, session, talking to the api
  src/               the screens (next.js, built as static files)
```

## Running it locally

You need Node 22 or newer, pnpm, and Postgres installed (`brew install postgresql`).

```bash
pnpm install
```

```bash
pnpm dev:db
```

Copy `.env.example` to `apps/api/.env` and fill in `SERVER_KEY` (the file says how to make one). Then create the tables and the HOD's account:

```bash
pnpm db:migrate
```

```bash
pnpm add-account --role hod --email hod@example.com --name "HOD Name"
```

Start the api, and in a second terminal, the app:

```bash
pnpm dev:api
```

```bash
pnpm dev:desktop
```

Without a `RESEND_API_KEY`, login codes are printed in the api's terminal instead of emailed. To keep email off for one run even when the key is set, blank it for that run:

```bash
RESEND_API_KEY= pnpm dev:api
```

Signed transcripts carry a QR code for the verify page at `<api address>/verify/<serial>`. Set `PUBLIC_URL` in `apps/api/.env` and `SENTPORTAL_API_URL` when building the app to the same public address of the API; in development both default to `http://localhost:8787`.

The AI helper for unfamiliar result sheets needs a `GROQ_API_KEY` in `apps/api/.env`. Without one, the app says the helper isn't set up and advisors pick the columns themselves.

To try device approval on one computer, run a second copy as a separate "computer":

```bash
SENTPORTAL_PROFILE=advisor pnpm --filter @sentportal/desktop start
```

## Checks

```bash
pnpm typecheck
```

```bash
pnpm test
```

The api tests need a test database. Create it once:

```bash
createdb -h localhost -p 5433 -U sentportal sentportal_test
```

## Code style

Every component and every job has its own file. Comments are short, lowercase and say why. Names read like plain English. TypeScript is strict with no `any`. See SPEC.md section 15.

## Installers

GitHub Actions builds the installers (`.github/workflows/installers.yml`): a Windows `.exe`, Mac `.dmg` files (Apple silicon and Intel) and a Linux `.AppImage`. They build on every push to `main`, when you push a version tag like `v0.2.0`, or by hand from the Actions tab. A version tag also makes a draft release with the installers attached.

Before the first real build, set the repository variable `SENTPORTAL_API_URL` (Settings, Secrets and variables, Actions, Variables) to the API's public address; it is built into the app.

The installers aren't code signed yet, so Windows SmartScreen and macOS Gatekeeper will warn the first time they're opened. On a Mac, right-click the app and choose Open.

To build one on your own computer:

```bash
cd apps/desktop && pnpm build && pnpm exec electron-builder --mac --publish never
```
