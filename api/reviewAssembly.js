/***
 * MARK: reviewAssembly
 * @description Assembles the complete MR-style review payload for a task:
 *   branch metadata, merge-base diff, commit list, ahead/behind counts, and
 *   sidecar review comments. Implements the plan's D2 snapshot rule (a
 *   checkpoint commit is only made when the shared worktree is on the task
 *   branch) and never checks out or mutates refs to compute a diff — except
 *   one deliberate, minimal exception: a best-effort fetch that refreshes
 *   only `refs/remotes/*` so Runner-pushed commits (Track A) are visible.
 *   Local `refs/heads/*`, merges, and the working tree are never touched.
 * @example buildTaskReview({ projectStore, taskStore }, cwd, 'proj-1', 'task-1')
 ***/

import {
	diffFiles,
	diffFilePatch,
	diffCommitList,
	revCount,
	resolveSha,
} from "./reviewDiff.js";
import {
	isGitRepository,
	hasCommits,
	branchExists,
	currentBranch,
	isWorkingTreeClean,
	commitAllIfNeeded,
	defaultBranch,
	drainGitLockRecoveries,
	formatGitLockRecoveryNotice,
} from "./git.js";
// Pure validation comes from the defining module, not the shared git front
// door (see api/work/taskBaseBranch.js): the front door is mocked out in
// unit tests and those mocks do not carry pure helpers.
import { isValidBranchName } from "./git/validation.js";
// Same for the Track A remote helpers: imported from the defining module so
// the unit-test front-door mock needs no new entries. Both are best-effort
// and fail closed to the local-only review (no-remote / missing-ref /
// failure), which is exactly the legacy behaviour the unit suite locks in.
import { fetchBranchBestEffort, getBranchTrackingState } from "./git/remote.js";
import { config } from "./config.js";
import {
	isReviewDiffPreserved,
	isValidReviewBaseline,
} from "./work/taskBranches.js";
import {
	normalizeBaseBranchName,
	resolveTaskBaseBranch,
} from "./work/taskBaseBranch.js";
import { docsTasksIgnorePath } from "./docsPath.js";
import { isTaskFilePath } from "./work/isTaskFilePath.js";

/***
 * MARK: emptyReview
 * @description Builds the documented empty-state payload (plan §4.2) used when
 *   branch support is off, the repo is missing or unborn, or the task branch
 *   does not exist yet. Always HTTP 200 with `branchSupported`/`reason` so the
 *   UI can render an explanatory empty state instead of an error.
 * @param {Object} task
 * @param {Object} extra - { branchSupported, reason, baseBranch }
 * @returns {Object} Empty review payload.
 ***/
function emptyReview(task, { branchSupported, reason, baseBranch = null }) {
	return {
		task,
		branch: task?.branch || null,
		baseBranch,
		baseSha: null,
		headSha: null,
		behindBy: 0,
		aheadBy: 0,
		uncommittedChanges: false,
		branchSupported: Boolean(branchSupported),
		reason: reason || null,
		commits: [],
		files: [],
		comments: [],
	};
}

/***
 * MARK: resolveReviewBase
 * @description Resolves the branch to diff the task branch against: the
 *   task's pipeline base when one is pinned (so Files Changed shows
 *   task-vs-feature, not task-vs-main), else the repo default branch.
 *   Guards the unborn-repo anomaly where defaultBranch() falls back to the
 *   current branch — never treats the task branch itself as the base (the
 *   diff would be empty and self-referential). Returns null when no base
 *   branch is available.
 * @example await resolveReviewBase('/repo', 'kb/task-1') => 'main'
 * @param {string} projectCwd - Managed project working directory.
 * @param {string} taskBranch - The task's branch name.
 * @param {Object} [opts]
 * @param {string} [opts.baseBranch] - Preferred pipeline base (pinned task
 *   value first); falls back to the repo default when absent or missing.
 * @returns {Promise<string|null>} Base branch name, or null.
 ***/
export async function resolveReviewBase(projectCwd, taskBranch, opts = {}) {
	const preferred = normalizeBaseBranchName(opts?.baseBranch);
	if (preferred && isValidBranchName(preferred) && preferred !== taskBranch) {
		try {
			if (await branchExists(projectCwd, preferred)) {
				return preferred;
			}
		} catch {
			// Fall through to the repo default below.
		}
	}
	let baseBranch = null;
	try {
		const resolved = await defaultBranch(projectCwd);
		if (resolved && resolved !== taskBranch) {
			baseBranch = resolved;
		}
	} catch {
		baseBranch = null;
	}
	return baseBranch;
}

