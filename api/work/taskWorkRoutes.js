/***
 * MARK: taskWorkRoutes
 * @description Task CRUD and board projection routes: create, list, preview,
 *   get, edit, and delete discrete work items.
 ***/

import { _sanitizeTaskTitle, resolveTaskTitleAndGoal } from "./taskIdentity.js";
import { resolveTaskWorkingLocation } from "./taskWorkingLocation.js";
import { toTaskDurationSummary } from "../taskDurationSummary.js";
import { resolveStage } from "../flow/index.js";
import { resolveStagesForTask } from "../flow/taskScheduler.js";
import { normalizeSurveyFileName, readSurvey, resolveQuestionMeOutputFile, resolveSurveyPath, saveSurveyAnswers, withSurveyFileWriteLock } from "./taskSurvey.js";
import { stageHasQuestionMe, unansweredRequired } from "../../shared/survey.js";
import { ensureSurveyImages, persistChosenSurveyImages, resolveImageGenProvider } from "../imageGen/surveyImages.js";
import { validateFeedbackForTask } from "./validateFeedbackAssets.js";
import { ingestOutOfTaskRefs } from "./taskAssets.js";
import { commitTaskAssets } from "./commitTaskAssets.js";
import { config } from "../config.js";

/***
 * MARK: surveyOutputFileForRequest
 * @description Picks the active survey file for one survey read/submit.
 *   Precedence: an explicit `file`/`outputFile` (or alias) query/body value
 *   wins; otherwise the next `question-me` stage at or after the parked
 *   task's current stage; otherwise the persisted `task.surveyFile` (restart
 *   path); otherwise the first `question-me` stage; otherwise the default.
 *   Every value passes through `normalizeSurveyFileName`, so unsafe input
 *   fails safe to `SURVEY.md` instead of escaping the task folder.
 ***/
export function surveyOutputFileForRequest(task, project, request) {
	const query = request?.query || {};
	const body = request?.body || {};
	// One ordered pass over both request sources (query first, then body) so
	// a newly accepted alias key can never drift between the two lists.
	// Order matches the long-standing precedence: legacy `file` first, then
	// the canonical `outputFile` and its aliases.
	const requestFileKeys = ["file", "outputFile", "surveyFile", "surveyFileName", "fileName", "targetFile"];
	let explicitRaw;
	/* eslint-disable security/detect-object-injection -- keys come from the fixed list above */
	for (const source of [query, body]) {
		if (!source || typeof source !== "object") continue;
		for (const key of requestFileKeys) {
			const value = source[key];
			if (value !== undefined && value !== null) {
				explicitRaw = value;
				break;
			}
		}
		if (explicitRaw !== undefined) break;
	}
	/* eslint-enable security/detect-object-injection */
	if (explicitRaw !== undefined && explicitRaw !== null &&
		!(typeof explicitRaw === "string" && explicitRaw.trim() === "")) {
		return normalizeSurveyFileName(explicitRaw);
	}
	const stages = (typeof resolveStagesForTask === "function")
		? (resolveStagesForTask(project, task) || [])
		: [];
	let target = null;
	if (Array.isArray(stages)) {
		// Prefer the next question-me stage at or after the parked task's
		// current stage (so a later survey stage keeps its own configured
		// outputFile) instead of always the first one in the workflow.
		const currentIndex = stages.findIndex(
			(st) => String(st?.id) === String(task?.currentStageId),
		);
		if (currentIndex >= 0) {
			target =
				stages.slice(currentIndex).find(stageHasQuestionMe) || null;
		}
		if (!target && task?.surveyFile) {
			// Persisted selection (e.g. after a restart) wins over
			// rediscovery only when no later question-me stage is configured.
			return normalizeSurveyFileName(task.surveyFile);
		}
		if (!target) {
			target = stages.find(stageHasQuestionMe) || null;
			/* eslint-disable-next-line security/detect-object-injection -- index comes from findIndex on the same array */
			if (!target && currentIndex >= 0) target = stages[currentIndex] || null;
		}
	}
	return resolveQuestionMeOutputFile(target);
}

