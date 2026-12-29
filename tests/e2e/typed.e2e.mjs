// SPDX-License-Identifier: MPL-2.0
// Copyright (c) 2026 Mattias D'Hooghe (architectesassoc+)
// Where Obsidian renders without telling which lines: the PDF export, table cells and callouts in Live Preview.
import assert from 'node:assert/strict';

export default async function typed({ page, open, cursor, pdf, bytes, errors, check }) {
	const before = bytes('clause.md');
	await open('clause.md', 'live');
	await cursor('Hidden text');
	await check('a table cell and a callout in Live Preview', async () => {
		assert.equal(await page.locator('.cm-table-widget td').last().innerText(), 'cork / wood fibre');
		assert.match(await page.locator('.cm-callout').innerText(), /No flame within distance … m/);
	});
	await open('clause.md', 'reading');
	await check('PDF', async () => {
		const text = (await pdf()).replace(/[ \t]+/g, ' ');
		for (const want of ['The insulation is of wood fibre, at least 160 mm thick.', 'Variant: Wood fibre (selected)', 'cork / wood fibre', 'The note itself']) assert.ok(text.includes(want), `${want}\n--- in\n${text}`);
		assert.match(text, /Help ?not printed/);
		assert.doesNotMatch(text, /:::|\{#|[\uE000\uE001]/);
	});
	await open('italics.md', 'reading');
	await check('PDF of the note with stars', async () => assert.match((await pdf()).replace(/\s+/g, ' '), /0\.25 \(par défaut\) \/ 0\.30 m/));
	await check('no error, no file changed', async () => {
		assert.deepEqual(errors, []);
		assert.equal(bytes('clause.md'), before);
	});
}