/***
 * MARK: resolveReviewHead
 * @description Chooses the diff head for the review: the task branch itself,
 *   or its `origin/<branch>` tracking ref when the remote carries commits
 *   the local ref lacks. Win rule (survey q4): the tracking ref wins when it
 *   resolves AND is strictly ahead of local (`remoteAhead > 0`, which also
 *   covers divergence — local-only commits stay reachable on the local ref,
 *   they are just not shown). Equal/behind/missing tracking keeps the local
 *   head; a missing local ref with a live tracking ref renders from the
 *   tracking ref instead of the missing-branch empty state. Never throws
 *   (null options and any probe failure fail closed to the local head, or to
 *   null when the local branch is unknown) and never moves refs.
 *   Deliberately NOT `syncBranchWithUpstream`: that helper merges when the
 *   branch is checked out, which would mutate the shared tree from a GET.
 * @example await resolveReviewHead('/repo', 'kb/task-1', { localKnown: true }) => 'origin/kb/task-1'
 * @param {string} projectCwd - Managed project working directory.
 * @param {string} taskBranch - The task's branch name.
 * @param {Object} [opts]
 * @param {boolean} [opts.localKnown] - Whether refs/heads/<branch> exists.
 * @returns {Promise<string|null>} Head ref for the diff, or null when
 *   neither the local branch nor its tracking ref exists.
 ***/
export async function resolveReviewHead(projectCwd, taskBranch, opts = {}) {
	const localKnown = opts?.localKnown === true;
	if (!taskBranch || !isValidBranchName(taskBranch)) {
		return null;
	}
	let tracking = null;
	try {
		tracking = await getBranchTrackingState(projectCwd, taskBranch);
	} catch {
		tracking = null;
	}
	const trackingSha = tracking?.trackingSha || null;
	const remoteAhead =
		typeof tracking?.remoteAhead === "number" ? tracking.remoteAhead : 0;
	if (!localKnown) {
		return trackingSha ? `origin/${taskBranch}` : null;
	}
	if (trackingSha && remoteAhead > 0) {
		return `origin/${taskBranch}`;
	}
	return taskBranch;
}

/***
 * MARK: loadDiffSection
 * @description Computes one self-contained diff section between two refs:
 *   merge-base file list with per-file patches (size-capped), commit list
 *   (newest-first, D8), and ahead/behind counts. Works with branch names and
 *   with frozen SHAs alike; a single unreadable patch never sinks the
 *   section. Read-only w.r.t. git refs.
 * @example await loadDiffSection('/repo', 'main', 'kb/t1') => { files, commits, behindBy, aheadBy }
 * @param {string} projectCwd - Managed project working directory.
 * @param {string} base - Base ref or SHA.
 * @param {string} head - Head ref or SHA.
 * @returns {Promise<{files: Array, commits: Array, behindBy: number, aheadBy: number}>}
 ***/
async function loadDiffSection(projectCwd, base, head) {
	// Compute the diff, commit list (newest-first, D8), and divergence counts.
	const [filesRaw, commits, counts] = await Promise.all([
		diffFiles(projectCwd, base, head),
		diffCommitList(projectCwd, base, head),
		revCount(projectCwd, base, head),
	]);

	const files = await Promise.all(
		filesRaw.map(async (file) => {
			if (file.binary) {
				return { ...file, diff: null, tooLarge: false };
			}
			try {
				const diff = await diffFilePatch(projectCwd, base, head, file.path);
				const tooLarge = diff.length > config.reviewDiffMaxBytes;
				return { ...file, diff: tooLarge ? null : diff, tooLarge };
			} catch {
				// A single unreadable patch must not sink the whole review.
				return { ...file, diff: null, tooLarge: false };
			}
		}),
	);

	return { files, commits, behindBy: counts.behind, aheadBy: counts.ahead };
}

