import { describe, it, expect, vi, beforeEach } from "vitest";
import { resolveReviewHead } from "./reviewAssembly.js";
import { getBranchTrackingState } from "./git/remote.js";

/***
 * MARK: resolveReviewHead unit tests
 * @description Locks the Track A head-selection truth table: the
 *   `origin/<branch>` tracking ref wins when it carries commits the local
 *   ref lacks (strictly ahead or diverged), the local branch wins otherwise,
 *   and a missing local branch with a live tracking ref still renders. The
 *   git remote module is mocked — real-repo coverage lives in
 *   reviewAssembly.staleRefs.integration.test.js.
 ***/

vi.mock("./git/remote.js", () => ({
	fetchBranchBestEffort: vi.fn(),
	getBranchTrackingState: vi.fn(),
}));

const LOCAL = "a".repeat(40);
const TRACKING = "b".repeat(40);

function trackingState(overrides = {}) {
	return {
		localSha: LOCAL,
		trackingSha: TRACKING,
		remoteAhead: 0,
		localAhead: 0,
		...overrides,
	};
}

beforeEach(() => {
	vi.clearAllMocks();
});

describe("resolveReviewHead", () => {
	it("keeps the local head when no tracking ref exists", async () => {
		getBranchTrackingState.mockResolvedValue(
			trackingState({ trackingSha: null }),
		);
		await expect(
			resolveReviewHead("/repo", "kb/task-1", { localKnown: true }),
		).resolves.toBe("kb/task-1");
	});

	it("keeps the local head when both tips are equal", async () => {
		getBranchTrackingState.mockResolvedValue(
			trackingState({ trackingSha: LOCAL }),
		);
		await expect(
			resolveReviewHead("/repo", "kb/task-1", { localKnown: true }),
		).resolves.toBe("kb/task-1");
	});

	it("prefers the tracking ref when strictly ahead", async () => {
		getBranchTrackingState.mockResolvedValue(
			trackingState({ remoteAhead: 2, localAhead: 0 }),
		);
		await expect(
			resolveReviewHead("/repo", "kb/task-1", { localKnown: true }),
		).resolves.toBe("origin/kb/task-1");
	});

	it("prefers the tracking ref when diverged (survey q4)", async () => {
		getBranchTrackingState.mockResolvedValue(
			trackingState({ remoteAhead: 2, localAhead: 1 }),
		);
		await expect(
			resolveReviewHead("/repo", "kb/task-1", { localKnown: true }),
		).resolves.toBe("origin/kb/task-1");
	});

	it("keeps the local head when only the local side is ahead", async () => {
		getBranchTrackingState.mockResolvedValue(
			trackingState({ remoteAhead: 0, localAhead: 1 }),
		);
		await expect(
			resolveReviewHead("/repo", "kb/task-1", { localKnown: true }),
		).resolves.toBe("kb/task-1");
	});

	it("renders from the tracking ref when the local branch is missing", async () => {
		getBranchTrackingState.mockResolvedValue(
			trackingState({ localSha: null }),
		);
		await expect(
			resolveReviewHead("/repo", "kb/task-1", { localKnown: false }),
		).resolves.toBe("origin/kb/task-1");
	});

	it("returns null when neither copy exists", async () => {
		getBranchTrackingState.mockResolvedValue(
			trackingState({ localSha: null, trackingSha: null }),
		);
		await expect(
			resolveReviewHead("/repo", "kb/task-1", { localKnown: false }),
		).resolves.toBeNull();
	});

	it("fails closed to the local head when the probe throws", async () => {
		getBranchTrackingState.mockRejectedValueOnce(new Error("git exploded"));
		await expect(
			resolveReviewHead("/repo", "kb/task-1", { localKnown: true }),
		).resolves.toBe("kb/task-1");
	});

	it("fails closed to null when the probe throws and local is missing", async () => {
		getBranchTrackingState.mockRejectedValueOnce(new Error("git exploded"));
		await expect(
			resolveReviewHead("/repo", "kb/task-1", { localKnown: false }),
		).resolves.toBeNull();
	});

	it("treats null options as unknown-local instead of throwing", async () => {
		getBranchTrackingState.mockResolvedValue(trackingState());
		await expect(resolveReviewHead("/repo", "kb/task-1", null)).resolves.toBe(
			"origin/kb/task-1",
		);
		getBranchTrackingState.mockResolvedValue(
			trackingState({ localSha: null, trackingSha: null }),
		);
		await expect(resolveReviewHead("/repo", "kb/task-1", null)).resolves.toBeNull();
	});

	it("returns null for invalid branch names", async () => {
		await expect(
			resolveReviewHead("/repo", "--force", { localKnown: true }),
		).resolves.toBeNull();
		await expect(
			resolveReviewHead("/repo", null, { localKnown: false }),
		).resolves.toBeNull();
		expect(getBranchTrackingState).not.toHaveBeenCalled();
	});
});
