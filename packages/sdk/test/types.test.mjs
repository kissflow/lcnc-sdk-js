// The package's TypeScript entry must resolve through "exports" (issue #150).
// Run after `pnpm run build`: node --test test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";

const tsc = createRequire(import.meta.url).resolve("typescript/bin/tsc");

// node16 honours "exports" and lets the package import itself by name, so this runs without
// installing it anywhere.
for (const [moduleResolution, module] of [["node16", "node16"]]) {
	test(`import types resolve with moduleResolution ${moduleResolution}`, () => {
		let output = "";
		try {
			execFileSync(process.execPath, [
				tsc, "--noEmit", "--strict", "--target", "es2020",
				"--moduleResolution", moduleResolution, "--module", module,
				"test/types/consumer.ts"
			], { encoding: "utf8" });
		} catch (error) {
			output = error.stdout + error.stderr;
		}
		assert.equal(output, "");
	});
}
