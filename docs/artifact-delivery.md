# Exact CI artifact delivery

UI Design Sandbox delivers immutable CI build artifacts to `https://sandbox.shocker.cl`
under Governance ADR-010 (UDS-007, INF-014, UDS-040). Production activation is active
for pushes and merges to `main`, while manual rollbacks and Control-dispatched deliveries
remain available through `.github/workflows/sandbox-delivery.yml`.

## Build & Validate (`ci.yml`)

`CI artifact` (`.github/workflows/ci.yml`) checks out the exact PR head or push SHA, runs
packaging and verification tests, and builds once without deployment credentials. It
packages `dist/` as `artifact/sandbox.tar.gz` with an embedded `release.json` containing
`source_sha`, `workflow_run_id`, and `workflow_run_attempt`. The uploaded Actions artifact
name (`sandbox-<source_sha>-<run_attempt>`) includes the run attempt so reruns never
silently replace an earlier candidate. Actions and transport dependencies are pinned to
reviewed commit SHAs.

The sidecar (`artifact/sandbox.tar.gz.sha256`) and `package-result.json` bind the
compressed tar bytes. The Actions artifact digest binds the outer download ZIP container;
it is not the tar digest. `Build & Validate` validates and exports `source_sha`,
`artifact_id`, `artifact_sha256`, and normalized `transport_digest` as job outputs.

## Automatic deploy on push to `main` (`ci.yml`)

On `push` to `refs/heads/main` (never on `pull_request`), once `Build & Validate` passes,
`.github/workflows/ci.yml` automatically runs the `deploy` job (`Deploy to sandbox.shocker.cl`)
using the exact artifact produced by that run without rebuilding:

- **Isolation & serialization:** `deploy` requires `environment: sandbox-production`
  (restricted to branch `main`, with no manual approval blocker), requests only
  `actions: read` and `contents: read`, and shares `concurrency: { group: sandbox-production-delivery, cancel-in-progress: false }`
  with `sandbox-delivery.yml` so automatic deploys, reruns, and manual rollbacks never overlap.
- **Candidate verification:** `deploy` downloads the exact artifact ZIP and run metadata
  via `gh api` and runs `scripts/verify-delivery-candidate.py --allow-in-progress-run`.
  Because the parent `CI artifact` run is still `in_progress` while `deploy` executes,
  `--allow-in-progress-run` permits `status == "in_progress"` with `conclusion == null`
  while still enforcing run ID/attempt, `head_sha`, allowlisted `.github/workflows/ci.yml`
  path, artifact ID/name/digest, strict ZIP allowlist, tar SHA-256, sidecar,
  `package-result.json`, and inner `release.json`.
- **Guarded SSH delivery (`status` -> `deploy` -> `verify`):**
  1. Connects over SSH (`BatchMode=yes`, `IdentitiesOnly=yes`, `StrictHostKeyChecking=yes`)
     to the forced command `/usr/local/sbin/sandbox-delivery status` and fails closed if
     `status != "ok"`, `journal_pending` is not `false`, or `current` is absent/malformed.
  2. If `current` already matches `{source: source_sha, digest: artifact_sha256}`, the job
     reconciles idempotently (`disposition: "reconciled"`) without re-running `deploy`.
  3. Otherwise, it queries GitHub's compare API (`compare/<source_sha>...<expected_current>`)
     and fails closed if the live release is `ahead` (preventing out-of-order downgrades) or
     `identical` (same `source_sha` with a different artifact digest).
  4. Streams the verified `sandbox.tar.gz` to
     `deploy --source-sha <sha> --artifact-sha256 <digest> --expected-current <current_sha>`
     and validates the JSON response (`status`, `source_sha`, `artifact_sha256`, `previous`).
  5. Runs `verify --source-sha <sha>` to confirm live public HTTPS responses (`/`,
     `/m/balance-vim-log-redesign`, and uncached `/release.json`).
- **Bounded result artifact:** Regardless of outcome (`if: always()`), `deploy` writes
  `sandbox-auto-deploy-result.json`, appends it to the step summary, and uploads it as
  `sandbox-auto-deploy-result-<run_id>-<run_attempt>` (30-day retention) with no secrets,
  artifact bytes, or raw host output.

## Host layout & asset immutability

The target helper stages under `/var/www/ui-design-sandbox/releases/<sha>`,
switches `current` with an expected-current guard, checks public HTTPS root,
`/m/balance-vim-log-redesign`, and uncached `release.json`, and restores `current`/`previous`
automatically if the post-switch health check fails. Infrastructure owns installation and
Cloudflare/Nginx configuration.

CI builds Vite assets under `/releases/<source_sha>/`. Nginx serves those
immutable URLs from retained release directories, while the root HTML comes
from `current` without caching. This lets an already open page continue loading
its version's assets during deployment or rollback.

## Manual rollback & Control-dispatched delivery (`sandbox-delivery.yml`)

`.github/workflows/sandbox-delivery.yml` remains the dispatch-only recipe for manual
rollbacks and Control-dispatched deliveries. It runs solely from integrated `main`,
requires the `sandbox-production` environment, shares the `sandbox-production-delivery`
concurrency group, and enforces the strict default `verify-delivery-candidate.py` check
(`status == "completed"` and `conclusion == "success"`).

- **Manual rollback via GitHub Actions:** Dispatch `sandbox-delivery.yml` on `main` with
  `operation: rollback`, `request_id`, `expected_current` (the live SHA to replace),
  desired prior `source_sha` and `artifact_sha256`, and the canonical `request_binding`
  SHA-256. No rebuild is required because host releases used as `current`/`previous`
  remain on disk independently of the 30-day Actions artifact retention.
- **Host-side emergency rollback or recovery:** On the host, inspect state with
  `sudo /usr/local/sbin/sandbox-delivery status`, roll back to `previous` with
  `sudo /usr/local/sbin/sandbox-delivery rollback --expected-current <current_sha>`, or
  resolve an interrupted activation journal (`.activation.json`) with
  `sudo /usr/local/sbin/sandbox-delivery recover --expected-source <sha>`.
