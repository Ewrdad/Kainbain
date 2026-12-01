import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { resolveMuseContributorModeOverride } from "./resolveMuseContributorModeOverride.js";

const tempDirs = [];

function makeMuseHome({ settings, catalog }) {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), "kb-muse-contrib-"));
	tempDirs.push(root);
	if (settings !== undefined) {
		const configDir = path.join(root, ".config", "muse");
		fs.mkdirSync(configDir, { recursive: true });
		fs.writeFileSync(path.join(configDir, "settings.json"), JSON.stringify(settings));
	}
	if (catalog !== undefined) {
		const catalogDir = path.join(root, ".local", "share", "muse", "model-catalog");
		fs.mkdirSync(catalogDir, { recursive: true });
		fs.writeFileSync(path.join(catalogDir, "meta.json"), JSON.stringify(catalog));
	}
	return root;
}

const SAMPLE_CATALOG = {
	schema_version: 3,
	provider_id: "meta",
	rows: [
		{ model_id: "muse-wonder-1.0", visibility: "visible" },
		{ model_id: "muse-wonder-1.0-contributor", visibility: "hidden" },
		{ model_id: "muse-ember-1.0", visibility: "visible" },
		{ model_id: "muse-spark-1.3", visibility: "visible" },
		{ model_id: "muse-spark-1.3-contributor", visibility: "hidden" },
	],
};

afterEach(() => {
	while (tempDirs.length > 0) {
		fs.rmSync(tempDirs.pop(), { recursive: true, force: true });
	}
});

describe("resolveMuseContributorModeOverride", () => {
	it("returns 'off' when contributor_mode_enabled is true and model has no -contributor variant", () => {
		const homeDir = makeMuseHome({
			settings: { contributor_mode_enabled: true },
			catalog: SAMPLE_CATALOG,
		});
		expect(
			resolveMuseContributorModeOverride({
				modelId: "muse-ember-1.0",
				provider: "meta",
				env: {},
				homeDir,
			}),
		).toBe("off");
	});

	it("returns null when contributor_mode_enabled is true and model HAS a -contributor variant", () => {
		const homeDir = makeMuseHome({
			settings: { contributor_mode_enabled: true },
			catalog: SAMPLE_CATALOG,
		});
		expect(
			resolveMuseContributorModeOverride({
				modelId: "muse-spark-1.3",
				provider: "meta",
				env: {},
				homeDir,
			}),
		).toBeNull();
		expect(
			resolveMuseContributorModeOverride({
				modelId: "muse-wonder-1.0",
				provider: "meta",
				env: {},
				homeDir,
			}),
		).toBeNull();
	});

	it("returns null when contributor_mode_enabled is false or omitted", () => {
		const homeOff = makeMuseHome({
			settings: { contributor_mode_enabled: false },
			catalog: SAMPLE_CATALOG,
		});
		const homeUnset = makeMuseHome({
			settings: { provider: "meta" },
			catalog: SAMPLE_CATALOG,
		});
		expect(
			resolveMuseContributorModeOverride({
				modelId: "muse-ember-1.0",
				provider: "meta",
				env: {},
				homeDir: homeOff,
			}),
		).toBeNull();
		expect(
			resolveMuseContributorModeOverride({
				modelId: "muse-ember-1.0",
				provider: "meta",
				env: {},
				homeDir: homeUnset,
			}),
		).toBeNull();
	});

	it("respects an explicit --contributor-mode flag in extraArgs", () => {
		const homeDir = makeMuseHome({
			settings: { contributor_mode_enabled: true },
			catalog: SAMPLE_CATALOG,
		});
		expect(
			resolveMuseContributorModeOverride({
				modelId: "muse-ember-1.0",
				provider: "meta",
				extraArgs: "--contributor-mode on",
				env: {},
				homeDir,
			}),
		).toBeNull();
		expect(
			resolveMuseContributorModeOverride({
				modelId: "muse-ember-1.0",
				provider: "meta",
				extraArgs: "--contributor-mode=off",
				env: {},
				homeDir,
			}),
		).toBeNull();
	});

	it("returns null when modelId is empty, already ends in -contributor, or is absent from catalog", () => {
		const homeDir = makeMuseHome({
			settings: { contributor_mode_enabled: true },
			catalog: SAMPLE_CATALOG,
		});
		expect(
			resolveMuseContributorModeOverride({ modelId: "", env: {}, homeDir }),
		).toBeNull();
		expect(
			resolveMuseContributorModeOverride({
				modelId: "muse-spark-1.3-contributor",
				env: {},
				homeDir,
			}),
		).toBeNull();
		expect(
			resolveMuseContributorModeOverride({
				modelId: "unknown-model-1.0",
				provider: "meta",
				env: {},
				homeDir,
			}),
		).toBeNull();
	});

	it("honours MUSE_CONFIG_DIR and XDG_DATA_HOME overrides", () => {
		const root = fs.mkdtempSync(path.join(os.tmpdir(), "kb-muse-xdg-"));
		tempDirs.push(root);
		const configDir = path.join(root, "custom-muse-cfg");
		const dataHome = path.join(root, "custom-xdg-data");
		fs.mkdirSync(configDir, { recursive: true });
		fs.writeFileSync(
			path.join(configDir, "settings.json"),
			JSON.stringify({ contributor_mode_enabled: true }),
		);
		const catalogDir = path.join(dataHome, "muse", "model-catalog");
		fs.mkdirSync(catalogDir, { recursive: true });
		fs.writeFileSync(path.join(catalogDir, "meta.json"), JSON.stringify(SAMPLE_CATALOG));

		expect(
			resolveMuseContributorModeOverride({
				modelId: "muse-ember-1.0",
				provider: "meta",
				env: { MUSE_CONFIG_DIR: configDir, XDG_DATA_HOME: dataHome },
				homeDir: "/nonexistent-home",
			}),
		).toBe("off");
	});
});
