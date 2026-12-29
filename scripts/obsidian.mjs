// SPDX-License-Identifier: MPL-2.0
// Copyright (c) 2026 Mattias D'Hooghe (architectesassoc+)
// Starts a real Obsidian (Linux, xvfb) on a copy of tests/vault with the built plugin, for the
// end-to-end tests. The program is fetched once from the releases of Obsidian into ~/.cache.
import { execFileSync, spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const root = join(import.meta.dirname, '..');
const cache = join(homedir(), '.cache', 'openspecs-obsidian');

function program(version) {
	const dir = join(cache, version);
	const exe = join(dir, 'squashfs-root', 'obsidian');
	if (existsSync(exe)) return exe;
	mkdirSync(dir, { recursive: true });
	const image = join(dir, 'o.AppImage');
	execFileSync('curl', ['-sfL', '-o', image, `https://github.com/obsidianmd/obsidian-releases/releases/download/v${version}/Obsidian-${version}.AppImage`]);
	execFileSync('chmod', ['+x', image]);
	execFileSync(image, ['--appimage-extract'], { cwd: dir, stdio: 'ignore' });
	return exe;
}

/** `trackChanges`: folder with the built plugin Track Changes, to run beside this one; `extra`: a folder of more notes. */
export async function startObsidian(version, { port = 9333, trackChanges = '', extra = '' } = {}) {
	const exe = program(version);
	const dir = mkdtempSync(join(tmpdir(), 'openspecs-obsidian-'));
	const vault = join(dir, 'vault');
	const config = join(dir, 'config', 'obsidian');
	cpSync(join(root, 'tests', 'vault'), vault, { recursive: true });
	if (extra) cpSync(extra, vault, { recursive: true });
	const plugins = join(vault, '.obsidian', 'plugins');
	mkdirSync(join(plugins, 'openspecs'), { recursive: true });
	for (const f of ['main.js', 'manifest.json', 'styles.css']) cpSync(join(root, f), join(plugins, 'openspecs', f));
	if (trackChanges) cpSync(trackChanges, join(plugins, 'track-changes'), { recursive: true });
	// a second plugin, that gives the tests the module « obsidian »
	mkdirSync(join(plugins, 'probe'));
	writeFileSync(join(plugins, 'probe', 'manifest.json'), JSON.stringify({ id: 'probe', name: 'probe', version: '1.0.0', minAppVersion: '1.0.0', description: '', author: '' }));
	writeFileSync(join(plugins, 'probe', 'main.js'), "const o = require('obsidian'); module.exports = class extends o.Plugin { onload() { this.obsidian = o; } };");
	writeFileSync(join(vault, '.obsidian', 'community-plugins.json'), JSON.stringify(['openspecs', 'probe', ...(trackChanges ? ['track-changes'] : [])]));
	mkdirSync(config, { recursive: true });
	writeFileSync(join(config, 'obsidian.json'), JSON.stringify({ vaults: { test: { path: vault, ts: 1, open: true } } }));

	const child = spawn('xvfb-run', ['-a', '-s', '-screen 0 1400x2400x24', exe, '--no-sandbox', '--disable-gpu', `--remote-debugging-port=${port}`, `--user-data-dir=${config}`],
		{ env: { ...process.env, XDG_CONFIG_HOME: join(dir, 'config') }, stdio: 'ignore', detached: true });
	const stop = async (browser) => {
		await browser?.close().catch(() => {});
		try { process.kill(-child.pid); } catch { /* gone already */ }
		await new Promise((r) => { setTimeout(r, 500); });
		rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
	};
	let browser;
	try {
		let page;
		for (let i = 0; i < 120 && !page; i += 1) {
			await new Promise((r) => { setTimeout(r, 250); });
			browser ??= await chromium.connectOverCDP(`http://127.0.0.1:${port}`).catch(() => undefined);
			page = browser?.contexts()[0].pages().find((p) => p.url().includes('index.html'));
		}
		if (!page) throw new Error('Obsidian did not start');
		await page.setViewportSize({ width: 1100, height: 2200 });
		page.setDefaultTimeout(8000);
		const errors = [];
		page.on('pageerror', (e) => errors.push(String(e)));
		page.on('console', (m) => { if (m.type() === 'error' && !/net::ERR|Failed to load resource/.test(m.text())) errors.push(m.text()); });
		await page.waitForFunction(() => globalThis.app?.workspace?.layoutReady);
		await page.getByText('Trust author and enable plugins').click({ timeout: 8000 }).catch(() => {});
		await page.waitForFunction(() => globalThis.app.plugins.plugins['openspecs'], null, { timeout: 10000 });
		// trusting the vault opens the settings: closed as a person does, or later commands are ignored
		await page.locator('.modal-container').first().waitFor({ timeout: 1500 }).catch(() => {});
		for (let i = 0; i < 8 && await page.locator('.modal-container').count(); i += 1) {
			await page.keyboard.press('Escape');
			await page.waitForTimeout(200);
		}

		const settle = () => page.waitForTimeout(350);
		return {
			page, errors, settle, vault,
			/** Opens a note in the active leaf. */
			async open(file, mode) {
				await page.evaluate(async ([path, m]) => {
					const state = { file: path, ...(m === 'reading' ? { mode: 'preview' } : { mode: 'source', source: m === 'source' }) };
					await globalThis.app.workspace.getLeaf(false).setViewState({ type: 'markdown', state, active: true });
				}, [file, mode]);
				await page.waitForTimeout(700);
			},
			/** Puts the cursor (or a selection) at the first `find` in the note, `shift` characters on. */
			async cursor(find, shift = 0, length = 0) {
				await page.evaluate(([f, s, n]) => {
					const { editor } = globalThis.app.workspace.activeLeaf.view;
					const at = editor.getValue().indexOf(f) + s;
					editor.setSelection(editor.offsetToPos(at), editor.offsetToPos(at + n));
					editor.focus();
				}, [find, shift, length]);
				await settle();
			},
			text: () => page.evaluate(() => globalThis.app.workspace.activeLeaf.view.editor.getValue()),
			/** Exports the active note and gives the text of the PDF; `fileName`: with its name as title. */
			async pdf({ fileName = false } = {}) {
				const out = join(dir, 'out.pdf');
				rmSync(out, { force: true });
				await page.evaluate(() => {
					// the settings, opened when the vault was trusted, can be a window of their own: Obsidian puts a dialog in the active one
					globalThis.activeWindow = globalThis.window;
					globalThis.activeDocument = document;
					globalThis.app.commands.executeCommandById('workspace:export-pdf');
				});
				const button = page.locator('.modal button.mod-cta').last();
				await button.waitFor();
				const toggle = page.locator('.modal .setting-item', { hasText: /file name/i }).locator('.checkbox-container');
				if (await toggle.evaluate((e) => e.classList.contains('is-enabled')) !== fileName) await toggle.click();
				await page.evaluate((path) => { globalThis.electron.remote.dialog.showSaveDialog = async () => ({ canceled: false, filePath: path }); }, out);
				await button.click();
				for (let i = 0; i < 80 && !existsSync(out); i += 1) await page.waitForTimeout(250);
				await page.waitForTimeout(500);
				return execFileSync('pdftotext', ['-layout', out, '-'], { encoding: 'utf8' });
			},
			bytes: (file) => readFileSync(join(vault, file), 'utf8'),
			stop: () => stop(browser),
		};
	} catch (e) {
		await stop(browser);
		throw e;
	}
}
