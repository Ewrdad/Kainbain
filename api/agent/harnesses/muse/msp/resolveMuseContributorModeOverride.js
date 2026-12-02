import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/***
 * MARK: resolveMuseContributorModeOverride
 * @description Determines whether a `muse serve` host must be started with
 *   `--contributor-mode off` for the requested model. Muse Code 1.4.25's
 *   `muse serve` appends `-contributor` to every requested model when
 *   `contributor_mode_enabled: true` is set in Muse's `settings.json`, even
 *   for models (such as `muse-ember-1.0`) that have no `-contributor` variant
 *   on Meta's API, causing HTTP 404 errors. When `contributor_mode_enabled`
 *   is active and Muse's cached provider catalog lists `modelId` without a
 *   matching `${modelId}-contributor` row, this returns `"off"` so the host
 *   runs that model without contributor rewriting while models that do have
 *   a `-contributor` variant keep contributor pricing. Never overrides an
 *   explicit `--contributor-mode` flag in `extraArgs`.
 * @example resolveMuseContributorModeOverride({ modelId: "muse-ember-1.0", provider: "meta", env: {}, homeDir: "/tmp/h" }) => "off"
 * @param {Object} [opts]
 * @param {string|null} [opts.modelId] - Bare model id (e.g. "muse-ember-1.0").
 * @param {string|null} [opts.provider] - Provider id (e.g. "meta").
 * @param {string|Array<string>} [opts.extraArgs] - Operator-supplied KAINBAIN_MUSE_MSP_ARGS.
 * @param {Object} [opts.env] - Environment variables (defaults to process.env).
 * @param {string} [opts.homeDir] - Home directory override (defaults to env.HOME / os.homedir()).
 * @returns {"off"|null} `"off"` when contributor mode must be disabled for this model, else `null`.
 ***/
export function resolveMuseContributorModeOverride({
	modelId = null,
	provider = null,
	extraArgs = "",
	env = process.env,
	homeDir = null,
} = {}) {
	const normalizedModelId = typeof modelId === "string" ? modelId.trim() : "";
	if (!normalizedModelId || normalizedModelId.endsWith("-contributor")) return null;

	const extraTokens = Array.isArray(extraArgs)
		? extraArgs.map(String)
		: typeof extraArgs === "string" && extraArgs.trim()
			? extraArgs.trim().split(/\s+/)
			: [];
	if (
		extraTokens.some(
			(token) => token === "--contributor-mode" || token.startsWith("--contributor-mode="),
		)
	) {
		return null;
	}

	const effectiveHome = homeDir || env?.HOME || os.homedir();
	const configDir = env?.MUSE_CONFIG_DIR
		? env.MUSE_CONFIG_DIR
		: env?.XDG_CONFIG_HOME
			? path.join(env.XDG_CONFIG_HOME, "muse")
			: path.join(effectiveHome, ".config", "muse");

	let settings = null;
	try {
		settings = JSON.parse(fs.readFileSync(path.join(configDir, "settings.json"), "utf8"));
	} catch {
		return null;
	}
	if (settings?.contributor_mode_enabled !== true) return null;

	const catalogDir = env?.XDG_DATA_HOME
		? path.join(env.XDG_DATA_HOME, "muse", "model-catalog")
		: path.join(effectiveHome, ".local", "share", "muse", "model-catalog");

	let entries = [];
	try {
		entries = fs.readdirSync(catalogDir).filter((name) => name.endsWith(".json"));
	} catch {
		return null;
	}

	const contributorModelId = `${normalizedModelId}-contributor`;
	let foundModel = false;
	let foundContributorVariant = false;

	for (const filename of entries) {
		let doc = null;
		try {
			doc = JSON.parse(fs.readFileSync(path.join(catalogDir, filename), "utf8"));
		} catch {
			continue;
		}
		if (provider && doc?.provider_id && doc.provider_id !== provider) continue;
		const rows = Array.isArray(doc?.rows) ? doc.rows : [];
		for (const row of rows) {
			if (row?.model_id === normalizedModelId) foundModel = true;
			if (row?.model_id === contributorModelId) foundContributorVariant = true;
		}
	}

	if (foundModel && !foundContributorVariant) return "off";
	return null;
}
