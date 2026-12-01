/***
 * MARK: reviewAssembly stale-refs integration tests
 * @description Proves the Track A remote-aware review path end-to-end against
 *   real temp git repositories: a Runner clone pushes `src.js` to
 *   `origin/kb/<task>` while the backend clone's local `kb/<task>` ref stays
 *   at the base tip. Pre-fix the review reads local refs only and returns
 *   the blank-MR shape (`files: []`, `aheadBy: 0`); post-fix a best-effort
 *   fetch refreshes `origin/kb/<task>` and the review renders the
 *   Runner-pushed commit without moving any local ref or touching the tree.
 ***/
/* eslint-disable security/detect-non-literal-fs-filename */
import { describe, it, expect, afterEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { buildTaskReview } from "./reviewAssembly.js";

function git(cwd, ...args) {
	return execFileSync("git", args, {
		cwd,
		stdio: ["ignore", "pipe", "pipe"],
	}).toString();
}

function rev(cwd, ref) {
	return git(cwd, "rev-parse", ref).trim();
}

const tempDirs = [];
afterEach(() => {
	while (tempDirs.length > 0) {
		const dir = tempDirs.pop();
		try {
			fs.rmSync(dir, { recursive: true, force: true });
		} catch {
			// ignore teardown errors
		}
	}
});

function track(dir) {
	tempDirs.push(dir);
	return dir;
}

function configureIdentity(dir) {
	git(dir, "config", "user.email", "kainbain-test@example.com");
	git(dir, "config", "user.name", "KainBain Test");
	git(dir, "config", "commit.gpgsign", "false");
}

/***
 * MARK: stale-refs topology fixture
 * @description Builds the Track A topology: a bare `origin`, a backend clone
 *   whose local `kb/<task>` sits at the base tip, and a runner clone that
 *   pushes one commit (`src.js`) to `origin/kb/<task>`. The backend runs one
 *   fetch while the tracking ref is still at base (so the bug shape is a
 *   STALE tracking ref, not a missing one) and then never fetches again.
 ***/
function initStaleTopology({ taskBranch = "kb/task-1" } = {}) {
	const root = track(fs.mkdtempSync(path.join(os.tmpdir(), "kb-review-stale-")));
	const origin = path.join(root, "origin.git");
	const backend = path.join(root, "backend");
	const runner = path.join(root, "runner");
	git(root, "init", "--bare", "-q", origin);

	git(root, "init", "-b", "main", "-q", backend);
	configureIdentity(backend);
	fs.writeFileSync(path.join(backend, "app.txt"), "line 1\n");
	git(backend, "add", "-A");
	git(backend, "commit", "-q", "-m", "init");
	git(backend, "remote", "add", "origin", origin);
	git(backend, "push", "-q", "origin", "main");
	git(backend, "checkout", "-q", "-b", taskBranch);
	git(backend, "push", "-q", "origin", taskBranch);
	// One fetch while everything agrees, so the backend holds a tracking
	// ref that is about to go stale (the production bug shape).
	git(backend, "fetch", "-q", "origin");
	const baseTip = rev(backend, taskBranch);

	git(root, "clone", "-q", origin, runner);
	configureIdentity(runner);
	git(runner, "checkout", "-q", taskBranch);
	fs.writeFileSync(path.join(runner, "src.js"), "export const agent = true;\n");
	git(runner, "add", "-A");
	git(runner, "commit", "-q", "-m", "agent work");
	// Mirrors runner/gitOps.js commitAndPush: branch:branch push to origin.
	git(runner, "push", "-q", "origin", `${taskBranch}:${taskBranch}`);
	const remoteTip = rev(runner, taskBranch);

	return { root, origin, backend, runner, baseTip, remoteTip, taskBranch };
}

function makeDeps(project, task) {
	return {
		projectStore: { getProject: () => project },
		taskStore: {
			getTask: () => task,
			updateTask: (pid, tid, updates) => Object.assign(task, updates),
			_recordHistory: (t, action) =>
				t.history.push({ timestamp: new Date().toISOString(), action }),
		},
		eventBridge: null,
	};
}

function makeTask(branch) {
	return {
		id: "task-1",
		projectId: "proj-1",
		branch,
		title: "Stale refs test",
		status: "waiting_human",
		history: [],
	};
}

function refsSnapshot(dir) {
	return git(dir, "for-each-ref").trim();
}

describe("reviewAssembly remote-aware review (Track A)", () => {
	it("shows Runner-pushed commits despite a stale local ref", async () => {
		const { origin, backend, baseTip, remoteTip, taskBranch } =
			initStaleTopology();
		expect(baseTip).not.toBe(remoteTip);

		const project = { id: "proj-1", useBranches: true };
		const task = makeTask(taskBranch);

		const headsBefore = refsSnapshot(backend);
		const lsRemoteBefore = git(origin, "ls-remote", origin).trim();
		const statusBefore = git(backend, "status", "--porcelain").trim();

		const review = await buildTaskReview(
			makeDeps(project, task),
			backend,
			"proj-1",
			"task-1",
		);

		// The Runner-pushed file renders with the remote-ahead count.
		expect(review.branchSupported).toBe(true);
		expect(review.branch).toBe(taskBranch);
		expect(review.files.map((f) => f.path)).toContain("src.js");
		expect(review.aheadBy).toBe(1);
		expect(review.behindBy).toBe(0);
		expect(review.headSha).toBe(remoteTip);
		expect(review.commits.map((c) => c.message)).toContain("agent work");

		// Read-only proof: no local ref moved, the tree is untouched, and
		// the remote gained nothing (the review fetched; it never pushed).
		expect(rev(backend, taskBranch)).toBe(baseTip);
		const headsAfter = refsSnapshot(backend);
		const localRefs = (snap) =>
			snap
				.split("\n")
				.filter((line) => line.includes("refs/heads/"))
				.sort();
		expect(localRefs(headsAfter)).toEqual(localRefs(headsBefore));
		expect(git(backend, "status", "--porcelain").trim()).toBe(statusBefore);
		expect(git(origin, "ls-remote", origin).trim()).toBe(lsRemoteBefore);
		// ...while the tracking ref did refresh to the Runner tip.
		expect(rev(backend, `origin/${taskBranch}`)).toBe(remoteTip);
	});

	it("falls back to the local review when no remote is configured", async () => {
		const { backend, taskBranch } = initStaleTopology();
		git(backend, "remote", "remove", "origin");
		// Local-only work still renders from the local ref.
		fs.writeFileSync(path.join(backend, "local.js"), "export const x = 1;\n");
		git(backend, "add", "-A");
		git(backend, "commit", "-q", "-m", "local work");
		const localTip = rev(backend, taskBranch);

		const review = await buildTaskReview(
			makeDeps({ id: "proj-1", useBranches: true }, makeTask(taskBranch)),
			backend,
			"proj-1",
			"task-1",
		);

		expect(review.branchSupported).toBe(true);
		expect(review.files.map((f) => f.path)).toContain("local.js");
		expect(review.headSha).toBe(localTip);
		expect(review.aheadBy).toBe(1);
	});

	it("falls back to the local review when the fetch fails", async () => {
		const { backend, root, taskBranch } = initStaleTopology();
		git(backend, "remote", "set-url", "origin", path.join(root, "missing.git"));
		fs.writeFileSync(path.join(backend, "local.js"), "export const x = 1;\n");
		git(backend, "add", "-A");
		git(backend, "commit", "-q", "-m", "local work");
		const localTip = rev(backend, taskBranch);

		const review = await buildTaskReview(
			makeDeps({ id: "proj-1", useBranches: true }, makeTask(taskBranch)),
			backend,
			"proj-1",
			"task-1",
		);

		expect(review.branchSupported).toBe(true);
		expect(review.files.map((f) => f.path)).toContain("local.js");
		expect(review.headSha).toBe(localTip);
	});

	it("keeps the local head when the branch was never pushed", async () => {
		const dir = track(fs.mkdtempSync(path.join(os.tmpdir(), "kb-review-nopush-")));
		git(dir, "init", "-b", "main", "-q");
		configureIdentity(dir);
		fs.writeFileSync(path.join(dir, "app.txt"), "line 1\n");
		git(dir, "add", "-A");
		git(dir, "commit", "-q", "-m", "init");
		// Remote exists but the task branch was never pushed: no tracking ref.
		const origin = path.join(dir, "origin.git");
		git(dir, "init", "--bare", "-q", origin);
		git(dir, "remote", "add", "origin", origin);
		git(dir, "push", "-q", "origin", "main");
		git(dir, "checkout", "-q", "-b", "kb/task-1");
		fs.writeFileSync(path.join(dir, "local.js"), "export const x = 1;\n");
		git(dir, "add", "-A");
		git(dir, "commit", "-q", "-m", "local work");
		const localTip = rev(dir, "kb/task-1");

		const review = await buildTaskReview(
			makeDeps({ id: "proj-1", useBranches: true }, makeTask("kb/task-1")),
			dir,
			"proj-1",
			"task-1",
		);

		expect(review.files.map((f) => f.path)).toContain("local.js");
		expect(review.headSha).toBe(localTip);
		expect(review.aheadBy).toBe(1);
	});

	it("keeps the local head when only the local side has commits", async () => {
		// No runner push in this topology: origin/kb/<task> stays at base
		// while the backend holds a local-only commit (remote behind).
		const root = track(fs.mkdtempSync(path.join(os.tmpdir(), "kb-review-localahead-")));
		const origin = path.join(root, "origin.git");
		const backend = path.join(root, "backend");
		const taskBranch = "kb/task-1";
		git(root, "init", "--bare", "-q", origin);
		git(root, "init", "-b", "main", "-q", backend);
		configureIdentity(backend);
		fs.writeFileSync(path.join(backend, "app.txt"), "line 1\n");
		git(backend, "add", "-A");
		git(backend, "commit", "-q", "-m", "init");
		git(backend, "remote", "add", "origin", origin);
		git(backend, "push", "-q", "origin", "main");
		git(backend, "checkout", "-q", "-b", taskBranch);
		git(backend, "push", "-q", "origin", taskBranch);
		git(backend, "fetch", "-q", "origin");
		fs.writeFileSync(path.join(backend, "local.js"), "export const x = 1;\n");
		git(backend, "add", "-A");
		git(backend, "commit", "-q", "-m", "local work");
		const localTip = rev(backend, taskBranch);

		const review = await buildTaskReview(
			makeDeps({ id: "proj-1", useBranches: true }, makeTask(taskBranch)),
			backend,
			"proj-1",
			"task-1",
		);

		expect(review.files.map((f) => f.path)).toContain("local.js");
		expect(review.headSha).toBe(localTip);
		expect(review.aheadBy).toBe(1);
	});

	it("prefers the remote head when diverged and preserves local commits", async () => {
		const { backend, remoteTip, taskBranch } = initStaleTopology();
		// Local-only commit on top of the same base the runner built on.
		git(backend, "checkout", "-q", taskBranch);
		fs.writeFileSync(path.join(backend, "local.js"), "export const x = 1;\n");
		git(backend, "add", "-A");
		git(backend, "commit", "-q", "-m", "local work");
		const localTip = rev(backend, taskBranch);
		expect(localTip).not.toBe(remoteTip);

		const review = await buildTaskReview(
			makeDeps({ id: "proj-1", useBranches: true }, makeTask(taskBranch)),
			backend,
			"proj-1",
			"task-1",
		);

		// Survey q4: remote wins on divergence; local commits are preserved
		// (the local ref is never reset), just not shown.
		expect(review.headSha).toBe(remoteTip);
		expect(review.files.map((f) => f.path)).toContain("src.js");
		expect(rev(backend, taskBranch)).toBe(localTip);
	});

	it("renders from the tracking ref when the local branch is missing", async () => {
		const { backend, remoteTip, taskBranch } = initStaleTopology();
		git(backend, "checkout", "-q", "main");
		git(backend, "branch", "-D", taskBranch);
		// Backend fetched before the delete in a previous life: refresh the
		// tracking ref to the runner tip without recreating the local branch.
		git(
			backend,
			"fetch",
			"origin",
			`refs/heads/${taskBranch}:refs/remotes/origin/${taskBranch}`,
		);
		expect(rev(backend, `origin/${taskBranch}`)).toBe(remoteTip);

		const review = await buildTaskReview(
			makeDeps({ id: "proj-1", useBranches: true }, makeTask(taskBranch)),
			backend,
			"proj-1",
			"task-1",
		);

		expect(review.branchSupported).toBe(true);
		expect(review.reason).toBeNull();
		expect(review.files.map((f) => f.path)).toContain("src.js");
		expect(review.headSha).toBe(remoteTip);
		expect(review.aheadBy).toBe(1);
	});

	it("keeps the frozen baseline primary with a remote-aware live section", async () => {
		const { backend, baseTip, taskBranch } = initStaleTopology();
		const mainTip = rev(backend, "main");
		expect(mainTip).toBe(baseTip);

		const project = {
			id: "proj-1",
			useBranches: true,
			preserveReviewDiffAfterMerge: true,
		};
		const task = makeTask(taskBranch);
		// Baseline SHAs predate the runner push: frozen diff is empty, live
		// (remote-aware) carries the runner commit as newSinceMerge.
		task.reviewBaseline = {
			baseSha: mainTip,
			headSha: baseTip,
			mainSha: mainTip,
			mergedAt: new Date().toISOString(),
			stageId: "merge-1",
		};

		const review = await buildTaskReview(
			makeDeps(project, task),
			backend,
			"proj-1",
			"task-1",
		);

		expect(review.preserved).toBe(true);
		expect(review.files).toEqual([]);
		expect(review.newSinceMerge).not.toBeNull();
		expect(review.newSinceMerge.files.map((f) => f.path)).toContain("src.js");
	});
});
