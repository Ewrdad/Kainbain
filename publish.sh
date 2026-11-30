#!/usr/bin/env bash
# publish.sh — build, tag, push, and write dist/ for changed components.
# Publish never deploys: it never touches ~/apps/kainbain and never restarts
# anything (AsymmetricUpdatesPlan DA5). Deploy is redeploy.sh on the target.
#
#   ./publish.sh [--detect [--base <ref>]] [--backend|--frontend|--runner|--all]
#                [--dry-run] [--fast]
# Exit codes: 0 published (or nothing to publish), 1 gate/build/push failed,
# 2 usage/config error (including a missing KAINBAIN_DOCKERHUB_NAMESPACE),
# 78 refused from a task worktree (kb/* branch).
set -uo pipefail
cd "$(dirname "$0")"
ORIG_ARGS=("$@")

MODE="detect"; BASE=""; DRY_RUN=0; FAST=0
COMPONENTS=""
while [ $# -gt 0 ]; do
  case "$1" in
    --detect) MODE="detect" ;;
    --backend) COMPONENTS="backend" ;;
    --frontend) COMPONENTS="frontend" ;;
    --runner) COMPONENTS="runner" ;;
    --all) COMPONENTS="backend frontend runner" ;;
    --base) shift; BASE="${1:-}" ;;
    --dry-run) DRY_RUN=1 ;;
    --fast) FAST=1 ;;
    *) echo "publish.sh: unknown argument: $1" >&2; exit 2 ;;
  esac
  shift
done

log() { echo "publish: $*"; }
# run echoes every external command in dry-run mode and executes none of them.
run() {
  if [ "$DRY_RUN" = "1" ]; then echo "would run: $*"; else echo "+ $*"; "$@"; fi
}

