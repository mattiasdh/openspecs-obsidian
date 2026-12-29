// SPDX-License-Identifier: MPL-2.0
// Copyright (c) 2026 Mattias D'Hooghe (architectesassoc+)
import assert from 'node:assert/strict';

/** What a line shows, by a word in it. */
const lineOf = (page, word) => page.evaluate((w) => [...document.querySelectorAll('.workspace-leaf.mod-active .cm-line')].map((l) => l.innerText.replace(/\u200b/g, '').trim()).find((t) => t.includes(w)) ?? null, word);

export default async function live({ page, open, cursor, text, bytes, errors, check, shot, settle, trackChanges }) {
	const before = { clause: bytes('clause.md'), italics: bytes('italics.md') };
	await open('clause.md', 'live');
	await cursor('- escaped');

	await check('decided constructs read as text', async () => {
		assert.match(await lineOf(page, 'The insulation'), /^The insulation is of wood fibre, at least 160 mm thick\./);
		assert.match(await lineOf(page, 'Thermal'), /Thermal conductivity ≤ 0,040 W\/\(m\.K\)/);
	});
	await shot('live');
	await check('the construct at the cursor shows as typed, the others stay', async () => {
		await cursor('{choice#c1', 4);
		assert.match(await lineOf(page, 'The insulation'), /\{choice#c1 sel=o2: .*\}, at least 160 mm thick/);
	});
	await check('a click on a drawn construct shows its source', async () => {
		await cursor('Hidden text');
		await page.locator('.cm-line .openspecs-fill', { hasText: '160 mm' }).click();
		await settle();
		assert.match(await lineOf(page, 'The insulation'), /wood fibre, at least \{fill#f1=160: thickness \| unit=mm\}/);
	});
	await check('rubric keys hide until the cursor is on the line', async () => {
		await cursor('Hidden text');
		assert.equal(await lineOf(page, 'Materials'), 'Materials');
		assert.match(await lineOf(page, 'Help'), /^Help\s*not printed$/);
		await cursor('## Materials', 5);
		assert.match(await lineOf(page, 'Materials'), /\{#materials\}/);
	});
	await check('variants and optional parts', async () => {
		await cursor('Hidden text');
		assert.equal(await lineOf(page, 'Variant: Wood'), 'Variant: Wood fibre (selected)');
		assert.equal(await lineOf(page, 'Variant: Mineral'), 'Variant: Mineral wool (not selected)');
		assert.equal(await lineOf(page, 'Optional'), 'Optional part (kept)');
		const seen = await page.evaluate(() => [...document.querySelectorAll('.cm-line.openspecs-in-part')].map((l) => [l.innerText.replace(/\u200b/g, '').trim(), l.classList.contains('openspecs-left')]));
		assert.ok(seen.some(([t, left]) => t.startsWith('Rolls or slabs') && left));
		assert.ok(seen.some(([t, left]) => t.startsWith('Slabs with tongue') && !left));
		assert.ok(seen.some(([t, left]) => t.startsWith('Tight paragraph') && !left));
		assert.ok(!seen.some(([t]) => t.includes(':::')));
		await cursor(':::variant#v2', 3);
		assert.match(await lineOf(page, 'variant#v2'), /^:::variant#v2 label="Wood fibre" sel$/);
	});
	await open('italics.md', 'live');
	await cursor('Panneaux');
	await check('the star of a default starts no italics', async () => {
		const style = (word) => page.evaluate((w) => {
			const walk = document.createTreeWalker(document.querySelector('.workspace-leaf.mod-active .cm-content'), NodeFilter.SHOW_TEXT);
			while (walk.nextNode()) if (walk.currentNode.data.includes(w)) return getComputedStyle(walk.currentNode.parentElement).fontStyle;
			return null;
		}, word);
		assert.equal(await style('conductivité thermique'), 'normal');
		assert.equal(await style('puis du texte'), 'normal');
		assert.equal(await style('vraiment'), 'italic');
		assert.match(await lineOf(page, 'conductivité'), /800 kg\/m³ \(D0\.9\) \(par défaut\) \/ 450 kg\/m³\. La .* 0\.25 \(par défaut\) \/ 0\.30 m/);
	});
	await shot('live-italics');
	await check('moving « sel » moves the grey', async () => {
		await cursor(' sel\n', 0, 4);
		await page.keyboard.press('Delete');
		await cursor('label="Liège"', 13);
		await page.keyboard.type(' sel');
		await settle();
		const left = await page.evaluate(() => [...document.querySelectorAll('.cm-line.openspecs-left')].map((l) => l.innerText).join('\n'));
		assert.match(left, /conductivité/);
		assert.doesNotMatch(left, /liège expansé/);
	});
	await check('typing a construct, character by character', async () => {
		await cursor('Un mot');
		for (const ch of '{choice#c8: o1=co') await page.keyboard.type(ch);
		assert.match(await lineOf(page, 'Un mot'), /vraiment/);
		assert.match(await lineOf(page, 'Un seul'), /droit/);
		await page.keyboard.type('rk}');
		await cursor('Panneaux');
		assert.match(await lineOf(page, 'Un mot'), /^cork\}?Un mot/);
	});
	await open('parts.md', 'live');
	await check('a part that never ends stays as typed', async () => {
		await cursor('Text under');
		assert.match(await lineOf(page, 'Never closed'), /^:::variant#v1 label="Never closed"$/);
		assert.match(await lineOf(page, 'before'), /^A before/);
	});
	if (trackChanges) {
		await open('clause.md', 'live');
		await cursor('Hidden text');
		await check('beside Track Changes', async () => assert.match(await lineOf(page, 'Added'), /^Added x … mm here/));
	}
	await open('clause.md', 'source');
	await check('source mode shows the file', async () => assert.equal(await page.locator('.workspace-leaf.mod-active .openspecs').count(), 0));
	await check('no file was changed but by typing, no error', async () => {
		assert.equal(await text(), before.clause);
		assert.equal(bytes('clause.md'), before.clause);
		assert.deepEqual(errors, []);
	});
	// Last: Obsidian itself lays a table out anew when one of its cells is clicked.
	await open('clause.md', 'live');
	await check('a table cell under the cursor shows no wrong option', async () => {
		await cursor('Hidden text');
		const cell = page.locator('.cm-table-widget td').last();
		await cell.scrollIntoViewIfNeeded();
		await cell.click();
		await settle();
		const seen = await cell.innerText();
		assert.ok(!/\bcork \\?\| o2=/.test(seen) || seen.includes('{choice#c2'), seen);
		await cursor('Hidden text');
	});
}
