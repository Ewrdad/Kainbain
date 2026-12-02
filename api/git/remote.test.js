import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock child_process.spawn so tests never run real git.
const spawnMock = vi.fn();
vi.mock("node:child_process", () => ({
	spawn: (...args) => spawnMock(...args),
}));

import {
	hasRemote,
	pushBranchIfRemote,
	fetchBranchBestEffort,
	getBranchTrackingState,
} from "./remote.js";
import { GitError } from "./errors.js";

/***
 * MARK: git remote unit tests
 * @description Direct tests for the `api/git/remote.js` command family:
 *   remote existence checks and guarded push with auto-upstream tracking.
 *   child_process.spawn is mocked — no real git is ever invoked.
 ***/

/** Builds a fake spawn child that replays a mocked git response. */
function fakeChildFromResponse(
	{ stdout = "", stderr = "", code = 0, error = null } = {},
) {
	return {
		pid: 4242,
		stdout: {
			on: (ev, fn) => {
				if (ev === "data" && stdout) setImmediate(() => fn(Buffer.from(stdout)));
			},
		},
		stderr: {
			on: (ev, fn) => {
				if (ev === "data" && stderr) setImmediate(() => fn(Buffer.from(stderr)));
			},
		},
		on: (ev, fn) => {
			if (ev === "close") setImmediate(() => fn(error ? null : code, null));
			if (ev === "error" && error) setImmediate(() => fn(error));
		},
		kill: vi.fn(),
	};
}

describe("hasRemote", () => {
	beforeEach(() => {
		spawnMock.mockReset();
	});

	it("returns true when the remote URL resolves", async () => {
		spawnMock.mockImplementation((cmd, args) => {
			expect(cmd).toBe("git");
			expect(args).toEqual(["remote", "get-url", "origin"]);
			return fakeChildFromResponse({ stdout: "/tmp/remote.git\n" });
		});
		expect(await hasRemote("/repo")).toBe(true);
	});

	it("returns false when no remote is configured (never throws)", async () => {
		spawnMock.mockImplementation(() =>
			fakeChildFromResponse({ code: 128, stderr: "fatal: No such remote 'origin'" }),
		);
		expect(await hasRemote("/repo")).toBe(false);
	});

	it("returns false for unsafe remote names without spawning", async () => {
		expect(await hasRemote("/repo", "--upload-pack=touch")).toBe(false);
		expect(await hasRemote("/repo", "with space")).toBe(false);
		expect(spawnMock).not.toHaveBeenCalled();
	});

	it("looks up a custom remote name", async () => {
		spawnMock.mockImplementation((cmd, args) => {
			expect(args).toEqual(["remote", "get-url", "upstream"]);
			return fakeChildFromResponse({ stdout: "/tmp/up.git\n" });
		});
		expect(await hasRemote("/repo", "upstream")).toBe(true);
	});
});