# --- Preflight (a): primary checkout only --------------------------------
# A Runner executes publish.sh as an ordinary ci stage inside the per-task
# worktree (branch kb/*). Publishing must ship merged main, so from a task
# worktree we re-exec ourselves in the primary checkout (first worktree).
# "Task worktree" is decided by PATH (linked worktree != primary), never by
# branch name alone: the primary checkout legitimately sits on a kb/* branch
# while the harness operates on a task there, and a runOnBranch=primary stage
# correctly runs in the primary — refusing there (exit 78) blocked publishes
# (e3b2624a-bc24-4698-9c78-86af7f6f3b5b, 2026-10-30). The default-branch
# check below still enforces what a publish actually ships.
_branch="$(git branch --show-current 2>/dev/null || true)"
case "$_branch" in
  kb/*)
    _primary="$(git worktree list --porcelain 2>/dev/null | awk '/^worktree /{print $2; exit}')"
    _here="$(pwd -P 2>/dev/null || echo "$PWD")"
    if [ -n "$_primary" ] && [ "$_here" != "$_primary" ]; then
      echo "publish: running from task worktree (branch $_branch at $_here) — re-exec in primary checkout $_primary"
      cd "$_primary"
      exec ./publish.sh "${ORIG_ARGS[@]}"
    elif [ -n "$_primary" ]; then
      log "primary checkout is on task branch '$_branch' (not a task worktree) — continuing here; the default-branch check below still applies"
    else
      echo "publish.sh: refusing to run from a task worktree (branch $_branch) — could not identify the primary worktree" >&2
      exit 78
    fi
    unset _primary _here ;;
esac
# Publish-source worktree helpers (mirrors deploy.sh's tip worktree; do not
# source deploy.sh). Publish ships the merged integration tip, not whatever
# branch the primary checkout sits on: tasks, merges, and publishes move
# independently (asymmetric), and the primary normally sits on a kb/* task
# branch with WIP. When this checkout is not the tip, re-exec from a
# pristine detached worktree at origin/<default> and leave the primary
# (branch, HEAD, staged/untracked WIP) byte-for-byte untouched.
publish_tip_worktree_path() {
  echo "${KAINBAIN_DEPLOY_SOURCE_DIR:-$HOME/.kainbain/deploy/source}"
}

materialize_publish_tip_worktree() {
  local branch="$1" tip_sha="$2" src
  src="$(publish_tip_worktree_path)"
  if [ -z "$src" ] || [ -z "$tip_sha" ]; then return 1; fi
  if [ "$(git -C "$src" rev-parse --show-toplevel 2>/dev/null || echo "")" = "$src" ]; then
    git -C "$src" fetch origin "$branch" >/dev/null 2>&1 || true
    git -C "$src" checkout -q --detach "$tip_sha" >/dev/null 2>&1 || return 1
    git -C "$src" reset --hard -q "$tip_sha" >/dev/null 2>&1 || return 1
    git -C "$src" clean -fdq >/dev/null 2>&1 || true
  elif [ -e "$src" ]; then
    if [ -d "$src" ] && [ -z "$(ls -A "$src" 2>/dev/null)" ]; then
      rmdir "$src" 2>/dev/null || return 1
    else
      return 1
    fi
    git worktree prune >/dev/null 2>&1 || true
    mkdir -p "$(dirname "$src")" 2>/dev/null || return 1
    git worktree add -q --detach "$src" "$tip_sha" >/dev/null 2>&1 || return 1
  else
    git worktree prune >/dev/null 2>&1 || true
    mkdir -p "$(dirname "$src")" 2>/dev/null || return 1
    git worktree add -q --detach "$src" "$tip_sha" >/dev/null 2>&1 || return 1
  fi
  [ "$(git -C "$src" rev-parse HEAD 2>/dev/null || echo "")" = "$tip_sha" ] || return 1
  # Fast-forward the local default-branch ref when it is simply behind, so
  # `git log main` stays truthful. Refused automatically when diverged or
  # checked out — never forced, never fails this function.
  git fetch origin "$branch:$branch" >/dev/null 2>&1 || true
  local primary_top
  primary_top="$(git rev-parse --show-toplevel 2>/dev/null || echo "")"
  if [ -n "$primary_top" ] && [ "$primary_top" != "$src" ] && [ -f "$primary_top/dist/release-manifest.json" ] && [ ! -f "$src/dist/release-manifest.json" ]; then
    mkdir -p "$src/dist" 2>/dev/null || true
    cp "$primary_top/dist/release-manifest.json" "$src/dist/release-manifest.json" 2>/dev/null || true
  fi
  return 0
}

# Default-branch gate, asymmetric form: being on the default branch is not
# the requirement — publishing the integration TIP is. A checkout already
# on the default branch and not behind it proceeds in place (a purely
# ahead local main is a just-landed merge whose push is pending). Anything
# else (task branch, behind, diverged) re-execs from the tip worktree.
# Only a proven failure to converge the tip refuses, as before.
require_default_branch_tree() {
  if [ "${KAINBAIN_ALLOW_BRANCH_DEPLOY:-}" = "1" ]; then
    log "KAINBAIN_ALLOW_BRANCH_DEPLOY=1 — publishing from a non-default branch (emergency opt-out)."
    return 0
  fi
  local current default_branch
  current="$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo unknown)"
  default_branch="$(git symbolic-ref refs/remotes/origin/HEAD 2>/dev/null | sed 's@^refs/remotes/origin/@@')"
  if [ -z "$default_branch" ]; then
    if git show-ref --verify --quiet refs/heads/main 2>/dev/null; then default_branch="main"
    elif git show-ref --verify --quiet refs/heads/master 2>/dev/null; then default_branch="master"; fi
  fi
  if [ "$current" = "HEAD" ] || [ "$current" = "unknown" ] || [ -z "$default_branch" ]; then
    log "default-branch check skipped (current='$current') — proceeding."
    return 0
  fi
  if [ "$current" = "$default_branch" ]; then
    # On the default branch: proceed unless the remote has moved past us
    # (behind/diverged would publish a stale tree under a fresh tag).
    local head_sha tip_sha
    head_sha="$(git rev-parse HEAD 2>/dev/null || echo "")"
    if git fetch origin "$default_branch" >/dev/null 2>&1; then
      tip_sha="$(git rev-parse --verify "origin/$default_branch" 2>/dev/null || echo "")"
      if [ -z "$head_sha" ] || [ -z "$tip_sha" ] || [ "$head_sha" = "$tip_sha" ] || git merge-base --is-ancestor "$tip_sha" "$head_sha" 2>/dev/null; then
        return 0
      fi
    else
      return 0
    fi
  fi
  if [ "${KAINBAIN_PUBLISH_FROM_TIP_WORKTREE:-}" = "1" ]; then
    log "refusing to publish: checkout is on '$current', not the default branch '$default_branch', and the tip worktree did not converge."
    return 1
  fi
  local tip_sha src
  if ! git fetch origin "$default_branch" >/dev/null 2>&1; then
    log "refusing to publish: checkout is on '$current' and 'origin/$default_branch' could not be fetched to build the tip source."
    return 1
  fi
  tip_sha="$(git rev-parse --verify "origin/$default_branch" 2>/dev/null || echo "")"
  src="$(publish_tip_worktree_path)"
  if [ -n "$tip_sha" ] && materialize_publish_tip_worktree "$default_branch" "$tip_sha"; then
    log "checkout is on '$current' — publishing the merged tip 'origin/$default_branch' ($(echo "$tip_sha" | cut -c1-7)) from '$src' instead; this checkout is left untouched."
    cd "$src" || return 1
    exec env KAINBAIN_PUBLISH_FROM_TIP_WORKTREE=1 "$src/publish.sh" "${ORIG_ARGS[@]}"
  fi
  log "refusing to publish: checkout is on '$current', not the default branch '$default_branch', and the tip worktree at '$src' could not be materialized."
  return 1
}
require_default_branch_tree || exit 1

# --- Component selection ---------------------------------------------------
if [ -z "$COMPONENTS" ]; then
  if [ -n "$BASE" ]; then DETECT_OUT="$(node scripts/detect-changed-components.mjs --base "$BASE" --json)"
  else DETECT_OUT="$(node scripts/detect-changed-components.mjs --json)"; fi
  COMPONENTS="$(printf '%s' "$DETECT_OUT" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{console.log(JSON.parse(s).components.join(" "))}catch{console.log("")}})')"
fi
if [ -z "$COMPONENTS" ]; then log "nothing to publish"; exit 0; fi
log "components: $COMPONENTS"

has_image=0
for c in $COMPONENTS; do case "$c" in backend|frontend) has_image=1 ;; esac; done

# --- Preflight (b/c): namespace, compat, clean tree ------------------------
if [ "$has_image" = "1" ] && [ -z "${KAINBAIN_DOCKERHUB_NAMESPACE:-}" ]; then
  echo "publish.sh: KAINBAIN_DOCKERHUB_NAMESPACE is not set — set it to your Docker Hub namespace before publishing images" >&2
  exit 2
fi
if ! node scripts/check-component-compat.mjs; then
  echo "publish.sh: compatibility check failed — nothing published" >&2
  exit 1
fi
component_paths() {
  case "$1" in
    backend) echo "api shared Dockerfile docker-entrypoint.sh" ;;
    frontend) echo "frontend shared" ;;
    runner) echo "runner shared api startRunner.sh scripts/package-runner.sh scripts/package-runner.mjs scripts/generate-runner-manifest.mjs scripts/migrate-runner-to-wrapper.sh scripts/install-local-runner.sh scripts/lib/runner-install-root.sh" ;;
  esac
}
for c in $COMPONENTS; do
  dirty="$(git status --porcelain -- $(component_paths "$c"))"
  if [ -n "$dirty" ]; then
    if [ "$DRY_RUN" = "1" ]; then
      log "warning (dry-run): $c has uncommitted changes, a real publish would refuse:"; printf '%s\n' "$dirty"
    else
      echo "publish.sh: refusing to publish $c — uncommitted changes would make its tag lie:" >&2
      printf '%s\n' "$dirty" >&2
      exit 1
    fi
  fi
done

SHORTSHA="$(git rev-parse --short HEAD)"
FULLSHA="$(git rev-parse HEAD)"
api_version_of() {
  node -e 'console.log(JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")).apiVersion)' "$1/version.json"
}

# --- Dependency bootstrap (clean-checkout & stale-worktree safe) -----------
# Publish may run in a pristine tree (fresh tip worktree, fresh clone, CI)
# where node_modules does not exist yet, OR in a persistent warm tip worktree
# where node_modules exists from an older commit before a new dependency (e.g.
# mermaid in frontend/package.json, 2026-11-14 task 5a38ad45) was added.
# Checking `[ ! -d frontend/node_modules ]` alone missed new dependencies on
# warm tip worktrees (`Rolldown failed to resolve import "mermaid"`). Verify
# that every dependency in package.json resolves under node_modules/<name>,
# matching scripts/run-tests.mjs workspaceDepsInstalled.
deps_installed_for() {
  [ -d "$1/node_modules" ] || return 1
  [ -f "$1/package.json" ] || return 0
  node -e '
    const fs = require("fs"), path = require("path"), pkg = process.argv[1];
    const m = JSON.parse(fs.readFileSync(path.join(pkg, "package.json"), "utf8"));
    const deps = Object.keys({ ...(m.dependencies || {}), ...(m.devDependencies || {}) });
    for (const d of deps) {
      if (!fs.existsSync(path.join(pkg, "node_modules", d, "package.json"))) process.exit(1);
    }
  ' "$1" 2>/dev/null
}
ensure_deps_for() {
  case "$1" in
    backend|runner)
      # Backend gates run the api suite; the runner bundle embeds api/.
      if ! deps_installed_for api; then
        log "installing api dependencies (clean or stale checkout)..."
        run npm install --prefix api --include=dev || return 1
      fi
      ;;
    frontend)
      if ! deps_installed_for frontend; then
        log "installing frontend dependencies (clean or stale checkout)..."
        run npm install --prefix frontend --include=dev || return 1
      fi
      ;;
  esac
  return 0
}
for c in $COMPONENTS; do
  ensure_deps_for "$c" || { echo "publish.sh: dependency install failed for $c — nothing published" >&2; exit 1; }
done

# --- Gates + builds for every flagged component first (atomicity, step 5) --
gate_for() {
  case "$1" in
    backend) run npm run test:api && run npm run lint:api ;;
    frontend) run npm run test:frontend && run npm run lint:frontend && run npm run build:frontend ;;
    runner)
      # Single-sourced: the runner suite list lives in scripts/run-tests.mjs
      # (RUNNER_TEST_SUITES) and is read live via --print-runner-suites —
      # never hardcode runner suite files here, or a new suite runs in the
      # gate but not in publish (or vice versa). Explicit file list, never
      # a bare directory (`node --test runner/` mis-resolves on current
      # Node) or a shell glob. The lookup always executes (even under
      # --dry-run, where only the test command is echoed), and fails
      # closed: a failed or empty lookup refuses with a message instead of
      # running a vacuous `node --test` with no files. Bash + node only.
      local _suites_out _suite
      local -a _suites
      _suites=()
      _suites_out="$(node scripts/run-tests.mjs --print-runner-suites)" || { echo "publish.sh: cannot list runner suites (scripts/run-tests.mjs --print-runner-suites failed) — refusing to run a gate with no files" >&2; return 1; }
      [ -n "$_suites_out" ] || { echo "publish.sh: empty runner suite list from scripts/run-tests.mjs --print-runner-suites — refusing to run a gate with no files" >&2; return 1; }
      while IFS= read -r _suite; do
        [ -n "$_suite" ] && _suites+=("$_suite")
      done <<< "$_suites_out"
      [ "${#_suites[@]}" -gt 0 ] || { echo "publish.sh: empty runner suite list from scripts/run-tests.mjs --print-runner-suites — refusing to run a gate with no files" >&2; return 1; }
      run node --test "${_suites[@]}" ;;
  esac
}
if [ "$COMPONENTS" = "backend frontend runner" ] && [ "$FAST" != "1" ]; then
  run npm run test:canary || exit 1
fi
for c in $COMPONENTS; do
  if [ "$FAST" = "1" ]; then log "skipping unit gates for $c (--fast; compat check above still ran)";
  else gate_for "$c" || { echo "publish.sh: gate failed for $c — nothing published" >&2; exit 1; }; fi
done
# --fast still builds the frontend (a publish must prove it compiles).
if [ "$FAST" = "1" ]; then
  case " $COMPONENTS " in *" frontend "*) run npm run build:frontend || exit 1 ;; esac
fi

# Auto-bump runner/version.json when publishing runner changes on a newer
# commit than the existing runner-v<version> tag, so every deploy that
# changes the runner automatically cuts a fresh semver release (and
# triggers runner-release.yml). Manual bumps (tag does not exist yet) and
# re-publishing the exact same commit (tag already points at HEAD) are
# left untouched.
PLANNED_RUNNER_VERSION=""
auto_bump_runner_version_if_needed() {
  local ver tag tag_sha next_ver default_branch
  ver="$(node -e 'console.log(JSON.parse(require("fs").readFileSync("runner/version.json","utf8")).runnerVersion)' 2>/dev/null || echo "")"
  ver="${ver#v}"
  if ! [[ "$ver" =~ ^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$ ]]; then
    return 0
  fi
  PLANNED_RUNNER_VERSION="$ver"
  tag="runner-v$ver"
  tag_sha="$(git rev-parse -q --verify "${tag}^{}" 2>/dev/null || true)"
  if [ -z "$tag_sha" ]; then
    tag_sha="$(git ls-remote --tags origin "refs/tags/${tag}^{}" "refs/tags/${tag}" 2>/dev/null | awk 'NR==1{first=$1} /\^\{\}$/{peeled=$1} END{print (peeled ? peeled : first)}')"
  fi
  if [ -z "$tag_sha" ] || [ "$tag_sha" = "$FULLSHA" ]; then
    return 0
  fi
  local all_tags
  all_tags="$( { git tag -l 'runner-v*' 2>/dev/null; git ls-remote --tags origin 'refs/tags/runner-v*' 2>/dev/null | awk '{print $2}' | sed -e 's@^refs/tags/@@' -e 's@\^{}$@@'; } | sort -u )"
  next_ver="$(ALL_TAGS="$all_tags" CUR_VER="$ver" node -e '
    const parse = (s) => {
      const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(String(s || "").trim().replace(/^runner-v|^v/, ""));
      return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
    };
    const cmp = (a, b) => (a[0] - b[0]) || (a[1] - b[1]) || (a[2] - b[2]);
    let best = parse(process.env.CUR_VER.replace(/-.*$/, "")) || [0, 1, 0];
    for (const line of (process.env.ALL_TAGS || "").split(/\r?\n/)) {
      const p = parse(line);
      if (p && cmp(p, best) > 0) best = p;
    }
    console.log(`${best[0]}.${best[1]}.${best[2] + 1}`);
  ')"
  if [ -z "$next_ver" ]; then
    echo "publish.sh: failed to compute next runnerVersion from '$ver'" >&2
    return 1
  fi
  PLANNED_RUNNER_VERSION="$next_ver"
  if [ "$DRY_RUN" = "1" ]; then
    echo "would bump runner/version.json: $ver -> $next_ver (new commits since $tag)"
    return 0
  fi
  NEXT_VER="$next_ver" node -e '
    const fs = require("fs");
    const raw = fs.readFileSync("runner/version.json", "utf8");
    const updated = raw.replace(/("runnerVersion"\s*:\s*")[^"]+(")/, `$1${process.env.NEXT_VER}$2`);
    if (updated === raw) throw new Error("runnerVersion field not found in runner/version.json");
    fs.writeFileSync("runner/version.json", updated);
  ' || return 1
  default_branch="$(git symbolic-ref refs/remotes/origin/HEAD 2>/dev/null | sed 's@^refs/remotes/origin/@@')"
  if [ -z "$default_branch" ]; then
    if git show-ref --verify --quiet refs/heads/main 2>/dev/null; then default_branch="main"
    elif git show-ref --verify --quiet refs/heads/master 2>/dev/null; then default_branch="master"
    else default_branch="main"; fi
  fi
  git add runner/version.json || return 1
  if git config user.email >/dev/null 2>&1 && git config user.name >/dev/null 2>&1; then
    git commit -m "chore(runner): bump runnerVersion to $next_ver" || return 1
  else
    git -c user.name="KainBain Publish" -c user.email="kainbain-publish@local" commit -m "chore(runner): bump runnerVersion to $next_ver" || return 1
  fi
  git push origin "HEAD:refs/heads/$default_branch" || return 1
  FULLSHA="$(git rev-parse HEAD)"
  SHORTSHA="$(git rev-parse --short HEAD)"
  log "auto-bumped runner/version.json: $ver -> $next_ver (pushed to origin/$default_branch at $SHORTSHA)"
}
case " $COMPONENTS " in
  *" runner "*)
    auto_bump_runner_version_if_needed || { echo "publish.sh: runner version auto-bump failed — nothing published" >&2; exit 1; }
    ;;
esac

# Bundle git history into the backend image: the container has no .git and
# the host $PROD_DIR/changelog.json is not mounted into it, so the API serves
# api/bundled-changelog.json (COPY api/ in the Dockerfile) as its changelog.
case " $COMPONENTS " in
  *" backend "*)
    run node scripts/generate-changelog.mjs --limit 200 --out api/bundled-changelog.json || { echo "publish.sh: changelog bundling failed — nothing published" >&2; exit 1; }
    ;;
esac

for c in $COMPONENTS; do
  case "$c" in
    backend)
      TAG="$(api_version_of api)-$SHORTSHA"
      run docker build -f Dockerfile \
        --build-arg KAINBAIN_BUILD_REF="$SHORTSHA" \
        --build-arg KAINBAIN_BUILD_NUMBER="${KAINBAIN_BUILD_NUMBER:-0}" \
        -t "kainbain-backend:$TAG" . || exit 1
      ;;
    frontend)
      TAG="$(api_version_of frontend)-$SHORTSHA"
      RANGE="$(node -e 'console.log(JSON.parse(require("fs").readFileSync("frontend/version.json","utf8")).requires.backendApi)')"
      run docker build -f frontend/Dockerfile \
        --build-arg VITE_BUILD_REF="$SHORTSHA" \
        --build-arg VITE_BACKEND_API_RANGE="$RANGE" \
        -t "kainbain-frontend:$TAG" . || exit 1
      ;;
    runner)
      run bash scripts/package-runner.sh "$SHORTSHA" || exit 1
      ;;
  esac
done
if [ "$DRY_RUN" = "1" ]; then
  for c in $COMPONENTS; do
    case "$c" in
      backend|frontend)
        TAG="$(api_version_of "$([ "$c" = backend ] && echo api || echo frontend)")-$SHORTSHA"
        echo "would run: docker tag kainbain-$c:$TAG docker.io/$KAINBAIN_DOCKERHUB_NAMESPACE/kainbain-$c:$TAG"
        echo "would run: docker push docker.io/$KAINBAIN_DOCKERHUB_NAMESPACE/kainbain-$c:$TAG"
        echo "would run: docker tag kainbain-$c:$TAG docker.io/$KAINBAIN_DOCKERHUB_NAMESPACE/kainbain-$c:latest"
        echo "would run: docker push docker.io/$KAINBAIN_DOCKERHUB_NAMESPACE/kainbain-$c:latest"
        ;;
      runner)
        RUNNER_V="${PLANNED_RUNNER_VERSION:-$(node -e 'console.log(JSON.parse(require("fs").readFileSync("runner/version.json","utf8")).runnerVersion)' 2>/dev/null || echo unknown)}"
        echo "would run: git tag -a runner-v${RUNNER_V#v} -m <release notes> $FULLSHA"
        echo "would run: git push origin runner-v${RUNNER_V#v}"
        ;;
    esac
  done
  log "dry-run: nothing built, pushed, or written"
  exit 0
fi

# --- Push only now that every flagged component is green --------------------
# digest_of_image resolves the registry digest (sha256 of the image manifest)
# of a just-pushed image: buildx imagetools first, RepoDigests as fallback.
# Empty when docker or the registry cannot answer — the ad-site build section
# then falls back to the tag alone.
digest_of_image() {
  local img="$1" d=""
  d="$(docker buildx imagetools inspect "$img" --format '{{.Digest}}' 2>/dev/null | tr -d '[:space:]' || true)"
  case "$d" in sha256:*) echo "$d"; return 0 ;; esac
  d="$(docker inspect --format '{{range .RepoDigests}}{{println .}}{{end}}' "$img" 2>/dev/null | grep -o 'sha256:[a-f0-9]\{64\}' | head -1 || true)"
  echo "$d"
}
PUBLISHED=""
DIGEST_backend=""; DIGEST_frontend=""
# release_runner_tag cuts the runner release: an annotated runner-v* tag on
# the published commit, pushed to origin, which triggers runner-release.yml
# (build + sign + GitHub release). The tag is the version source of truth;
# cutting a release is bumping runner/version.json's runnerVersion, merging,
# and publishing the runner. Idempotent: an existing tag (local or remote)
# skips with a message instead of failing, so re-publishing an unchanged
# runner is a no-op success.
release_runner_tag() {
  local ver tag
  ver="$(node -e 'console.log(JSON.parse(require("fs").readFileSync("runner/version.json","utf8")).runnerVersion)')"; ver="${ver#v}"
  if ! [[ "$ver" =~ ^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$ ]]; then
    echo "publish.sh: runner/version.json runnerVersion '$ver' is not semver — bump it to cut a release" >&2
    return 1
  fi
  tag="runner-v$ver"
  if git rev-parse "$tag" >/dev/null 2>&1; then
    log "runner release $tag already exists locally — skipping tag (fleet updates from the existing release)"
    return 0
  fi
  if git ls-remote --tags origin "$tag" 2>/dev/null | grep -q .; then
    log "runner release $tag already exists on origin — skipping tag (fleet updates from the existing release)"
    return 0
  fi
  git tag -a "$tag" -m "Runner $tag" "$FULLSHA" || return 1
  git push origin "$tag" || return 1
  log "tagged + pushed $tag — runner-release.yml builds the signed release from it"
}
for c in $COMPONENTS; do
  case "$c" in
    backend|frontend)
      TAG="$(api_version_of "$([ "$c" = backend ] && echo api || echo frontend)")-$SHORTSHA"
      IMAGE="docker.io/$KAINBAIN_DOCKERHUB_NAMESPACE/kainbain-$c:$TAG"
      docker tag "kainbain-$c:$TAG" "$IMAGE" && docker push "$IMAGE" || exit 1
      docker tag "kainbain-$c:$TAG" "docker.io/$KAINBAIN_DOCKERHUB_NAMESPACE/kainbain-$c:latest" \
        && docker push "docker.io/$KAINBAIN_DOCKERHUB_NAMESPACE/kainbain-$c:latest" || exit 1
      echo "pushed: $IMAGE"
      echo "pushed: docker.io/$KAINBAIN_DOCKERHUB_NAMESPACE/kainbain-$c:latest"
      D="$(digest_of_image "$IMAGE")"
      [ -n "$D" ] && echo "digest: $c $D"
      case "$c" in backend) DIGEST_backend="$D" ;; frontend) DIGEST_frontend="$D" ;; esac
      PUBLISHED="$PUBLISHED $c"
      ;;
    runner)
      release_runner_tag || exit 1
      PUBLISHED="$PUBLISHED runner"
      ;;
  esac
done

# --- Release manifest (carried forward) + history ---------------------------
mkdir -p dist
PUBLISHED="$PUBLISHED" SHORTSHA="$SHORTSHA" FULLSHA="$FULLSHA" NS="${KAINBAIN_DOCKERHUB_NAMESPACE:-}" \
DIGEST_backend="$DIGEST_backend" DIGEST_frontend="$DIGEST_frontend" node <<'NODE'
const fs = require("fs");
const published = process.env.PUBLISHED.trim().split(/\s+/).filter(Boolean);
let manifest = { components: {} };
try { manifest = JSON.parse(fs.readFileSync("dist/release-manifest.json", "utf8")); } catch {}
if (!manifest.components) manifest.components = {};
const now = new Date().toISOString();
const ver = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
const short = process.env.SHORTSHA, ns = process.env.NS;
for (const c of published) {
  if (c === "backend") {
    const v = ver("api/version.json");
    manifest.components.backend = { apiVersion: v.apiVersion, image: `docker.io/${ns}/kainbain-backend:${v.apiVersion}-${short}`, tag: `${v.apiVersion}-${short}`, digest: process.env.DIGEST_backend || null };
  } else if (c === "frontend") {
    const v = ver("frontend/version.json");
    manifest.components.frontend = { apiVersion: v.apiVersion, image: `docker.io/${ns}/kainbain-frontend:${v.apiVersion}-${short}`, tag: `${v.apiVersion}-${short}`, digest: process.env.DIGEST_frontend || null, requiresBackendApi: v.requires.backendApi };
  } else if (c === "runner") {
    const v = ver("runner/version.json");
    const artifact = `kainbain-runner-${short}.tar.gz`;
    const crypto = require("crypto");
    const sha256 = crypto.createHash("sha256").update(fs.readFileSync(`dist/${artifact}`)).digest("hex");
    manifest.components.runner = { apiVersion: v.apiVersion, artifact, sha256, requiresBackendApi: v.requires.backendApi };
  }
}
manifest.publishedAt = now;
manifest.commit = process.env.FULLSHA;
fs.writeFileSync("dist/release-manifest.json", JSON.stringify(manifest, null, 2) + "\n");
const line = JSON.stringify({ publishedAt: now, commit: manifest.commit, components: Object.fromEntries(published.map((c) => [c, manifest.components[c]])) });
fs.appendFileSync("dist/release-history.jsonl", line + "\n");
console.log("wrote dist/release-manifest.json");
NODE
# --- Ad-site build info (best effort, never fails the publish) --------------
# dist/build-info.json feeds the ad-site's "latest build" section (image
# digests, build number, commit, trivy summary); sync-adsite.sh stages it onto
# the site on the same publish.
if ! node scripts/generate-build-info.mjs; then
  log "warning: generate-build-info.mjs failed — ad-site build section keeps the previous build-info.json"
fi
# Retention: keep the newest 5 runner tarballs in dist/ (older ones are
# reproducible from their commit and only bloat the ad-site/S3 sync).
ls -t dist/kainbain-runner-*.tar.gz 2>/dev/null | tail -n +6 | while read -r old; do log "pruning old runner tarball: $old"; rm -f "$old"; done
# Tip-worktree dist sync-back: a publish that re-exec'd into the tip worktree
# wrote dist/ THERE, while update.sh and manual runs read the PRIMARY
# checkout's dist/. Without this, the release is stranded and update reports
# "already current" (2026-11-02: tip published 674ae08, primary/apps stayed
# 06e8949, Update went green having deployed nothing).
# Two re-exec paths land here: publish.sh's own tip re-exec above
# (KAINBAIN_PUBLISH_FROM_TIP_WORKTREE=1) and deploy.sh's tip re-exec
# (KAINBAIN_DEPLOY_FROM_TIP_WORKTREE=1, set before deploy.sh invokes
# publish.sh). The second path was missed: publish.sh saw a detached HEAD,
# skipped its own re-exec, and never synced back — every Merge→Publish→
# Update pipeline release was stranded in the tip worktree while Update
# reported "already current" (2026-11-02, task a654a254: tip published
# d29401e, primary/apps stayed 6a2647b, Final review reached undeployed).
# After syncing, verify the primary manifest names this commit; a stranded
# release fails the stage loudly instead of letting Update no-op green.
if [ "${KAINBAIN_PUBLISH_FROM_TIP_WORKTREE:-}" = "1" ] || [ "${KAINBAIN_DEPLOY_FROM_TIP_WORKTREE:-}" = "1" ]; then
  SYNC_PRIMARY_TOP="$(git worktree list --porcelain 2>/dev/null | awk '/^worktree /{print $2; exit}')"
  SYNC_PRIMARY_TOP="$SYNC_PRIMARY_TOP" SYNC_PUBLISHED="$PUBLISHED" SYNC_SHORTSHA="$SHORTSHA" \
    node scripts/sync-tip-dist.mjs || log "warning: tip dist sync-back failed — verifying primary dist before reporting success."
  _primary_commit="$(node -e 'try{console.log(JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")).commit||"")}catch{console.log("")}' "$SYNC_PRIMARY_TOP/dist/release-manifest.json" 2>/dev/null)"
  if [ -n "$SYNC_PRIMARY_TOP" ] && [ "$_primary_commit" != "$FULLSHA" ]; then
    echo "publish.sh: release $FULLSHA is stranded in the tip worktree — primary dist at $SYNC_PRIMARY_TOP/dist names '${_primary_commit:-none}'. Refusing to report success; Update would deploy nothing. Re-run the publish or copy dist/release-manifest.json + dist/release-history.jsonl + the runner tarball to the primary dist by hand." >&2
    exit 1
  fi
  unset _primary_commit
fi
log "published:$PUBLISHED"
