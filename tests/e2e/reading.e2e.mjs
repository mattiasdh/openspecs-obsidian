// SPDX-License-Identifier: MPL-2.0
// Copyright (c) 2026 Mattias D'Hooghe (architectesassoc+)
import assert from 'node:assert/strict';

const VIEW = '.workspace-leaf.mod-active .markdown-reading-view > .markdown-preview-view';

export default async function reading({ page, open, bytes, errors, check, shot, settle, trackChanges }) {
	const before = bytes('clause.md');
	const counts = () => page.evaluate((v) => ['li', 'td', '.callout', 'h2', 'h3', '.footnote-ref', 'input[type=checkbox]', 'a.external-link'].map((s) => document.querySelector(v).querySelectorAll(s).length), VIEW);
	const shown = () => page.evaluate((v) => document.querySelector(v).innerText.replace(/\u200b/g, ''), VIEW);

	await page.evaluate(() => globalThis.app.plugins.disablePlugin('openspecs'));
	await open('clause.md', 'reading');
	const plain = await counts();
	await page.evaluate(() => globalThis.app.plugins.enablePlugin('openspecs'));
	await open('italics.md', 'reading');
	await open('clause.md', 'reading');
	await settle();
	const text = await shown();
	await shot('reading');

	await check('every construct is drawn', async () => {
		for (const want of [
			'The insulation is of wood fibre, at least 160 mm thick.', 'Thermal conductivity ≤ 0,040 W/(m.K)', 'and EN-13171', 'Variant: Mineral wool (not selected)',
			'Variant: Wood fibre (selected)', 'Optional part (kept)', 'cork / wood fibre', 'No flame within distance … m.', 'Unit: m²', 'Method: Net area insulated', 'beside 12 and a link stay',
		]) assert.ok(text.includes(want), `${want}\n--- in\n${text}`);
		assert.match(text, /Help\s*not printed/);
		const rest = text.replace('{choice#x: no}', '').replace('{choice#code: o1=a}', '');
		assert.doesNotMatch(rest, /\{(?:choice|fill|prop|ref|measure)#|:::|\{#|[\uE000\uE001]/);
	});
	await check('lists, tables, callouts, headings, footnotes and tasks keep their number', async () => assert.deepEqual(await counts(), plain));
	await check('the footnote and the link lead where they led', async () => {
		assert.equal(await page.locator(`${VIEW} a.external-link`, { hasText: 'a link' }).getAttribute('href'), 'https://example.org');
		assert.equal((await page.locator(`${VIEW} .footnote-ref`).innerText()).replace(/[\s[\]]/g, ''), '1');
	});
	await check('parts have their line, the variant not selected is grey', async () => {
		const seen = await page.evaluate((v) => [...document.querySelectorAll(`${v} .openspecs-in-part`)].map((x) => [x.innerText.trim(), x.classList.contains('openspecs-left')]), VIEW);
		assert.ok(seen.some(([t, left]) => t.startsWith('Rolls or slabs') && left), JSON.stringify(seen));
		assert.ok(seen.some(([t, left]) => t.startsWith('Slabs with tongue') && !left));
		assert.ok(seen.some(([t, left]) => t.startsWith('Tight paragraph') && !left));
		assert.ok(!seen.some(([t]) => t.startsWith('Hot work') || t.startsWith('Layer')));
	});
	await check('a heading still folds', async () => {
		const h = page.locator(`${VIEW} h2`, { hasText: 'Materials' });
		await h.hover();
		await h.locator('.heading-collapse-indicator').click();
		await settle();
		assert.doesNotMatch(await shown(), /The insulation is of/);
		await h.locator('.heading-collapse-indicator').click();
		await settle();
		assert.match(await shown(), /The insulation is of wood fibre/);
	});
	if (trackChanges) await check('beside Track Changes', async () => assert.match(await shown(), /Added x … mm here/));

	await open('italics.md', 'reading');
	await check('the star of a default starts no italics', async () => {
		const em = await page.evaluate((v) => [...document.querySelectorAll(`${v} em`)].map((x) => x.textContent), VIEW);
		assert.deepEqual(em, ['vraiment']);
		assert.match(await shown(), /800 kg\/m³ \(D0\.9\) \(par défaut\) \/ 450 kg\/m³\. La .* 0\.25 \(par défaut\) \/ 0\.30 m/);
	});
	await shot('reading-italics');

	await open('embed.md', 'reading');
	await check('an embed of a block', async () => assert.match(await shown(), /The insulation is of wood fibre, at least 160 mm thick\./));

	await check('a selection moves the grey in the other pane', async () => {
		await open('italics.md', 'reading');
		await page.evaluate(async () => {
			const { app } = globalThis;
			const other = app.workspace.getLeaf('split');
			await other.setViewState({ type: 'markdown', state: { file: 'italics.md', mode: 'source', source: false }, active: true });
			const { editor } = other.view;
			const swap = editor.getValue().replace('bois" sel', 'bois"').replace('"Liège"', '"Liège" sel');
			editor.setValue(swap);
		});
		await page.waitForFunction(() => {
			const left = [...document.querySelectorAll('.markdown-preview-view .openspecs-left')].map((x) => x.innerText).join(' ');
			return left.includes('conductivité') && !left.includes('expansé');
		}, null, { timeout: 5000 });
	});
	await check('no error, no file changed', async () => {
		assert.deepEqual(errors, []);
		assert.equal(bytes('clause.md'), before);
	});
}