describe("pushBranchIfRemote", () => {
	beforeEach(() => {
		spawnMock.mockReset();
	});

	it("skips with zero push spawned when no remote exists", async () => {
		const calls = [];
		spawnMock.mockImplementation((cmd, args) => {
			calls.push([...args]);
			return fakeChildFromResponse({ code: 128, stderr: "fatal: No such remote" });
		});
		const res = await pushBranchIfRemote("/repo", "kb/task-1");
		expect(res).toEqual({ pushed: false, skipped: "no-remote" });
		expect(calls.some((a) => a[0] === "push")).toBe(false);
	});

	it("pushes with -u on the first push (no upstream yet)", async () => {
		const calls = [];
		spawnMock.mockImplementation((cmd, args) => {
			calls.push([...args]);
			if (args[0] === "remote") return fakeChildFromResponse({ stdout: "/tmp/r.git" });
			if (args[0] === "rev-parse") {
				return fakeChildFromResponse({ code: 128, stderr: "fatal: no upstream" });
			}
			return fakeChildFromResponse({ stdout: "" });
		});
		const res = await pushBranchIfRemote("/repo", "kb/task-1");
		expect(res).toEqual({ pushed: true, skipped: null });
		expect(calls).toContainEqual(["push", "-u", "origin", "kb/task-1"]);
	});

	it("pushes plainly when an upstream already exists", async () => {
		const calls = [];
		spawnMock.mockImplementation((cmd, args) => {
			calls.push([...args]);
			if (args[0] === "remote") return fakeChildFromResponse({ stdout: "/tmp/r.git" });
			if (args[0] === "rev-parse") {
				return fakeChildFromResponse({ stdout: "origin/kb/task-1" });
			}
			return fakeChildFromResponse({ stdout: "" });
		});
		const res = await pushBranchIfRemote("/repo", "kb/task-1");
		expect(res).toEqual({ pushed: true, skipped: null });
		expect(calls).toContainEqual(["push", "origin", "kb/task-1"]);
		expect(calls.some((a) => a.includes("-u"))).toBe(false);
	});

	it("honors an explicit setUpstream override", async () => {
		const calls = [];
		spawnMock.mockImplementation((cmd, args) => {
			calls.push([...args]);
			if (args[0] === "remote") return fakeChildFromResponse({ stdout: "/tmp/r.git" });
			return fakeChildFromResponse({ stdout: "" });
		});
		const res = await pushBranchIfRemote("/repo", "kb/task-1", {
			setUpstream: true,
		});
		expect(res).toEqual({ pushed: true, skipped: null });
		expect(calls).toContainEqual(["push", "-u", "origin", "kb/task-1"]);
		// No upstream probe when the caller decides.
		expect(
			calls.some((a) => a.join(" ").includes("@{upstream}")),
		).toBe(false);
	});

	it("surfaces push failures as a catchable error (caller warns and continues)", async () => {
		spawnMock.mockImplementation((cmd, args) => {
			if (args[0] === "remote") return fakeChildFromResponse({ stdout: "/tmp/r.git" });
			if (args[0] === "rev-parse") {
				return fakeChildFromResponse({ code: 128, stderr: "fatal: no upstream" });
			}
			return fakeChildFromResponse({ code: 128, stderr: "fatal: Authentication failed" });
		});
		await expect(pushBranchIfRemote("/repo", "kb/task-1")).rejects.toBeInstanceOf(
			GitError,
		);
	});

	it("rejects invalid branch names without spawning", async () => {
		await expect(pushBranchIfRemote("/repo", "--force")).rejects.toBeInstanceOf(
			GitError,
		);
		expect(spawnMock).not.toHaveBeenCalled();
	});
});

