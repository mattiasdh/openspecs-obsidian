// SPDX-License-Identifier: MPL-2.0
// Copyright (c) 2026 Mattias D'Hooghe (architectesassoc+)
// What belongs to Obsidian or to other plugins stays theirs: task boxes, folding, embeds, content under the path of a note.
import assert from 'node:assert/strict';

const VIEW = '.workspace-leaf.mod-active .markdown-reading-view > .markdown-preview-view';

export default async function own({ page, open, cursor, pdf, bytes, errors, check, settle }) {
	const shown = () => page.evaluate((v) => document.querySelector(v).innerText.replace(/\u200b/g, ''), VIEW);
	const flat = (s) => s.replace(/\s+/g, ' ');
	const indicators = () => page.evaluate((v) => ['.list-collapse-indicator', '.heading-collapse-indicator', '.list-bullet'].map((s) => document.querySelector(v).querySelectorAll(s).length), VIEW);

	await page.evaluate(() => globalThis.app.plugins.disablePlugin('openspecs'));
	await open('own.md', 'reading');
	const plain = await indicators();
	await page.evaluate(() => globalThis.app.plugins.enablePlugin('openspecs'));
	await open('self.md', 'reading');
	await open('own.md', 'reading');

	await check('a construct in the title of a rubric is an error', async () => {
		const title = page.locator(`${VIEW} h2`).first();
		assert.match(await title.innerText(), /Insulation of \{fill#f1=160: thickness \| unit=mm\} thick, \{choice#c1: o1=cork\* \| o2=wool\} and \{choice#c2: o1=lime\* \| o2=clay\}$/);
		assert.equal(await title.locator('.openspecs.is-error[aria-label*="a title holds no construct"], .openspecs.is-error[title*="a title holds no construct"]').count(), 3);
		assert.equal(await title.locator('em').count(), 0);
	});
	await check('constructs in footnotes', async () => {
		assert.match(await shown(), /Note says 160 mm thick\./);
		assert.match(await shown(), /Inside 12 mm here\./);
	});
	await check('lists and titles keep what folds them', async () => {
		assert.ok(plain[0] > 0 && plain[1] > 1, String(plain));
		assert.deepEqual(await indicators(), plain);
		const li = page.locator(`${VIEW} li`, { hasText: 'outer' }).first();
		await li.locator('.list-collapse-indicator').click({ force: true });
		await settle();
		assert.equal(await page.locator(`${VIEW} li`, { hasText: 'inner' }).last().isVisible(), false);
		await page.locator(`${VIEW} h2 .heading-collapse-indicator`).first().click({ force: true });
		await settle();
		assert.doesNotMatch(await shown(), /Text under the title/);
		await page.locator(`${VIEW} h2 .heading-collapse-indicator`).first().click({ force: true });
		await settle();
	});
	await check('a task box sets its own task', async () => {
		await page.locator(`${VIEW} li`, { hasText: 'second' }).locator('input').click();
		for (let i = 0; i < 20 && !bytes('own.md').includes('[x]'); i += 1) await page.waitForTimeout(200);
		assert.match(bytes('own.md'), /- \[ \] first[^\n]*\n[^\n]*\n- \[x\] second/);
	});

	await open('self.md', 'reading');
	await check('a note that embeds its own section comes to rest', async () => {
		const drawn = await page.evaluate(async () => {
			const { previewMode } = globalThis.app.workspace.activeLeaf.view;
			let n = 0;
			const was = previewMode.rerender;
			previewMode.rerender = function rerender(...a) { n += 1; return was.apply(this, a); };
			await new Promise((r) => { setTimeout(r, 2500); });
			delete previewMode.rerender;
			return n;
		});
		assert.ok(drawn <= 1, `${drawn} times`);
	});
	await check('what another plugin draws under the path of a note', async () => {
		const text = await page.evaluate(async () => {
			const { probe } = globalThis.app.plugins.plugins;
			const div = document.createElement('div');
			div.className = 'markdown-preview-view';
			await probe.obsidian.MarkdownRenderer.render(globalThis.app, 'Hello **card**', div, 'clause.md', probe);
			return div.textContent;
		});
		assert.equal(text.trim(), 'Hello card');
	});
	await open('print.md', 'reading');
	await check('PDF with embeds', async () => {
		const text = flat(await pdf());
		assert.match(text, /Before\..*The insulation is of wood fibre, at least 160 mm thick\..*After\./);
		assert.match(text, /0\.25 \(par défaut\) \/ 0\.30 m/);
		assert.match(text, /Variant: Cork \(selected\) Cork text\. Variant: Wool \(not selected\) Wool text\./);
		assert.doesNotMatch(text, /Same note|Thermal conductivity|Hot work|\{(?:choice|fill)#|:::/);
	});

	await open('own.md', 'live');
	await check('the notation still opens after a drag', async () => {
		await cursor('Between');
		const line = page.locator('.workspace-leaf.mod-active .cm-line', { hasText: 'Between' });
		await line.dispatchEvent('mousedown', { button: 0 });
		await line.dispatchEvent('dragend');
		await settle();
		await cursor('{ref#A}', 2);
		assert.equal(await page.locator('.workspace-leaf.mod-active .cm-line', { hasText: '{ref#A}' }).count(), 1);
	});
	await check('no error', () => assert.deepEqual(errors, []));
}
