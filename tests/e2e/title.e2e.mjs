// SPDX-License-Identifier: MPL-2.0
// Copyright (c) 2026 Mattias D'Hooghe (architectesassoc+)
// The heading of an article: code and title in the place of the name of the file.
import assert from 'node:assert/strict';

const HEADING = "32.10 Couverture: ardoises posées à l'été";

export default async function title({ page, open, cursor, pdf, bytes, errors, check, shot, settle }) {
	/** What stands on top of the note in the active leaf. */
	const top = () => page.evaluate(() => {
		const { view } = globalThis.app.workspace.activeLeaf;
		const box = view.contentEl.querySelector(view.getMode() === 'preview' ? ':scope > .markdown-reading-view' : ':scope > .markdown-source-view');
		const own = [...box.querySelectorAll('.openspecs-title')];
		const inline = box.querySelector('.inline-title');
		return { heading: own.map((e) => e.textContent).join(' + ') || null, inline: !!inline?.checkVisibility() && inline.textContent };
	});
	const comes = async (want) => {
		for (let i = 0; i < 30 && JSON.stringify(await top()) !== JSON.stringify(want); i += 1) await page.waitForTimeout(200);
		assert.deepEqual(await top(), want);
	};
	const ours = (heading = HEADING) => ({ heading, inline: false });
	const theirs = (name) => ({ heading: null, inline: name });
	const dark = (on) => page.evaluate((d) => {
		document.body.classList.toggle('theme-dark', d);
		document.body.classList.toggle('theme-light', !d);
	}, on);
	const before = bytes('title.md');

	for (const [mode, name] of [['live', 'Live Preview'], ['reading', 'reading view']]) {
		await open('title.md', mode);
		if (mode === 'live') await cursor('Ligne 1 ');
		await check(`${name}: code and title in the place of the file name`, async () => {
			await comes(ours());
			const look = await page.evaluate(() => {
				const el = [...document.querySelectorAll('.workspace-leaf.mod-active .openspecs-title')].find((e) => e.checkVisibility());
				const style = (e) => getComputedStyle(e);
				const inline = el.previousElementSibling;
				return { size: style(el).fontSize === style(inline).fontSize, weight: [style(el).fontWeight, style(el.firstChild).fontWeight], colour: style(el).color !== style(el.firstChild).color, left: el.getBoundingClientRect().left - el.parentElement.querySelector('.metadata-container').getBoundingClientRect().left, editable: el.isContentEditable, file: inline.textContent };
			});
			assert.ok(look.size && look.colour && look.weight[0] > look.weight[1], JSON.stringify(look));
			assert.ok(Math.abs(look.left) < 6 && !look.editable, JSON.stringify(look));
			assert.equal(look.file, 'title');
		});
		for (const theme of ['light', 'dark']) {
			await dark(theme === 'dark');
			await page.evaluate(() => {
				for (const e of document.querySelectorAll('.workspace-leaf.mod-active :is(.cm-scroller, .markdown-preview-view)')) e.scrollTop = 0;
			});
			await settle();
			await shot(`title-${mode}-${theme}`);
		}
		await dark(false);
		await check(`${name}: stays after scrolling there and back`, async () => {
			for (const y of [1e5, 0]) {
				await page.evaluate((to) => {
					for (const e of document.querySelectorAll('.workspace-leaf.mod-active :is(.cm-scroller, .markdown-preview-view)')) e.scrollTop = to;
				}, y);
				await settle();
			}
			await comes(ours());
		});
		await check(`${name}: shown with inline titles turned off`, async () => {
			await page.evaluate(() => { globalThis.app.vault.setConfig('showInlineTitle', false); });
			await settle();
			await comes(ours());
			await page.evaluate(() => { globalThis.app.vault.setConfig('showInlineTitle', true); });
		});
	}

	await open('title.md', 'source');
	await check('source mode shows the file only', () => comes(theirs('title')));
	await open('title.md', 'live');
	await check('back from source mode', () => comes(ours()));
	await check('a switch of mode by command', async () => {
		for (let i = 0; i < 2; i += 1) {
			await page.evaluate(() => { globalThis.app.commands.executeCommandById('markdown:toggle-preview'); });
			await settle();
			await comes(ours());
		}
	});

	await check('a note without spec_format keeps its own title', async () => {
		await open('print.md', 'live');
		await comes(theirs('print'));
		await open('print.md', 'reading');
		await comes(theirs('print'));
	});
	await check('another note in the same leaf', async () => {
		for (const mode of ['reading', 'live']) {
			await open('title.md', mode);
			await comes(ours());
			await open('clause.md', mode);
			await comes(ours('32.10 Pitched roof insulation'));
			await open('italics.md', mode);
			await comes(ours('31.12 Insulated panels'));
			await open('own.md', mode);
			await comes(theirs('own'));
		}
	});

	await open('title.md', 'source');
	await check('the title edited in the text', async () => {
		const edited = HEADING.replace('ardoises', 'tuiles');
		await cursor('ardoises posées', 0, 'ardoises'.length);
		await page.keyboard.type('tuiles');
		await open('title.md', 'live');
		await comes(ours(edited));
		await page.evaluate(() => { globalThis.app.commands.executeCommandById('markdown:toggle-preview'); });
		await settle();
		await comes(ours(edited));
		// a change while the note is read, as a sync makes one
		await page.evaluate(async () => {
			const { vault } = globalThis.app;
			const file = vault.getAbstractFileByPath('title.md');
			await vault.modify(file, (await vault.read(file)).replace('tuiles', 'ardoises'));
		});
		await comes(ours());
		assert.equal(bytes('title.md'), before);
	});

	await check('split panes and a popout window', async () => {
		await open('title.md', 'reading');
		await page.evaluate(async () => {
			const { workspace, vault } = globalThis.app;
			await workspace.getLeaf('split').openFile(vault.getAbstractFileByPath('clause.md'), { state: { mode: 'preview' } });
			await workspace.getLeaf('window').openFile(vault.getAbstractFileByPath('italics.md'), { state: { mode: 'source', source: false } });
		});
		const all = () => page.evaluate(() => globalThis.app.workspace.getLeavesOfType('markdown')
			.map(({ view }) => `${view.file.basename}: ${[...view.contentEl.querySelectorAll('.openspecs-title')].filter((e) => !e.closest('[style*="display: none"]')).map((e) => e.textContent)[0]}`).sort());
		const want = ['clause: 32.10 Pitched roof insulation', 'italics: 31.12 Insulated panels', `title: ${HEADING}`];
		for (let i = 0; i < 30 && JSON.stringify(await all()) !== JSON.stringify(want); i += 1) await page.waitForTimeout(200);
		assert.deepEqual(await all(), want);
	});
	await check('gone when the plugin is turned off, back when turned on', async () => {
		const count = () => page.evaluate(() => globalThis.app.workspace.getLeavesOfType('markdown')
			.map(({ view }) => view.containerEl.querySelectorAll('.openspecs-title').length + view.containerEl.matches('.openspecs-titled')));
		await page.evaluate(() => globalThis.app.plugins.disablePlugin('openspecs'));
		await settle();
		assert.deepEqual(await count(), [0, 0, 0]);
		await page.evaluate(() => globalThis.app.plugins.enablePlugin('openspecs'));
		await settle();
		assert.ok((await count()).every((n) => n > 1), String(await count()));
		await page.evaluate(() => {
			const { workspace } = globalThis.app;
			const [first, ...others] = workspace.getLeavesOfType('markdown');
			others.forEach((l) => l.detach());
			workspace.setActiveLeaf(first, { focus: true });
		});
		await settle();
		await open('title.md', 'reading');
		await page.evaluate(() => globalThis.app.plugins.disablePlugin('openspecs'));
		await comes(theirs('title'));
		await page.evaluate(() => globalThis.app.plugins.enablePlugin('openspecs'));
		await comes(ours());
	});

	await check('PDF starts with code and title, once', async () => {
		for (const fileName of [false, true]) {
			const text = (await pdf({ fileName })).replace(/\s+/g, ' ').trim();
			assert.ok(text.startsWith(`${HEADING} `), text.slice(0, 120));
			assert.equal(text.split('Couverture').length, 2);
			assert.doesNotMatch(text.slice(0, 200), /\btitle\b/);
		}
		await open('print.md', 'reading');
		const text = (await pdf({ fileName: true })).replace(/\s+/g, ' ').trim();
		assert.match(text, /^print Before\./);
		assert.doesNotMatch(text, /Couverture|32\.10|31\.12/);
	});
	await check('no error, and no file written', () => {
		assert.deepEqual(errors, []);
		assert.equal(bytes('title.md'), before);
	});
}
