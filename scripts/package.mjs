// SPDX-License-Identifier: MPL-2.0
// Copyright (c) 2026 Mattias D'Hooghe (architectesassoc+)
// `npm run package [-- <folder with more notes>]` makes openspecs-<version>.zip, the plugin to unpack
// into .obsidian/plugins, and openspecs-test-vault-<version>.zip, a vault with the plugin in it.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const { id, version } = JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8'));
const dir = mkdtempSync(join(tmpdir(), 'openspecs-package-'));

function zip(folder, name) {
	const out = join(root, name);
	rmSync(out, { force: true });
	execFileSync('zip', ['-qrX', out, folder], { cwd: dir });
	console.log(name);
}

mkdirSync(join(dir, id));
for (const f of ['main.js', 'manifest.json', 'styles.css', 'LICENSE', 'NOTICE.md', 'README.md']) cpSync(join(root, f), join(dir, id, f));
zip(id, `${id}-${version}.zip`);

const vault = 'openspecs-test';
cpSync(join(root, 'tests', 'vault'), join(dir, vault), { recursive: true });
if (process.argv[2]) cpSync(process.argv[2], join(dir, vault), { recursive: true });
cpSync(join(dir, id), join(dir, vault, '.obsidian', 'plugins', id), { recursive: true });
writeFileSync(join(dir, vault, '.obsidian', 'community-plugins.json'), JSON.stringify([id]));
zip(vault, `openspecs-test-vault-${version}.zip`);
rmSync(dir, { recursive: true });
