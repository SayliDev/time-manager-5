# CI pipeline

Workflow: `.github/workflows/ci.yml`. It runs on every pull request and on
pushes to `main` and `develop`. A new push on the same branch cancels the run
still in progress.

## Jobs

```
api ──────┐
client ───┼──> images (api, client) ──> compose
security ─┘
```

| Job | What it checks | Fails when |
|---|---|---|
| `api` | Ruff, Pytest, coverage report | lint error, failing test, coverage under 70 % |
| `client` | ESLint, TypeScript + Vite build | lint or build error |
| `security` | pip-audit, npm audit (client and root), Trivy secret scan | known vulnerability (HIGH or above for npm, any for pip), secret committed |
| `images` | builds `Dockerfile.prod` of the API and the client, Trivy image scan | fixable CRITICAL vulnerability in an image |
| `compose` | `docker compose config`, build, `up --wait` | the stack does not start |

`images` only runs when `api`, `client` and `security` pass, so a Docker image is
never built from code that fails its tests.

## Coverage report

- The total and a per-file table are written to the run summary (GitHub
  Actions → the run → Summary).
- The full report (`coverage.xml` and the HTML report `htmlcov/`) is uploaded
  as the `api-coverage` artifact, kept 14 days.
- Minimum required: **70 %** (`fail_under = 70` in `apps/api/.coveragerc`, also applied locally). Test files are excluded
  from the measure (`apps/api/.coveragerc`).

Run it locally:

```bash
cd apps/api
pytest --cov --cov-report=term-missing
```

## Security gates

### Dependencies

```bash
cd apps/api && pip-audit -r requirements.txt \
  --ignore-vuln PYSEC-2026-4298 --ignore-vuln PYSEC-2026-1325
cd apps/client && npm audit --audit-level=high
```

### Ignored advisories

Both have no fixed version. They are ignored after review, not by default:

| Advisory | Package | Why it is ignored |
|---|---|---|
| `PYSEC-2026-4298` (CVE-2026-85394) | `python-jose` 3.5.0 | The flaw lets an asymmetric public key be used as an HMAC secret. The API only signs and verifies with `HS256` and a server-side `SECRET_KEY`, and `jwt.decode` pins `algorithms=["HS256"]` (`core/security.py`), so no attacker-supplied key is ever used. |
| `PYSEC-2026-1325` (CVE-2024-23342) | `ecdsa` 0.19.2 (dependency of `python-jose`) | Timing attack on ECDSA signing (P-256). The API never signs with ECDSA. |

Follow-up: replace `python-jose` with `PyJWT`, which removes both packages, then
delete the two `--ignore-vuln` flags.

### Secrets and images: Trivy

Trivy runs as a container pinned to **0.69.3**. Do not move it to `latest` or to
0.69.4 – 0.69.6, and do not use `aquasecurity/trivy-action` or `setup-trivy`
tags: those were compromised in March 2026 (CVE-2026-33634) and stole CI
secrets.

Run the secret scan locally (with Docker):

```bash
docker run --rm -v "$PWD:/repo:ro" ghcr.io/aquasecurity/trivy:0.69.3 \
  fs /repo --scanners secret --skip-dirs "**/node_modules"
```

## Reading a failure

Open the failed job and the red step. Ruff errors are shown as annotations on
the pull request's changed files. For `compose`, the step "Show logs on failure"
prints the state and the logs of every container.
