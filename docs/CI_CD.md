# CI/CD & Docker Architecture Guide

This document describes the GitHub Actions CI/CD pipelines and Docker configuration for the **Student Placement Tracker** full-stack application.

---

## 1. GitHub Actions Architecture

The repository separates **Continuous Integration (CI)** and **Container Image Building** into two independent workflows under `.github/workflows/`:

1. **[`.github/workflows/ci.yml`](../.github/workflows/ci.yml)** (`CI Pipeline`)
   - `backend-ci`: Checks out code, sets up Node.js 20 with `npm` caching, installs `backend/package-lock.json` via `npm ci`, runs an advisory `npm audit`, verifies JavaScript syntax (`node --check`), and runs optional `lint`, `test`, and `build` scripts.
   - `frontend-ci`: Checks out code, sets up Node.js 20 with `npm` caching, installs `frontend/package-lock.json` via `npm ci`, runs an advisory `npm audit`, runs optional `lint` and `test` scripts, and builds the Vite production bundle (`npm run build`).
   - `docker-validate`: Runs after both `backend-ci` and `frontend-ci` succeed (`needs: [backend-ci, frontend-ci]`). Validates `docker-compose.yml` using `docker compose config --quiet` and confirms Dockerfiles exist.

2. **[`.github/workflows/docker-build.yml`](../.github/workflows/docker-build.yml)** (`Docker Build`)
   - `validate-docker`: Validates `docker-compose.yml` syntax.
   - `build-images`: Runs a parallel matrix (`backend` and `frontend`) after `validate-docker`. Uses Docker Buildx with GitHub Actions layer caching (`type=gha`) to build production images from `backend/Dockerfile` and `frontend/Dockerfile` without pushing to any external registry (`push: false`, `load: true`), then inspects the built image.

CI and CD are intentionally separated: these workflows validate code and build container images without deploying to AWS or other paid cloud services. A future CD workflow (e.g., `cd.yml`) can reuse these Dockerfiles to push to Amazon ECR / GHCR and deploy.

---

## 2. Trigger Conditions

Both `ci.yml` and `docker-build.yml` run on:
- **`push`** to `main` and `development`
- **`pull_request`** targeting `main`
- **`workflow_dispatch`** (available on `docker-build.yml` for manual runs from the GitHub Actions UI)

**Concurrency control:** Both workflows use:
```yaml
concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true
```
If a developer pushes multiple commits rapidly to the same branch or PR, older in-progress runs are automatically cancelled to save runner minutes.

---

## 3. Docker Image Tagging Strategy

Images built by `docker-build.yml` are tagged based on the event and branch:
- **Every run:** `sha-<GITHUB_SHA>` (immutable commit traceability)
- **Pull requests to `main`:** `pr-<PR_NUMBER>` + `sha-<GITHUB_SHA>`
- **Pushes to `main`:** `main`, `latest`, and `sha-<GITHUB_SHA>`
- **Pushes to `development`:** `development` and `sha-<GITHUB_SHA>` (`latest` is never applied to `development`)

---

## 4. GitHub Secrets & Repository Configuration

### Current CI Requirements
No GitHub Secrets are required for `ci.yml` or `docker-build.yml` today because:
- No database connection is made during static syntax checks, Vite builds, or Docker image builds.
- Secrets are **never** baked into Docker images or printed in logs.

### Optional Repository Variable
| Name | Type | Purpose |
| :--- | :--- | :--- |
| `VITE_API_URL` | Repository **Variable** (`vars`) | Optional backend origin baked into the frontend Vite bundle (e.g. `https://api.example.com`). Defaults to `""` (relative `/api` path). |

### Future CD Secrets (When Adding Deployment)
When you add a deployment workflow later, store sensitive credentials in **Settings → Secrets and variables → Actions → Secrets**:
- `DATABASE_URL` (PostgreSQL connection string)
- `JWT_SECRET` (JWT signing key)
- `SMTP_USER` / `SMTP_PASS` (email credentials)
- Cloud/registry credentials (e.g., `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, or OIDC role ARN)

### Recommended Branch Protection (`main`)
In GitHub **Settings → Branches → Branch protection rules** for `main`:
1. Enable **Require a pull request before merging**.
2. Enable **Require status checks to pass before merging**.
3. Select the required checks: `Backend CI (Lint, Syntax, Test)`, `Frontend CI (Lint, Test, Build)`, `Validate Docker Configuration`, and `Build backend Image` / `Build frontend Image`.

---

## 5. Monitoring & Troubleshooting Failed Workflows

### How to Monitor
1. Open your repository on GitHub and click the **Actions** tab.
2. Select **CI Pipeline** or **Docker Build** on the left sidebar.
3. Click a workflow run to view its job dependency graph and click any job/step to inspect logs.

### Common Failures & Fixes
| Symptom | Likely Cause | Fix |
| :--- | :--- | :--- |
| `npm ci` fails with lockfile mismatch | `package.json` was edited without updating `package-lock.json` | Run `npm install` locally in `backend/` or `frontend/` and commit the updated `package-lock.json`. |
| `Verify backend JavaScript syntax` fails | Syntax error in a `.js` file | Check the file/line printed by `node --check` and fix the syntax error locally. |
| `Build frontend production bundle` fails | Missing import, JSX syntax error, or Vite config issue | Run `npm --prefix frontend run build` locally to reproduce and fix. |
| `Validate docker-compose.yml` fails | Invalid YAML indentation or unknown Compose key | Run `docker compose config` locally to see the exact line error. |
| `Build Docker image` fails on `COPY` or `RUN` | Missing file, `.dockerignore` excluding a needed file, or failed `npm ci` | Run `docker build ./backend` or `docker build ./frontend` locally to debug layer by layer. |

---

## 6. How to Modify Workflows in the Future

- **Adding ESLint or Tests:** Simply add `"lint"` or `"test"` scripts to `backend/package.json` or `frontend/package.json`. Both `ci.yml` jobs already run `npm run lint --if-present` and `npm test --if-present`, so they will execute automatically.
- **Updating Node.js Version:** Update `node-version: "20"` in `.github/workflows/ci.yml` and `FROM node:20-alpine` in `backend/Dockerfile` and `frontend/Dockerfile`.
- **Updating Pinned Action Versions:** Third-party actions are pinned to full 40-character commit SHAs for supply-chain security. To update an action, look up the new release tag's commit SHA (e.g., `gh api repos/<owner>/<repo>/git/ref/tags/<tag>`) and update both the SHA and the trailing version comment.
- **Adding CD (Deployment):** Create a separate `.github/workflows/cd.yml` triggered on `push` to `main` (or `workflow_run` after `Docker Build` succeeds) so CI remains fast and decoupled from deployment credentials.