export async function registerTaskWorkRoutes(app, deps) {
	const {
		resolveAndGuardProject,
		getOrCreateSession,
		projectStore,
		taskStore,
		promptEngine,
		isAgentRunning,
		agentRunner,
		claimStore,
	} = deps;

	// Guarded writes (RBAC): task mutations need the member role while
	// access control is on, and API-key callers additionally need the
	// route's scope. Reads stay open so Runner task fetches and board
	// polling work unchanged in every mode. Without an auth service (unit
	// doubles) the routes stay open.
	const taskGuards = deps?.authService?.guards;
	const scopedMemberWrite = (scope) => {
		const preHandler = taskGuards?.requireRole(["member"], { scope });
		return preHandler ? { preHandler } : {};
	};

	// Live Runner assignment for the UI (D5): who holds this task right
	// now, if anyone. `{ runnerId, epoch }` or null — the execution id
	// stays server-side (it rides runner-authenticated calls only).
	const liveClaim = (taskId) => {
		try {
			const hold =
				claimStore && typeof claimStore.describe === "function"
					? claimStore.describe(taskId)
					: null;
			if (!hold) return null;
			return { runnerId: hold.runnerId, epoch: hold.epoch };
		} catch {
			return null;
		}
	};

	const resolveTaskContext = (request, reply) => {
		const { title, goal, stageId, blockedBy } = request.body || {};
		const taskGoal = goal || title;
		if (!taskGoal || !String(taskGoal).trim()) {
			reply.status(400).send({ error: "Goal or title is required" });
			return null;
		}
		const id = resolveAndGuardProject(
			request.body?.projectId || request.query?.projectId,
			reply,
		);
		if (!id) return null;
		const project = projectStore.getProject(id);
		const stage = resolveStage(project, stageId);
		// The goal rides through byte-identical on purpose: the create-task
		// skill verifies the stored goal against its draft file byte-for-byte,
		// so create never trims or re-wraps (PATCH trims edge whitespace by
		// its own rule below — compare against the trimmed draft after a
		// patch, as the skill text already notes). The one exception is
		// attachment ingest: goals referencing out-of-task files are
		// rewritten to the stored `assets/<name>` refs, and the response
		// reports the mapping in `ingestedAttachments` for the skill to
		// verify against (see the create-task skill ordering note).
		const { title: cleanTitle } = resolveTaskTitleAndGoal({ title, goal: taskGoal });
		return {
			title: cleanTitle,
			goal: taskGoal,
			id,
			stage,
			project,
			blockedBy,
		};
	};

	/***
	 * MARK: List Tasks
	 ***/
	app.get(
		"/tasks",
		{
			schema: {
				querystring: {
					type: "object",
					properties: {
						projectId: { type: "string" },
						workflowId: { type: "string" },
						excludeCompleted: { type: "string" },
					},
				},
				response: {
					200: {
						type: "array",
						items: { type: "object", additionalProperties: true },
					},
				},
			},
		},
		async (request, reply) => {
			const id = resolveAndGuardProject(request.query?.projectId, reply);
				if (!id) return;

				const { workflowId } = request.query || {};
				// Lean board loads: completed tasks only ride the list when the
				// UI asks for them (Show Completed). Query values arrive as
				// strings; default includes everything (other consumers).
				const excludeCompleted =
					request.query?.excludeCompleted === true ||
					request.query?.excludeCompleted === "true" ||
					request.query?.excludeCompleted === "1";
				const project = projectStore.getProject(id);
				// Board lists serve duration-enriched summaries (no log bodies,
				// prompts, histories, or report content); detail views hydrate one
				// full task through GET /tasks/:id on open. Enrich before compacting.
				const toTaskDurationResponse = (task) =>
					toTaskDurationSummary(task, resolveStagesForTask(project, task));
				const toBoardTask = (t) => ({
					...toTaskDurationResponse(t),
					claim: liveClaim(t.id),
				});
				const visible = (t) => !excludeCompleted || t?.status !== "completed";
				if (workflowId) {
					return taskStore
						.getTasks(id, workflowId, project?.cwd)
						.filter(visible)
						.map(toBoardTask);
				}
				return taskStore
					.listTasks(id, project?.cwd)
					.filter(visible)
					.map(toBoardTask);
			},
		);

		/***
		 * MARK: List Tasks Queue Order
		 ***/
		app.get(
			"/tasks/queue",
			{
				schema: {
					querystring: {
						type: "object",
						properties: {
							projectId: { type: "string" },
						},
					},
					response: {
						200: {
							type: "array",
							items: { type: "object", additionalProperties: true },
						},
					},
				},
			},
			async (request, reply) => {
				// No projectId means the CENTRAL queue: waiting work across ALL
				// projects in dispatch order, never just the UI-focused project
				// (task 16d6fbd6). An explicit projectId keeps the per-project view.
				const requested = request.query?.projectId;
				if (!requested) return taskStore.getScheduledQueue();
				const id = resolveAndGuardProject(requested, reply);
				if (!id) return;
				return taskStore.getScheduledQueue(id);
			},
		);

		/***
		 * MARK: Preview Prompt
		 ***/
		app.post("/tasks/preview", async (request, reply) => {
			const ctx = resolveTaskContext(request, reply);
			if (!ctx) return;

			const curatedPrompt = promptEngine.curatePrompt(
				{ id: "preview", title: ctx.title, goal: ctx.goal },
				ctx.stage,
				{
					project: ctx.project,
					projectName: ctx.project?.name,
					projectRepo: ctx.project?.gitUrl || ctx.project?.gitRepo,
					projectCwd: ctx.project?.cwd,
				},
			);
			return { curatedPrompt, stageId: ctx.stage.id };
		});

		/***
		 * MARK: Create Task
		 ***/
		app.post(
			"/tasks",
			{
				...scopedMemberWrite("tasks:create"),
				schema: {
					body: {
						type: "object",
						properties: {
							projectId: { type: "string" },
							title: { type: "string" },
							goal: { type: "string" },
							followUp: { type: "boolean" },
							execute: { type: "boolean" },
							stageId: { type: "string" },
							workflowId: { type: "string" },
							idempotencyKey: { type: "string" },
							blockedBy: { type: "array", items: { type: "string" } },
						},
					},
					response: {
						200: {
							type: "object",
							additionalProperties: true,
							properties: {
								id: { type: "string" },
								title: { type: "string" },
								goal: { type: "string" },
								currentStageId: { type: "string" },
								status: { type: "string" },
								curatedPrompt: { type: "string" },
							},
						},
						400: { type: "object", properties: { error: { type: "string" } } },
					},
				},
			},
			async (request, reply) => {
				const { followUp, execute, idempotencyKey, workflowId } = request.body || {};
				const ctx = resolveTaskContext(request, reply);
				if (!ctx) return;

				let task;
			try {
				task = taskStore.createTask(ctx.id, {
					title: ctx.title,
					goal: ctx.goal,
					stageId: ctx.stage.id,
					workflowId: workflowId || ctx.project?.activeWorkflowId,
					idempotencyKey,
					blockedBy: ctx.blockedBy,
					projectCwd: ctx.project?.cwd,
				});
			} catch (err) {
				return reply.status(400).send({
					error: err?.message || "Invalid blockedBy",
				});
			}

				// Attachment ingest: out-of-task files the goal references are
				// copied into the task's `assets/` folder and the goal
				// rewritten to the stored names BEFORE curation, so the
				// prompt and every Runner resolve them. Goals without such
				// refs pass through byte-identical (the create-task skill
				// contract); ingested goals report the mapping in
				// `ingestedAttachments` for the skill to verify against.
				let ingestedAttachments = [];
				try {
					const ingest = ingestOutOfTaskRefs({
						projectCwd: ctx.project?.cwd,
						taskId: task.id,
						markdown: task.goal,
						docsProject: ctx.project,
						maxFileBytes: config.taskAttachmentMaxBytes,
						maxPerTask: config.taskAttachmentMaxPerTask,
					});
					if (ingest.ingested.length > 0) {
						task = taskStore.updateTask(
							ctx.id,
							task.id,
							{ goal: ingest.markdown, body: ingest.markdown },
							ctx.project?.cwd,
						);
						ingestedAttachments = ingest.ingested;
						taskStore._recordHistory?.(
							task,
							`Attached ${ingest.ingested.length} file(s) to the task folder: ${ingest.ingested.map((entry) => entry.name).join(", ")}`,
						);
						await commitTaskAssets({
							projectCwd: ctx.project?.cwd,
							taskId: task.id,
							branch: task.branch,
							docsProject: ctx.project,
							names: ingest.ingested.map((entry) => entry.name),
						});
					}
				} catch {
					// Best-effort: the task is created regardless.
				}

				const finalPrompt = promptEngine.curatePrompt(task, ctx.stage, {
					project: ctx.project,
					projectName: ctx.project?.name,
					projectRepo: ctx.project?.gitUrl || ctx.project?.gitRepo,
					projectCwd: ctx.project?.cwd,
				});

				taskStore.updateTask(
					ctx.id,
					task.id,
					{ prompt: finalPrompt },
					ctx.project?.cwd,
				);

				// Key attribution: creations via API key are flagged by key name
				// in the task history. Human and builtin creates record nothing
				// extra, exactly as today — and attribution never fails the
				// create.
				if (request.actor?.kind === "api-key") {
					try {
						taskStore._recordHistory?.(
							task,
							`Task created by api-key:${request.actor.name}`,
						);
						taskStore._saveTaskMarkdown?.(ctx.project?.cwd, task);
					} catch {
						// attribution is best-effort
					}
				}

				if (execute) {
					const stages = resolveStagesForTask(ctx.project, task);
					taskStore
						.executeStage(ctx.id, task.id, {
							stages,
							projectCwd: ctx.project?.cwd,
							agentRunner,
							promptEngine,
							priority: "normal",
						})
						.catch((err) => {
							app.log.error(err, "Task auto-execution error");
						});
				} else if (followUp) {
					const session = await getOrCreateSession(ctx.id);
					if (session) {
						if (isAgentRunning(session)) {
							await session.followUp(finalPrompt);
						} else {
							const stages = resolveStagesForTask(ctx.project, task);
							taskStore
								.executeStage(ctx.id, task.id, {
									stages,
									projectCwd: ctx.project?.cwd,
									agentRunner,
									promptEngine,
									priority: "normal",
								})
								.catch((err) => {
									app.log.error(err, "Task auto-execution error");
								});
						}
					}
				}

				// Warn-only submit-time check on the birth goal: creation must never
				// wedge on eventual-consistency uploads (images land after the task
				// exists), so dangling refs here ride along as `feedbackWarnings`
				// for API clients instead of refusing. Healthy creates stay
				// byte-identical (no warnings key at all).
				// Validates the POST-ingest goal (`task.goal`): files the ingest
				// just copied are on disk and pass, and only `assets/*` refs
				// are checked, so an ingested goal is never falsely warned.
				const birthWarnings = validateFeedbackForTask({
					projectCwd: ctx.project?.cwd,
					taskId: task.id,
					branch: task.branch,
					docsProject: ctx.project,
					text: task.goal,
				});

				return {
					...task,
					curatedPrompt: finalPrompt,
					...(!birthWarnings.ok
						? {
								feedbackWarnings: {
									missing: birthWarnings.missing,
									imageOnly: birthWarnings.imageOnly,
								},
							}
						: {}),
					...(ingestedAttachments.length > 0 ? { ingestedAttachments } : {}),
				};
			},
		);

		/***
		 * MARK: Get Task
		 ***/
		app.get("/tasks/:id", async (request, reply) => {
			const id = resolveAndGuardProject(
				request.query?.projectId || request.body?.projectId,
				reply,
			);
			if (!id) return;

			const task = taskStore.getTask(id, request.params.id);
			if (!task) return reply.status(404).send({ error: "Task not found" });
			// workingLocation answers "where is this task working" (branch /
			// isolation mode / worktree path) for developers editing alongside
			// the engine. Additive only: older clients ignore the extra key.
			const project = projectStore.getProject(id);
			return {
				...task,
				claim: liveClaim(task.id),
				workingLocation: resolveTaskWorkingLocation(task, {
					project,
					projectCwd: project?.cwd,
				}),
			};
		});

		/***
		 * MARK: Patch Task
		 ***/
	app.patch(
		"/tasks/:id",
		scopedMemberWrite("tasks:update"),
		async (request, reply) => {
			const id = resolveAndGuardProject(request.body?.projectId, reply);
			if (!id) return;

			const project = projectStore.getProject(id);
			const task = taskStore.getTask(id, request.params.id);
			if (!task) return reply.status(404).send({ error: "Task not found" });

			const updates = {};
			if (typeof request.body?.title === "string" && request.body.title.trim()) {
			updates.title = _sanitizeTaskTitle(request.body.title);
			}
			// Attachment ingest (see the create handler): out-of-task files
			// the new goal references land in `assets/` and the goal is
			// rewritten to the stored names before persisting.
			let ingestedAttachments = [];
			if (typeof request.body?.goal === "string" && request.body.goal.trim()) {
				let nextGoal = request.body.goal.trim();
				try {
					const ingest = ingestOutOfTaskRefs({
						projectCwd: project?.cwd,
						taskId: task.id,
						markdown: nextGoal,
						docsProject: project,
						maxFileBytes: config.taskAttachmentMaxBytes,
						maxPerTask: config.taskAttachmentMaxPerTask,
					});
					if (ingest.ingested.length > 0) {
						nextGoal = ingest.markdown;
						ingestedAttachments = ingest.ingested;
					}
				} catch {
					// Best-effort: the goal update proceeds regardless.
				}
				updates.goal = nextGoal;
				updates.body = updates.goal;
			}
			if (typeof request.body?.status === "string") {
			updates.status = request.body.status;
			}
			if (typeof request.body?.branch === "string") {
			updates.branch = request.body.branch;
			}
			if (request.body?.blockedBy !== undefined) {
			updates.blockedBy = request.body.blockedBy;
			}
			if (
			typeof request.body?.stageId === "string" &&
			request.body.stageId !== task.currentStageId
			) {
			taskStore.moveToStage(
				id,
				task.id,
				request.body.stageId,
				"Updated stage",
				undefined,
				project?.cwd,
				{ operatorMove: true },
			);
			}

			if (Object.keys(updates).length === 0 && !request.body?.stageId) {
			return reply.status(400).send({ error: "Nothing to update" });
			}

			let updated;
			try {
			updated = taskStore.updateTask(id, task.id, updates, project?.cwd);
			} catch (err) {
			return reply.status(400).send({
				error: err?.message || "Invalid blockedBy",
			});
			}
			taskStore._recordHistory(updated, request.actor?.kind === "api-key" ? `Task details edited by api-key:${request.actor.name}` : "Task details edited");
			// Warn-only goal check (never a refusal): goal edits arrive from the
			// auto-saving editor and from automation, so a dangling ref rides
			// along as `feedbackWarnings` instead of wedging the save. Healthy
			// edits stay byte-identical. `updates.goal` is already the
			// post-ingest text (see the ingest above), so ingested refs pass.
			let feedbackWarnings = null;
			if (typeof updates.goal === "string") {
				const goalWarnings = validateFeedbackForTask({
					projectCwd: project?.cwd,
					taskId: task.id,
					branch: updated?.branch || task.branch,
					docsProject: project,
					text: updates.goal,
				});
				if (!goalWarnings.ok) {
					feedbackWarnings = {
						missing: goalWarnings.missing,
						imageOnly: goalWarnings.imageOnly,
					};
				}
			}
			if (ingestedAttachments.length > 0) {
				try {
					taskStore._recordHistory?.(
						updated,
						`Attached ${ingestedAttachments.length} file(s) to the task folder: ${ingestedAttachments.map((entry) => entry.name).join(", ")}`,
					);
					await commitTaskAssets({
						projectCwd: project?.cwd,
						taskId: updated.id,
						branch: updated.branch,
						docsProject: project,
						names: ingestedAttachments.map((entry) => entry.name),
					});
				} catch {
					// Best-effort: the update already landed.
				}
				return {
					...updated,
					ingestedAttachments,
					...(feedbackWarnings ? { feedbackWarnings } : {}),
				};
			}
			if (feedbackWarnings) {
				return { ...updated, feedbackWarnings };
			}
			return updated;
		},
	);

	/***
	 * MARK: Delete Task
	 ***/
	app.delete(
		"/tasks/:id",
		scopedMemberWrite("tasks:delete"),
		async (request, reply) => {
			const id = resolveAndGuardProject(
				request.query?.projectId || request.body?.projectId,
				reply,
			);
			if (!id) return;

			const project = projectStore.getProject(id);
			const ok = taskStore.deleteTask(id, request.params.id, project?.cwd);
			if (!ok) return reply.status(404).send({ error: "Task not found" });
			return { status: "deleted", id: request.params.id };
		},
	);

	/***
	 * MARK: Get Survey
	 * @description Reads a task's `SURVEY.md` (question-me rounds) for the
	 *   survey page: parsed rounds, file status, and the still-missing
	 *   required questions. 404s on unknown tasks; a task without a survey
	 *   file answers `exists: false, status: 'none'` (never 404).
	 ***/
	app.get("/tasks/:id/survey", async (request, reply) => {
		const id = resolveAndGuardProject(
			request.query?.projectId || request.body?.projectId,
			reply,
		);
		if (!id) return;

		const project = projectStore.getProject(id);
		const task = taskStore.getTask(id, request.params.id);
		if (!task) return reply.status(404).send({ error: "Task not found" });

		const outputFile = surveyOutputFileForRequest(task, project, request);
		const survey = readSurvey(project?.cwd, project, task.id, outputFile);
		const stages = (typeof resolveStagesForTask === "function")
			? (resolveStagesForTask(project, task) || [])
			: [];
		const stage = Array.isArray(stages)
			? (stages.find((entry) => stageHasQuestionMe(entry) && resolveQuestionMeOutputFile(entry) === outputFile)
				|| stages.find(stageHasQuestionMe)
				|| null)
			: null;
		if (survey.exists) {
			// Crash recovery for image questions: a park-time job killed by a
			// restart leaves pending entries behind, and a key saved after the
			// park heals no-key failures. Fire-and-forget — the read itself
			// never waits; the job no-ops when there is nothing to do, never
			// retries terminal generation failures, and dedupes concurrent
			// runs, so polling cannot hammer the provider.
			void ensureSurveyImages({
				cwd: project?.cwd,
				project,
				taskId: task.id,
				surveyFile: outputFile,
				stage,
				rounds: survey.rounds,
			}).catch(() => {});
		}
		return {
			taskId: task.id,
			outputFile,
			surveyFile: outputFile,
			exists: survey.exists,
			status: survey.status,
			rounds: survey.rounds,
			errors: survey.errors,
			missing: unansweredRequired(survey.rounds),
			markdown: survey.markdown,
			imageGen: { providerId: resolveImageGenProvider(stage) },
		};
	});

	/***
	 * MARK: Submit Survey
	 * @description Saves survey answers (`{ answers: { [qid]: { selected,
	 *   notes } } }`, merge-only — questions are never added/removed here)
	 *   and, when every visible required question is answered (or the survey
	 *   is explicitly skipped while nothing requires answering), advances the
	 *   task to its next stage. Partial saves stay parked (`advanced: false`)
	 *   so the UI keeps showing the survey. `action: 'skip'` advances only
	 *   when no question requires answering; otherwise it 400s with `missing`.
	 ***/
	app.post(
		"/tasks/:id/survey",
		scopedMemberWrite("tasks:update"),
		async (request, reply) => {
			const id = resolveAndGuardProject(request.body?.projectId, reply);
			if (!id) return;

			const project = projectStore.getProject(id);
			const task = taskStore.getTask(id, request.params.id);
			if (!task) return reply.status(404).send({ error: "Task not found" });

			const action = request.body?.action;
			if (action !== undefined && action !== "save" && action !== "skip") {
				return reply.status(400).send({ error: "action must be 'save' or 'skip'" });
			}

			const outputFile = surveyOutputFileForRequest(task, project, request);
			let survey = readSurvey(project?.cwd, project, task.id, outputFile);
			if (action !== "skip") {
				const patch = request.body?.answers;
				if (!patch || typeof patch !== "object" || Array.isArray(patch)) {
					return reply.status(400).send({ error: "answers must be an object keyed by question id", code: "SURVEY_INVALID" });
				}
				try {
					// Serialized with the background image job's splices and the
					// chosen-image merge below (which locks internally): one
					// survey file, one writer at a time.
					const surveyLockPath = resolveSurveyPath(project?.cwd, project, task.id, outputFile);
					const saved = await withSurveyFileWriteLock(surveyLockPath, () =>
						saveSurveyAnswers({
							cwd: project?.cwd,
							project,
							taskId: task.id,
							outputFile,
							patch,
						}),
					);
					survey = { ...readSurvey(project?.cwd, project, task.id, outputFile), status: saved.status, missing: saved.missing, unknownIds: saved.unknownIds };
				} catch (err) {
					const code = err?.code || "SURVEY_SAVE_FAILED";
					app.log?.warn?.({ taskId: task.id, code, error: err?.message }, "Survey save rejected");
					return reply.status(err?.statusCode || 400).send({ error: err?.message || "Invalid survey answers", code });
				}
				// Chosen image-question pictures land in assets/ with a survey
				// file reference (markdown only — rounds already re-read above
				// are unaffected). Awaited local disk IO; never fails the submit.
				await persistChosenSurveyImages({
					cwd: project?.cwd,
					project,
					taskId: task.id,
					surveyFile: outputFile,
					rounds: survey.rounds,
				});
			}

			const missing = unansweredRequired(survey.rounds || []);
			// A skip confirms "nothing to ask": it completes an explicitly empty
			// survey and a missing one alike. Plain saves never complete those.
			const complete =
				survey.status === "answered" ||
				survey.status === "empty" ||
				(action === "skip" && survey.status === "none");
			if (!complete) {
				if (action === "skip") {
					return reply.status(400).send({
						error: "Survey has unanswered required questions",
						code: "SURVEY_INCOMPLETE",
						missing,
						status: survey.status,
					});
				}
				return {
					taskId: task.id,
					outputFile,
					surveyFile: outputFile,
					status: survey.status,
					advanced: false,
					missing,
					unknownIds: survey.unknownIds || [],
					rounds: survey.rounds || [],
					errors: survey.errors || [],
				};
			}

			// Advance guard: only a genuine survey handoff moves forward here. A
			// human-checkpoint task opened at the survey URL by hand must never
			// skip approval through this route — it fails safe with guidance
			// instead. Either the persisted park flag or the stage's skill marks
			// a genuine handoff (the flag covers restarts, the skill covers
			// task files written before the flag existed).
			const parkedStages = resolveStagesForTask(project, task);
			const parkedAtStage = (Array.isArray(parkedStages) ? parkedStages : []).find(
				(s) => String(s?.id) === String(task.currentStageId),
			) || null;
			const surveyParked = task.surveyPending === true || stageHasQuestionMe(parkedAtStage);
			if (complete && !surveyParked) {
				return {
					taskId: task.id,
					outputFile,
					surveyFile: outputFile,
					status: survey.status,
					advanced: false,
					missing: [],
					unknownIds: survey.unknownIds || [],
					rounds: survey.rounds || [],
					errors: survey.errors || [],
					note: "Task is not parked at a survey stage — use Approve / Retry instead of the survey to move it.",
				};
			}

			// Double-submit guard: only the parked question-me stage advances. A
			// re-submit after the task already moved on saves answers but never
			// advances a second time.
			if (task.status !== "waiting_human") {
				return {
					taskId: task.id,
					outputFile,
					surveyFile: outputFile,
					status: survey.status,
					advanced: false,
					missing: [],
					unknownIds: survey.unknownIds || [],
					rounds: survey.rounds || [],
					errors: survey.errors || [],
					note: "Task already left the survey stage — not advancing.",
				};
			}

			task.surveyPending = false;
			try { taskStore.updateTask(id, task.id, { surveyPending: false }, project?.cwd); } catch { /* best effort */ }
			taskStore._recordHistory(task, `Survey completed (${survey.status}) — advancing`);
			const advanced = taskStore.advanceStage(id, task.id, [], undefined, project?.cwd);
			return {
				taskId: task.id,
				outputFile,
				surveyFile: outputFile,
				status: survey.status,
				advanced: true,
				currentStageId: advanced?.currentStageId || task.currentStageId,
				unknownIds: survey.unknownIds || [],
				rounds: survey.rounds || [],
				errors: survey.errors || [],
			};
		},
	);
}