describe("fetchBranchBestEffort", () => {
	beforeEach(() => {
		spawnMock.mockReset();
	});

	it("skips without fetching when no remote exists", async () => {
		const calls = [];
		spawnMock.mockImplementation((cmd, args) => {
			calls.push([...args]);
			return fakeChildFromResponse({ code: 128, stderr: "fatal: No such remote" });
		});
		const res = await fetchBranchBestEffort("/repo", "kb/task-1");
		expect(res).toMatchObject({ fetched: false, skipped: "no-remote" });
		expect(calls.some((a) => a[0] === "fetch")).toBe(false);
	});

	it("skips invalid branch names without spawning", async () => {
		const res = await fetchBranchBestEffort("/repo", "--force");
		expect(res).toMatchObject({ fetched: false, skipped: "bad-branch" });
		expect(spawnMock).not.toHaveBeenCalled();
	});

	it("skips invalid remote names without spawning", async () => {
		const res = await fetchBranchBestEffort("/repo", "kb/task-1", {
			remote: "--upload-pack=touch",
		});
		expect(res).toMatchObject({ fetched: false, skipped: "bad-remote" });
		expect(spawnMock).not.toHaveBeenCalled();
	});

	it("fetches with an explicit refspec so the tracking ref always updates", async () => {
		const calls = [];
		spawnMock.mockImplementation((cmd, args) => {
			calls.push([...args]);
			if (args[0] === "remote") return fakeChildFromResponse({ stdout: "/tmp/r.git" });
			return fakeChildFromResponse({ stdout: "" });
		});
		const res = await fetchBranchBestEffort("/repo", "kb/task-1");
		expect(res).toMatchObject({ fetched: true, skipped: null });
		expect(calls).toContainEqual([
			"fetch",
			"origin",
			"refs/heads/kb/task-1:refs/remotes/origin/kb/task-1",
		]);
	});

	it("resolves fetch-failed instead of throwing when the fetch fails", async () => {
		spawnMock.mockImplementation((cmd, args) => {
			if (args[0] === "remote") return fakeChildFromResponse({ stdout: "/tmp/r.git" });
			return fakeChildFromResponse({ code: 128, stderr: "fatal: Could not read from remote" });
		});
		const res = await fetchBranchBestEffort("/repo", "kb/task-1");
		expect(res.fetched).toBe(false);
		expect(res.skipped).toBe("fetch-failed");
		expect(res.detail).toMatch(/Could not read from remote/);
	});

	it("degrades to defaults for null options instead of throwing", async () => {
		const calls = [];
		spawnMock.mockImplementation((cmd, args) => {
			calls.push([...args]);
			if (args[0] === "remote") return fakeChildFromResponse({ stdout: "/tmp/r.git" });
			return fakeChildFromResponse({ stdout: "" });
		});
		const res = await fetchBranchBestEffort("/repo", "kb/task-1", null);
		expect(res).toMatchObject({ fetched: true, skipped: null, remote: "origin" });
		expect(calls).toContainEqual([
			"fetch",
			"origin",
			"refs/heads/kb/task-1:refs/remotes/origin/kb/task-1",
		]);
	});

	it("skips non-string branch names without spawning", async () => {
		const res = await fetchBranchBestEffort("/repo", null);
		expect(res).toMatchObject({ fetched: false, skipped: "bad-branch" });
		expect(spawnMock).not.toHaveBeenCalled();
	});

	it("resolves fetch-failed when the fetch times out", async () => {
		const hangingChild = () => ({
			pid: 4242,
			stdout: { on: () => {} },
			stderr: { on: () => {} },
			on: () => {},
			kill: vi.fn(),
		});
		spawnMock.mockImplementation((cmd, args) => {
			if (args[0] === "remote") return fakeChildFromResponse({ stdout: "/tmp/r.git" });
			return hangingChild();
		});
		const res = await fetchBranchBestEffort("/repo", "kb/task-1", { timeout: 50 });
		expect(res).toMatchObject({ fetched: false, skipped: "fetch-failed" });
		expect(res.detail).toMatch(/timed out/);
	});
});