/***
 * MARK: filterTaskFiles
 * @description Removes task-bookkeeping rows (paths inside the project's
 *   docs/tasks/ prefix) from a diff file list. Counts and commits are left
 *   untouched: a commit that only touched task files still counts, so the
 *   filter is purely a view concern. Never mutates the input array.
 * @example filterTaskFiles([{ path: 'docs/tasks/t1/task.md' }, { path: 'src/a.js' }], 'docs/tasks/') => [{ path: 'src/a.js' }]
 * @param {Array<Object>} [files] - Per-file diff rows.
 * @param {string} prefix - Project task-dir prefix (e.g. 'docs/tasks/').
 * @returns {Array<Object>} Filtered rows.
 ***/
function filterTaskFiles(files, prefix) {
	if (!Array.isArray(files) || !prefix) return files || [];
	return files.filter(
		(f) => !isTaskFilePath(f.path, prefix) && !isTaskFilePath(f.oldPath, prefix),
	);
}

/***
 * MARK: buildPreservedReview
 * @description Assembles the preserved-diff review payload: the frozen
 *   `baseSha...headSha` baseline diff as the primary payload, plus a
 *   separate live `newSinceMerge` section when post-merge fix-up work exists
 *   (never a silently merged union). When the baseline SHAs no longer
 *   resolve (shallow clone/GC), falls back to the live diff with a
 *   `preserveNote` instead of hard-failing. `live` is null when the task
 *   branch itself is gone — the frozen baseline still renders, which is the
 *   point of preserving it.
 ***/
async function buildPreservedReview({
	deps,
	projectId,
	taskId,
	projectCwd,
	task,
	taskBranch,
	baseBranch,
	baseline,
	live,
	uncommittedChanges,
	snapshotCommitted,
	project,
}) {
	let frozen = null;
	try {
		frozen = await loadDiffSection(projectCwd, baseline.baseSha, baseline.headSha);
	} catch {
		frozen = null;
	}

	if (snapshotCommitted) {
		deps.eventBridge?.broadcastGlobal?.("REVIEW_UPDATED", {
			projectId,
			taskId,
			type: "snapshot",
		});
	}

	const prefix = docsTasksIgnorePath(project);
	if (!frozen) {
		// Baseline SHAs unresolvable — fall back to the live diff with a
		// reason note so the review never hard-fails.
		if (live) {
			const filteredLiveFiles = filterTaskFiles(live.files, prefix);
			const filteredCount = (live.files?.length || 0) - filteredLiveFiles.length;
			return {
				task,
				branch: taskBranch,
				baseBranch,
				baseSha: live.baseSha,
				headSha: live.headSha,
				behindBy: live.behindBy,
				aheadBy: live.aheadBy,
				uncommittedChanges,
				branchSupported: true,
				reason: null,
				commits: live.commits,
				files: filteredLiveFiles,
				filteredTaskFilesCount: filteredCount,
				comments: [], // Filled by the route from the sidecar store
				preserved: false,
				preserveNote:
					"The preserved merge diff is unavailable (history pruned); showing the live diff instead.",
			};
		}
		return emptyReview(task, {
			branchSupported: true,
			reason: "The agent has not created any changes on the task branch yet",
			baseBranch,
		});
	}

	const filteredFrozenFiles = filterTaskFiles(frozen.files, prefix);
	const frozenFilteredCount = (frozen.files?.length || 0) - filteredFrozenFiles.length;
	const filteredLive = live
		? {
				...live,
				files: filterTaskFiles(live.files, prefix),
			}
		: null;
	const liveFilteredCount = live
		? (live.files?.length || 0) - (filteredLive.files?.length || 0)
		: 0;
	const hasNew =
		filteredLive && (filteredLive.files.length > 0 || filteredLive.commits.length > 0);
	return {
		task,
		branch: taskBranch,
		baseBranch,
		baseSha: baseline.baseSha,
		headSha: baseline.headSha,
		behindBy: frozen.behindBy,
		aheadBy: frozen.aheadBy,
		uncommittedChanges,
		branchSupported: true,
		reason: null,
		commits: frozen.commits,
		files: filteredFrozenFiles,
		filteredTaskFilesCount: frozenFilteredCount + liveFilteredCount,
		comments: [], // Filled by the route from the sidecar store
		preserved: true,
		reviewBaseline: { ...baseline },
		newSinceMerge: hasNew
			? {
					files: filteredLive.files,
					commits: filteredLive.commits,
					behindBy: filteredLive.behindBy,
					aheadBy: filteredLive.aheadBy,
				}
			: null,
	};
}

