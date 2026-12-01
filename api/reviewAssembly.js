/***
 * MARK: reviewAssembly
 * @description Assembles the complete MR-style review payload for a task:
 *   branch metadata, merge-base diff, commit list, ahead/behind counts, and
 *   sidecar review comments. Implements the plan's D2 snapshot rule (a
 *   checkpoint commit is only made when the shared worktree is on the task
 *   branch) and never checks out or mutates refs to compute a diff.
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
	git,
	hasRemote,
	isBranchMergedInto,
	isBranchContentLanded,
} from "./git.js";
// Pure validation comes from the module that defines it, not the shared git
// helpers module (see api/work/taskBaseBranch.js): the shared module is
// mocked out in unit tests and those mocks do not carry pure helpers.
import { isValidBranchName } from "./git/validation.js";
import { config } from "./config.js";
import {
	isReviewDiffPreserved,
	isValidReviewBaseline,
} from "./work/taskBranches.js";
import {
	normalizeBaseBranchName,
	resolveTaskBaseBranch,
	tryAdoptRemoteBase,
	remoteBaseAhead,
} from "./work/taskBaseBranch.js";
import { docsTasksIgnorePath } from "./docsPath.js";
import { isTaskFilePath } from "./work/isTaskFilePath.js";

/***
 * MARK: buildEmptyReview
 * @description Builds the documented empty-state payload (plan §4.2) used when
 *   branch support is off, the repo is missing or unborn, or the task branch
 *   does not exist yet. Always HTTP 200 with `branchSupported`/`reason` so the
 *   UI can render an explanatory empty state instead of an error.
 * @example buildEmptyReview(task, { branchSupported: true, reason: 'No base branch available to diff against yet' }) => { branchSupported: true, reason: '…', files: [], … }
 * @param {Object} task
 * @param {Object} extra - { branchSupported, reason, baseBranch }
 * @returns {Object} Empty review payload.
 ***/
