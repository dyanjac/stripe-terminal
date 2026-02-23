# Repository Guidelines

## Project Structure & Module Organization
This is a React + Vite frontend for a Stripe Terminal POS simulation.

- `src/main.jsx`: app bootstrap.
- `src/App.jsx`: top-level layout and development notes.
- `src/components/TerminalSimulado.jsx`: main payment-terminal flow UI and Stripe Terminal integration.
- `src/*.css` and `src/components/*.css`: component and app styling.
- `public/`: static assets served as-is.
- `dist/`: production build output (generated; do not edit directly).

Keep new UI logic in `src/components` and colocate styles with the component when practical.

## Build, Test, and Development Commands
Use npm (lockfile is `package-lock.json`):

- `npm install`: install dependencies.
- `npm run dev`: start Vite dev server with HMR.
- `npm run build`: create production build in `dist/`.
- `npm run preview`: serve the built app locally for verification.
- `npm run lint`: run ESLint across the project.

Backend dependency for local flows: run an API server on `localhost:4242` with:
- `POST /api/terminal/connection_token`
- `POST /api/payments/create_intent`

## Coding Style & Naming Conventions
- Language: modern JS/JSX modules (`type: module`).
- Indentation: 2 spaces for new/updated files.
- Components: `PascalCase` (`TerminalSimulado.jsx`).
- Variables/functions/hooks: `camelCase`.
- CSS classes: descriptive kebab-case (for example, `terminal-container`, `status-badge`).
- Keep React components functional and hook-based.
- Linting source of truth: `eslint.config.js` (includes React Hooks and React Refresh rules).

Run `npm run lint` before opening a PR.

## Testing Guidelines
No test framework is currently configured. For now:

- treat `npm run lint` as the required quality gate;
- manually verify core payment states in the UI (discover reader, connect, collect, process).

If adding tests, prefer Vitest + React Testing Library and place tests near source files as `*.test.jsx`.

## Commit & Pull Request Guidelines
Git history is minimal (`init`), so follow a clean, imperative style:

- Commit subjects: short, present tense, action-first (for example, `add reader reconnect handling`).
- Keep commits focused (one logical change per commit).
- PRs should include: summary, why, validation steps (`npm run lint`, manual flow checks), and screenshots/GIFs for UI changes.
- Link related issue(s) when available.