describe("getBranchTrackingState", () => {
	const LOCAL = "a".repeat(40);
	const TRACKING = "b".repeat(40);

	beforeEach(() => {
		spawnMock.mockReset();
	});

	function route({ local = LOCAL, tracking = TRACKING, remoteAhead = 0, localAhead = 0 } = {}) {
		const calls = [];
		spawnMock.mockImplementation((cmd, args) => {
			calls.push([...args]);
			if (args[0] === "rev-parse" && args[2] === "refs/heads/kb/task-1") {
				return local
					? fakeChildFromResponse({ stdout: `${local}\n` })
					: fakeChildFromResponse({ code: 128, stderr: "fatal: unknown revision" });
			}
			if (args[0] === "rev-parse" && args[2] === "refs/remotes/origin/kb/task-1") {
				return tracking
					? fakeChildFromResponse({ stdout: `${tracking}\n` })
					: fakeChildFromResponse({ code: 128, stderr: "fatal: unknown revision" });
			}
			if (args[0] === "rev-list" && args[2] === `${local}..${tracking}`) {
				return fakeChildFromResponse({ stdout: `${remoteAhead}\n` });
			}
			if (args[0] === "rev-list" && args[2] === `${tracking}..${local}`) {
				return fakeChildFromResponse({ stdout: `${localAhead}\n` });
			}
			return fakeChildFromResponse({ code: 128, stderr: "fatal: unexpected" });
		});
		return calls;
	}

	it("returns an empty state for invalid branch names without spawning", async () => {
		const state = await getBranchTrackingState("/repo", "--force");
		expect(state).toEqual({
			localSha: null,
			trackingSha: null,
			remoteAhead: 0,
			localAhead: 0,
		});
		expect(spawnMock).not.toHaveBeenCalled();
	});

	it("returns an empty state for invalid remote names without spawning", async () => {
		const state = await getBranchTrackingState("/repo", "kb/task-1", {
			remote: "with space",
		});
		expect(state.trackingSha).toBeNull();
		expect(state.remoteAhead).toBe(0);
		expect(spawnMock).not.toHaveBeenCalled();
	});

	it("reports a missing tracking ref with zero counts", async () => {
		route({ tracking: null });
		const state = await getBranchTrackingState("/repo", "kb/task-1");
		expect(state).toEqual({
			localSha: LOCAL,
			trackingSha: null,
			remoteAhead: 0,
			localAhead: 0,
		});
	});

	it("reports a missing local ref with zero counts", async () => {
		route({ local: null });
		const state = await getBranchTrackingState("/repo", "kb/task-1");
		expect(state).toEqual({
			localSha: null,
			trackingSha: TRACKING,
			remoteAhead: 0,
			localAhead: 0,
		});
	});

	it("skips the rev-list probes when both tips are equal", async () => {
		const calls = route({ local: LOCAL, tracking: LOCAL });
		const state = await getBranchTrackingState("/repo", "kb/task-1");
		expect(state).toEqual({
			localSha: LOCAL,
			trackingSha: LOCAL,
			remoteAhead: 0,
			localAhead: 0,
		});
		expect(calls.some((a) => a[0] === "rev-list")).toBe(false);
	});

	it("counts each side's unique commits when diverged", async () => {
		route({ remoteAhead: 3, localAhead: 1 });
		const state = await getBranchTrackingState("/repo", "kb/task-1");
		expect(state).toEqual({
			localSha: LOCAL,
			trackingSha: TRACKING,
			remoteAhead: 3,
			localAhead: 1,
		});
	});

	it("degrades to defaults for null options instead of throwing", async () => {
		route({ remoteAhead: 1, localAhead: 0 });
		const state = await getBranchTrackingState("/repo", "kb/task-1", null);
		expect(state).toEqual({
			localSha: LOCAL,
			trackingSha: TRACKING,
			remoteAhead: 1,
			localAhead: 0,
		});
	});

	it("returns zero counts without probing rev-list when a sha is corrupt", async () => {
		const calls = [];
		spawnMock.mockImplementation((cmd, args) => {
			calls.push([...args]);
			if (args[0] === "rev-parse" && args[2] === "refs/heads/kb/task-1") {
				return fakeChildFromResponse({ stdout: `${LOCAL}\n` });
			}
			if (args[0] === "rev-parse") {
				return fakeChildFromResponse({ stdout: "--not-a-sha\n" });
			}
			return fakeChildFromResponse({ code: 128, stderr: "fatal: unexpected" });
		});
		const state = await getBranchTrackingState("/repo", "kb/task-1");
		expect(state).toEqual({
			localSha: LOCAL,
			trackingSha: "--not-a-sha",
			remoteAhead: 0,
			localAhead: 0,
		});
		expect(calls.some((a) => a[0] === "rev-list")).toBe(false);
	});

	it("fails closed to zero counts when rev-list is unreadable", async () => {
		spawnMock.mockImplementation((cmd, args) => {
			if (args[0] === "rev-parse" && args[2] === "refs/heads/kb/task-1") {
				return fakeChildFromResponse({ stdout: `${LOCAL}\n` });
			}
			if (args[0] === "rev-parse") {
				return fakeChildFromResponse({ stdout: `${TRACKING}\n` });
			}
			return fakeChildFromResponse({ code: 128, stderr: "fatal: bad revision" });
		});
		const state = await getBranchTrackingState("/repo", "kb/task-1");
		expect(state).toEqual({
			localSha: LOCAL,
			trackingSha: TRACKING,
			remoteAhead: 0,
			localAhead: 0,
		});
	});
});