function buildEmptyReview(task, { branchSupported, reason, baseBranch = null }) {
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
 * MARK: resolveDefaultReviewBase
 * @description Repo-default leg of review-base resolution: the repo default
 *   branch unless it IS the task branch (the unborn-repo anomaly where
 *   defaultBranch() falls back to the current branch — the diff would be
 *   empty and self-referential). Returns null when no base is available.
 * @example await resolveDefaultReviewBase('/repo', 'kb/task-1') => 'main'
 * @param {string} projectCwd - Managed project working directory.
 * @param {string} taskBranch - The task's branch name.
 * @returns {Promise<string|null>} Base branch name, or null.
 ***/
async function resolveDefaultReviewBase(projectCwd, taskBranch) {
	try {
		const resolved = await defaultBranch(projectCwd);
		if (resolved && resolved !== taskBranch) {
			return resolved;
		}
	} catch {
		// No usable default — the caller renders the documented empty state.
	}
	return null;
}

/***
 * MARK: resolveReviewBaseInfo
 * @description Resolves the branch to diff the task branch against, with
 *   fallback diagnostics: the task's pipeline base when one is pinned (so
 *   Files Changed shows task-vs-feature, not task-vs-main), else the repo
 *   default branch. When the preferred base has no LOCAL ref, a best-effort
 *   `git fetch origin` runs and `origin/<base>` is adopted as a local branch
 *   (mirroring ensureBaseBranchExists) instead of silently falling back;
 *   when the base exists nowhere, the repo default is still returned but
 *   WITH `baseFallback: true` + `intendedBase` so the UI warns instead of
 *   showing the wrong destination. When the local base exists but the remote
 *   tip is ahead, the diff runs against `origin/<base>` (read-only — the
 *   local ref is never moved by a review). Never treats the task branch
 *   itself as the base, and never throws for git states (returns base:null
 *   when nothing resolves).
 * @example await resolveReviewBaseInfo('/repo', 'kb/task-1', { baseBranch: 'feature/x' }) => { base: 'feature/x', intendedBase: 'feature/x', baseFallback: false, source: 'preferred', note: null }
 * @param {string} projectCwd - Managed project working directory.
 * @param {string} taskBranch - The task's branch name.
 * @param {Object} [opts]
 * @param {string} [opts.baseBranch] - Preferred pipeline base (pinned task
 *   value first); falls back to the repo default when absent or missing.
 * @returns {Promise<{base: string|null, intendedBase: string|null, baseFallback: boolean, source: 'preferred'|'remote'|'default', note: string|null}>}
 ***/
export async function resolveReviewBaseInfo(projectCwd, taskBranch, opts = {}) {
	const none = { baseFallback: false, source: "default", note: null };
	// A null options bag means "no preference" — same as omitting it, never a
	// crash. (Default parameters only cover `undefined`.)
	const preferred = normalizeBaseBranchName(opts?.baseBranch);
	if (preferred && isValidBranchName(preferred) && preferred !== taskBranch) {
		let localExists = false;
		try {
			localExists = (await branchExists(projectCwd, preferred)) === true;
		} catch {
			localExists = false;
		}
		if (localExists) {
			// The local base exists — but the remote tip may be ahead (a
			// teammate pushed to the feature base). Best-effort fetch, then
			// diff against the remote tip read-only when it is ahead.
			try {
				let has = false;
				try {
					has = (await hasRemote(projectCwd, "origin")) === true;
				} catch {
					has = false;
				}
				if (has) {
					try {
						await git(projectCwd, ["fetch", "origin"]);
					} catch {
						// Best-effort: a failed fetch just means the ahead
						// check below runs against the last-known tip.
					}
					let ahead = 0;
					try {
						ahead = await remoteBaseAhead(projectCwd, preferred);
					} catch {
						ahead = 0;
					}
					if (ahead > 0) {
						return {
							base: `origin/${preferred}`,
							intendedBase: preferred,
							baseFallback: false,
							source: "remote",
							note: `Base branch '${preferred}' is ${ahead} commit(s) behind 'origin/${preferred}'; showing the diff against the remote tip.`,
						};
					}
				}
			} catch {
				// Any failure above degrades to the local base below — a
				// review must never hard-fail on remote freshness.
			}
			return {
				base: preferred,
				intendedBase: preferred,
				baseFallback: false,
				source: "preferred",
				note: null,
			};
		}
		// No local ref — adopt origin/<base> after a best-effort fetch
		// instead of silently falling back to the repo default.
		try {
			const { adopted, remoteRef } = await tryAdoptRemoteBase(projectCwd, preferred);
			if (adopted) {
				return {
					base: preferred,
					intendedBase: preferred,
					baseFallback: false,
					source: "remote",
					note: null,
				};
			}
			if (remoteRef) {
				// The remote base exists but the local branch could not be
				// created (create race lost or failed) — the remote ref
				// itself is still a correct, current diff base.
				return {
					base: remoteRef,
					intendedBase: preferred,
					baseFallback: false,
					source: "remote",
					note: `Base branch '${preferred}' is not available locally; showing the diff against '${remoteRef}'.`,
				};
			}
		} catch {
			// Fall through to the repo default with the fallback markers below.
		}
		const fallbackBase = await resolveDefaultReviewBase(projectCwd, taskBranch);
		return {
			base: fallbackBase,
			intendedBase: preferred,
			baseFallback: true,
			source: "default",
			note: fallbackBase
				? `Intended base branch '${preferred}' was not found locally or on origin; showing the diff against '${fallbackBase}' instead.`
				: `Intended base branch '${preferred}' was not found locally or on origin, and no fallback base is available.`,
		};
	}
	const base = await resolveDefaultReviewBase(projectCwd, taskBranch);
	return { ...none, base, intendedBase: null };
}

/***
 * MARK: resolveReviewBase
 * @description Resolves the branch to diff the task branch against: the
 *   task's pipeline base when one is pinned (so Files Changed shows
 *   task-vs-feature, not task-vs-main), else the repo default branch.
 *   Guards the unborn-repo anomaly where defaultBranch() falls back to the
 *   current branch — never treats the task branch itself as the base (the
 *   diff would be empty and self-referential). Returns null when no base
 *   branch is available. Thin wrapper over `resolveReviewBaseInfo`
 *   returning `.base`, so the string contract existing callers and tests
 *   depend on is preserved; callers that need fallback diagnostics use the
 *   Info variant directly.
 * @example await resolveReviewBase('/repo', 'kb/task-1') => 'main'
 * @param {string} projectCwd - Managed project working directory.
 * @param {string} taskBranch - The task's branch name.
 * @param {Object} [opts]
 * @param {string} [opts.baseBranch] - Preferred pipeline base (pinned task
 *   value first); falls back to the repo default when absent or missing.
 * @returns {Promise<string|null>} Base branch name, or null.
 ***/
export async function resolveReviewBase(projectCwd, taskBranch, opts = {}) {
	const info = await resolveReviewBaseInfo(projectCwd, taskBranch, opts);
	return info.base;
}

/***
 * MARK: buildBaseFallbackPayloadFields
 * @description Builds the base-resolution diagnostic fields for every
 *   non-empty review payload: always `baseFallback` (boolean) +
 *   `intendedBase` (name or null), plus a human-readable `baseFallbackNote`
 *   when the pipeline's intended base was missing and the repo default is
 *   shown instead, or `baseNote` for read-only remote-tip information
 *   (remote-ahead / remote-ref diffing). Empty-state payloads omit these
 *   fields entirely (see `buildEmptyReview`).
 * @example buildBaseFallbackPayloadFields({ baseFallback: true, intendedBase: 'feature/x', note: '…' }) => { baseFallback: true, intendedBase: 'feature/x', baseFallbackNote: '…' }
 * @param {Object|null} [baseInfo] - The `resolveReviewBaseInfo` result.
 * @returns {Object} Fields to spread into the payload.
 ***/
function buildBaseFallbackPayloadFields(baseInfo) {
	const fields = {
		baseFallback: baseInfo?.baseFallback === true,
		intendedBase: baseInfo?.intendedBase || null,
	};
	if (baseInfo?.baseFallback === true && baseInfo?.note) {
		fields.baseFallbackNote = baseInfo.note;
	} else if (baseInfo?.note) {
		fields.baseNote = baseInfo.note;
	}
	return fields;
}

/***
 * MARK: readContainedInBase
 * @description Tells whether the task branch already lives inside the base
 *   branch, so the review can say so instead of rendering a blank view.
 *   Checks ancestry first (a regular merge) and then content (a squash
 *   landing leaves no shared ancestry, but merging would change nothing).
 *   Both checks fail closed to false — without proof the branch reads as
 *   unmerged, never as an error, and this helper never throws.
 * @example await readContainedInBase({ projectCwd: '/repo', baseBranch: 'main', taskBranch: 'kb/task-1' }) => false
 * @param {Object} args
 * @param {string} args.projectCwd - Managed project working directory.
 * @param {string} args.baseBranch - Resolved diff base (a local or origin/ ref).
 * @param {string} args.taskBranch - The task's branch name.
 * @returns {Promise<boolean>} True when the branch is contained in the base.
 ***/
async function readContainedInBase({ projectCwd, baseBranch, taskBranch }) {
	try {
		if ((await isBranchMergedInto(projectCwd, baseBranch, taskBranch)) === true) {
			return true;
		}
	} catch {
		// Ancestry unreadable — fall through to the content check below.
	}
	try {
		return (await isBranchContentLanded(projectCwd, baseBranch, taskBranch)) === true;
	} catch {
		return false;
	}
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
	baseInfo,
	baseline,
	live,
	uncommittedChanges,
	snapshotCommitted,
	project,
}) {
	const baseFields = buildBaseFallbackPayloadFields(baseInfo);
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
				...baseFields,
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
		return buildEmptyReview(task, {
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
		...baseFields,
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
 *   When the task branch is already contained in the base (regular merge by
 *   ancestry, squash landing by content), the payload carries
 *   the explicit reason "task branch is already contained in base branch
 *   '<base>'" instead of a blank generic view. Every non-empty payload also
 *   reports base resolution (`baseFallback`/`intendedBase`, plus
 *   `baseFallbackNote` when the intended pipeline base was missing and the
 *   repo default is shown instead). Read-only w.r.t. refs — the only
 *   mutations are the idempotent snapshot commit when the worktree sits on
 *   the task branch and is dirty, and adopting a remote-only pipeline base
 *   as a local branch (mirroring ensureBaseBranchExists).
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
		return buildEmptyReview(task, {
			branchSupported: false,
			reason: repoExists
				? "Branch support is disabled for this project"
				: "This project is not a git repository",
		});
	}
	if (!(await hasCommits(projectCwd))) {
		// Unborn repo: nothing to review yet.
		return buildEmptyReview(task, {
			branchSupported: true,
			reason: "Repository has no commits yet",
		});
	}

	const taskBranch = task.branch;
	// The task's pipeline base (pinned snapshot first) is the diff base;
	// the resolver falls back to the repo default when unconfigured.
	const pinnedBase = (
		await resolveTaskBaseBranch({ task, projectStore, projectId, cwd: projectCwd })
	)?.branch;
	const reviewBaseOpts = pinnedBase ? { baseBranch: pinnedBase } : {};
	const baseline = isValidReviewBaseline(task.reviewBaseline)
		? task.reviewBaseline
		: null;
	const branchKnown =
		taskBranch && (await branchExists(projectCwd, taskBranch));
	if (!branchKnown) {
		// The frozen baseline still renders when the task branch itself is
		// gone (e.g. deleted post-merge) — that is the point of preserving
		// it. Without preservation, today's empty state applies unchanged.
		if (isReviewDiffPreserved(project) && baseline) {
			const baseInfo = await resolveReviewBaseInfo(projectCwd, taskBranch, reviewBaseOpts);
			const baseBranch = baseInfo.base;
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
				baseInfo,
				baseline,
				live: null,
				uncommittedChanges,
				snapshotCommitted: false,
				project,
			});
		}
		return buildEmptyReview(task, {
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

	// Resolve the base branch (never the task branch itself). The Info
	// variant also reports whether the pipeline's intended base had to fall
	// back to the repo default — threaded into every payload below.
	const baseInfo = await resolveReviewBaseInfo(projectCwd, taskBranch, reviewBaseOpts);
	const baseBranch = baseInfo.base;
	const baseFields = buildBaseFallbackPayloadFields(baseInfo);
	if (!baseBranch) {
		return buildEmptyReview(task, {
			branchSupported: true,
			reason: "No base branch available to diff against yet",
		});
	}

	const baseSha = await resolveSha(projectCwd, baseBranch).catch(() => null);
	const headSha = await resolveSha(projectCwd, taskBranch).catch(() => null);
	if (!baseSha || !headSha) {
		return buildEmptyReview(task, {
			branchSupported: true,
			reason: "Could not resolve the review refs",
		});
	}

	const live = {
		...(await loadDiffSection(projectCwd, baseBranch, taskBranch)),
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
			baseInfo,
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

	// 2a: the task branch is already fully contained in the base (merged, or
	// the base absorbed it) — the three-dot diff is definitionally empty. Say
	// so explicitly, naming the true destination, instead of rendering a blank
	// view with generic empty text. The preserved path above keeps its frozen
	// diff and is unaffected.
	if (await readContainedInBase({ projectCwd, baseBranch, taskBranch })) {
		return {
			task,
			branch: taskBranch,
			baseBranch,
			...baseFields,
			baseSha,
			headSha,
			behindBy: live.behindBy,
			aheadBy: 0,
			uncommittedChanges,
			branchSupported: true,
			reason: `task branch is already contained in base branch '${baseBranch}'`,
			commits: [],
			files: [],
			filteredTaskFilesCount: 0,
			comments: [], // Filled by the route from the sidecar store
		};
	}

	const prefix = docsTasksIgnorePath(project);
	const filtered = filterTaskFiles(live.files, prefix);
	const filteredCount = (live.files?.length || 0) - filtered.length;
	return {
		task,
		branch: taskBranch,
		baseBranch,
		...baseFields,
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