/***
 * MARK: buildTaskReview
 * @description Gathers the git state for the task branch vs the task's
 *   pipeline base branch: checkpoint snapshot (D2), merge-base diff files with per-file
 *   patches (size-capped), commit list (newest-first, D8), ahead/behind counts.
 *   Read-only w.r.t. refs — the only mutations are the idempotent snapshot
 *   commit when the worktree sits on the task branch and is dirty, plus a
 *   best-effort fetch that refreshes only `refs/remotes/*` (Track A).
 * @example buildTaskReview(deps, project.cwd, 'proj-1', 'task-1') => { ...review }
 * @param {Object} deps - { projectStore, taskStore, eventBridge? }
 * @param {string} projectCwd - Managed project working directory.
 * @param {string} projectId
 * @param {string} taskId
 * @returns {Promise<Object>} Review payload per plan §4.2.
 ***/
export async function buildTaskReview(deps, projectCwd, projectId, taskId) {
	const { projectStore, taskStore } = deps;
	const project = projectStore.getProject(projectId);
	const task = taskStore.getTask(projectId, taskId);

	if (!project || !task) {
		const err = new Error("Project or task not found");
		err.statusCode = 404;
		throw err;
	}

	const repoExists = await isGitRepository(projectCwd);
	if (!project.useBranches || !repoExists) {
		// D7: branch support off or no repo — documented empty state, not an error.
		return emptyReview(task, {
			branchSupported: false,
			reason: repoExists
				? "Branch support is disabled for this project"
				: "This project is not a git repository",
		});
	}
	if (!(await hasCommits(projectCwd))) {
		// Unborn repo: nothing to review yet.
		return emptyReview(task, {
			branchSupported: true,
			reason: "Repository has no commits yet",
		});
	}

	const taskBranch = task.branch;
	// Track A: refresh the task branch's tracking ref BEFORE resolving the
	// head, so Runner-pushed commits are visible to this review. Best-effort
	// by design (survey q3): any failure silently keeps the local-only
	// review. Updates refs/remotes/* only — never moves local refs, never
	// merges, never touches the tree.
	if (taskBranch) {
		try {
			await fetchBranchBestEffort(projectCwd, taskBranch);
		} catch {
			// Unreachable in practice (the helper never throws); belt and
			// suspenders so a review GET can never 500 on a fetch.
		}
	}
	// The task's pipeline base (pinned snapshot first) is the diff base;
	// the resolver falls back to the repo default when unconfigured.
	const pinnedBase = (
		await resolveTaskBaseBranch({ task, projectStore, projectId, cwd: projectCwd })
	)?.branch;
	const reviewBaseOpts = pinnedBase ? { baseBranch: pinnedBase } : {};
	const baseline = isValidReviewBaseline(task.reviewBaseline)
		? task.reviewBaseline
		: null;
	const localKnown =
		taskBranch && (await branchExists(projectCwd, taskBranch));
	// Remote-aware head: origin/<branch> when it carries commits the local
	// ref lacks (ahead or diverged), else the local branch. Null only when
	// neither copy exists — the missing-branch empty state below.
	const headRef = taskBranch
		? await resolveReviewHead(projectCwd, taskBranch, {
				localKnown: Boolean(localKnown),
			})
		: null;
	if (!headRef) {
		// The frozen baseline still renders when the task branch itself is
		// gone (e.g. deleted post-merge) — that is the point of preserving
		// it. Without preservation, today's empty state applies unchanged.
		if (isReviewDiffPreserved(project) && baseline) {
			const baseBranch = await resolveReviewBase(projectCwd, taskBranch, reviewBaseOpts);
			let uncommittedChanges = false;
			try {
				uncommittedChanges = !(await isWorkingTreeClean(projectCwd, {
					ignorePaths: [],
				}));
			} catch {
				uncommittedChanges = false;
			}
			return buildPreservedReview({
				deps,
				projectId,
				taskId,
				projectCwd,
				task,
				taskBranch,
				baseBranch,
				baseline,
				live: null,
				uncommittedChanges,
				snapshotCommitted: false,
				project,
			});
		}
		return emptyReview(task, {
			branchSupported: true,
			reason: "The agent has not created any changes on the task branch yet",
		});
	}

	// D2 snapshot rule: only when the shared worktree is ON the task branch.
	// The engine auto-commits at stage boundaries, but the agent (or a prior
	// crash) can leave uncommitted work; a checkpoint commit gives the review
	// everything that would merge plus a stable headSha for comment anchoring.
	let uncommittedChanges = false;
	let snapshotCommitted = false;
	const current = await currentBranch(projectCwd);
	if (current === taskBranch) {
		if (!(await isWorkingTreeClean(projectCwd, { ignorePaths: [] }))) {
			const snapshotMessage = `KainBain (task ${taskId}): checkpoint commit before human review`;
			// Affinity guard: `current` was read just above, but a concurrent
			// task could still have moved the shared checkout since. Refuse to
			// snapshot onto a sibling branch; skip the checkpoint instead.
			let committed = false;
			try {
				const snapshotResult = await commitAllIfNeeded(
					projectCwd,
					snapshotMessage,
					{ expectedBranch: taskBranch },
				);
				committed = snapshotResult.committed === true;
			} catch (snapshotError) {
				taskStore._recordHistory(
					task,
					`Warning: review snapshot commit skipped (${
						snapshotError?.message || snapshotError
					})`,
				);
			}
			if (committed) {
				snapshotCommitted = true;
				// Record the snapshot in task history like other transitions (D2).
				taskStore._recordHistory(task, snapshotMessage);
				taskStore.updateTask(
					projectId,
					taskId,
					{ history: task.history },
					projectCwd,
				);
			}
			// Audit any stale lock the gated snapshot op auto-cleared.
			try {
				const snapshotRecoveries = (await drainGitLockRecoveries(projectCwd)) || [];
				for (const entry of snapshotRecoveries) {
					taskStore._recordHistory(task, formatGitLockRecoveryNotice(entry));
				}
				if (snapshotRecoveries.length > 0) {
					taskStore.updateTask(
						projectId,
						taskId,
						{ history: task.history },
						projectCwd,
					);
				}
			} catch {
				// Audit is best-effort; the snapshot above already succeeded.
			}
		}
	} else {
		// Another task owns the worktree right now; surface the dirtiness so the
		// reviewer knows the shared tree is mid-something, but never check out.
		uncommittedChanges = !(await isWorkingTreeClean(projectCwd, {
			ignorePaths: [],
		}));
	}

	// Resolve the base branch (never the task branch itself).
	const baseBranch = await resolveReviewBase(projectCwd, taskBranch, reviewBaseOpts);
	if (!baseBranch) {
		return emptyReview(task, {
			branchSupported: true,
			reason: "No base branch available to diff against yet",
		});
	}

	const baseSha = await resolveSha(projectCwd, baseBranch).catch(() => null);
	// headSha follows the DISPLAYED head (local or tracking), so comment
	// anchors key off the commits the reviewer actually sees.
	const headSha = await resolveSha(projectCwd, headRef).catch(() => null);
	if (!baseSha || !headSha) {
		return emptyReview(task, {
			branchSupported: true,
			reason: "Could not resolve the review refs",
		});
	}

	const live = {
		...(await loadDiffSection(projectCwd, baseBranch, headRef)),
		baseSha,
		headSha,
	};

	// Preserved-diff rule: the frozen baseline is the primary payload and
	// post-merge fix-ups render as a separate `newSinceMerge` section.
	// Without preservation (or without a baseline) the payload below is
	// byte-identical to the pre-feature shape.
	if (isReviewDiffPreserved(project) && baseline) {
		return buildPreservedReview({
			deps,
			projectId,
			taskId,
			projectCwd,
			task,
			taskBranch,
			baseBranch,
			baseline,
			live,
			uncommittedChanges,
			snapshotCommitted,
			project,
		});
	}

	if (snapshotCommitted) {
		deps.eventBridge?.broadcastGlobal?.("REVIEW_UPDATED", {
			projectId,
			taskId,
			type: "snapshot",
		});
	}

	const prefix = docsTasksIgnorePath(project);
	const filtered = filterTaskFiles(live.files, prefix);
	const filteredCount = (live.files?.length || 0) - filtered.length;
	return {
		task,
		branch: taskBranch,
		baseBranch,
		baseSha,
		headSha,
		behindBy: live.behindBy,
		aheadBy: live.aheadBy,
		uncommittedChanges,
		branchSupported: true,
		reason: null,
		commits: live.commits,
		files: filtered,
		filteredTaskFilesCount: filteredCount,
		comments: [], // Filled by the route from the sidecar store
	};
}
