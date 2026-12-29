// SPDX-License-Identifier: MPL-2.0
// Copyright (c) 2026 Mattias D'Hooghe (architectesassoc+)
// `npm run e2e -- [live] [parts] [reading] [typed] [--version 1.16.2]`: the checks in a real Obsidian,
// each file on a fresh one, on the oldest version supported and on a recent one. Track Changes is
// run beside the plugin when TRACK_CHANGES names a folder with its main.js and manifest.json.
import { mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { startObsidian } from '../../scripts/obsidian.mjs';

const args = process.argv.slice(2);
const v = args.indexOf('--version');
const versions = v < 0 ? ['1.15.0', '1.16.2'] : args.splice(v, 2).slice(1);
const suites = readdirSync(import.meta.dirname).filter((f) => f.endsWith('.e2e.mjs')).map((f) => f.slice(0, -8)).filter((n) => !args.length || args.includes(n));
const shots = join(import.meta.dirname, 'shots');
mkdirSync(shots, { recursive: true });

let failed = 0;
const jobs = versions.flatMap((version) => suites.map((suite) => ({ version, suite })));
const lines = await Promise.all(jobs.map(async ({ version, suite }, i) => {
	const out = [];
	const { default: run } = await import(`./${suite}.e2e.mjs`);
	const o = await startObsidian(version, { port: 9400 + i, trackChanges: process.env.TRACK_CHANGES ?? '' });
	const check = async (name, f) => {
		try {
			await f();
			out.push(`  ok   ${name}`);
		} catch (e) {
			failed += 1;
			out.push(`  FAIL ${name}\n       ${String(e.message).split('\n').slice(0, 14).join('\n       ')}`);
		}
	};
	try {
		await run({ ...o, check, shot: (name) => o.page.screenshot({ path: join(shots, `${version}-${name}.png`) }), trackChanges: !!process.env.TRACK_CHANGES });
	} catch (e) {
		failed += 1;
		out.push(`  FAIL ${e.stack}`);
	} finally {
		await o.stop();
	}
	return [`${suite}, Obsidian ${version}`, ...out].join('\n');
}));
console.log(lines.join('\n'));
if (failed) {
	console.error(`${failed} failed`);
	process.exit(1);
}
