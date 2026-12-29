// SPDX-License-Identifier: MPL-2.0
// Copyright (c) 2026 Mattias D'Hooghe (architectesassoc+)
//
// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

// Reading view, PDF export, and what Obsidian renders inside Live Preview (table cells, callouts).
// A section with notation is rendered once more from Markdown with placeholders (rewrite.ts).
import { MarkdownRenderChild, MarkdownRenderer, MarkdownView, TFile, debounce, parseLinktext, resolveSubpath, type MarkdownPostProcessorContext, type Plugin } from 'obsidian';
import { showConstruct, showPart } from './display';
import { constructClass, element } from './dom';
import { headingElement } from './heading';
import { locate, type Located, type PartSpan, type Range } from './locate';
import { linesAt, partAt, rewrite, SLOT, type Slot } from './rewrite';
import { readTitle } from './title';
import { findTyped } from './typed';
import { WORDS } from './words';

function textNodes(root: Node): Text[] {
	const walk = root.ownerDocument!.createTreeWalker(root, NodeFilter.SHOW_TEXT);
	const out: Text[] = [];
	while (walk.nextNode()) out.push(walk.currentNode as Text);
	return out;
}

function drawnSlot(doc: Document, slot: Slot, located: Located): Node {
	switch (slot.kind) {
		case 'construct': return element(doc, showConstruct(slot.span, located.constructs, located.lang), constructClass(slot.span.raw));
		case 'open': return element(doc, showPart(slot.part, located.lang), 'openspecs-part');
		case 'close': return doc.createTextNode('');
		case 'noprint': return element(doc, { state: 'info', pieces: [{ text: WORDS[located.lang].noprint }], tip: '' }, 'openspecs-noprint');
	}
}

/** Obsidian draws a section again in the same element: the classes of before go. */
const inPart = (el: Element, part: PartSpan | null): void => {
	el.classList.toggle('openspecs-in-part', !!part);
	el.classList.toggle('openspecs-left', part?.state === 'left');
};

/** Puts what is shown in place of the placeholders under `root`, whose first child stands in `part`. */
export function fillSlots(root: HTMLElement, slots: readonly Slot[], located: Located, part: PartSpan | null): void {
	const doc = root.ownerDocument;
	let now = part;
	for (const child of Array.from(root.children)) {
		let ends = false;
		for (const node of textNodes(child)) {
			const pieces = node.data.split(SLOT);
			if (pieces.length < 2) continue;
			node.replaceWith(...pieces.map((piece, i) => {
				const slot = i % 2 ? slots[Number(piece)] : undefined;
				if (slot?.kind === 'open') now = slot.part;
				if (slot?.kind === 'close') ends = true;
				return slot ? drawnSlot(doc, slot, located) : doc.createTextNode(piece);
			}));
		}
		for (const h of [child, ...Array.from(child.querySelectorAll('[data-heading]'))]) {
			const title = h.getAttribute('data-heading');
			if (title && SLOT.test(title)) h.setAttribute('data-heading', title.replace(SLOT, ''));
		}
		inPart(child, now);
		if (ends) {
			child.classList.add('openspecs-close');
			now = null;
		}
	}
}

/** Draws the constructs that Obsidian has shown as text, where they can be told apart. */
function drawTyped(root: HTMLElement, located: Located): void {
	for (const node of textNodes(root)) {
		if (node.parentElement?.closest('code, pre, .openspecs')) continue;
		for (const { at, length, span } of findTyped(node.data, located.constructs).reverse()) {
			node.splitText(at + length);
			node.splitText(at).replaceWith(drawnSlot(root.ownerDocument, { kind: 'construct', span }, located));
		}
	}
}

/** Obsidian's own parts of a list item: what folds it, its bullet, its task box. */
const FOLDS = '.collapse-indicator, .list-bullet';
const taskBox = (li: Element): Element | null => li.querySelector(':scope > .task-list-item-checkbox, :scope > p > .task-list-item-checkbox');

/** Moves what belongs to Obsidian from the first rendering `was` into the second one, so that it keeps working. */
function carryOver(was: HTMLElement, into: HTMLElement): void {
	const pairs = (selector: string): [Element, Element][] => {
		const [a, b] = [was, into].map((x) => Array.from(x.querySelectorAll(selector))) as [Element[], Element[]];
		return a.length === b.length ? a.map((x, i) => [x, b[i]!]) : [];
	};
	// the footnotes are those of the note: their numbers and links come from the first rendering
	into.querySelectorAll('.footnotes').forEach((x) => x.remove());
	for (const [a, b] of pairs('.footnote-ref')) b.replaceWith(a);
	for (const [a, b] of pairs('ul, ol')) b.className = a.className;
	for (const [a, b] of pairs('li')) {
		for (const { name, value } of Array.from(a.attributes)) b.setAttribute(name, value);
		b.prepend(...Array.from(a.children).filter((x) => x.matches(FOLDS)));
		const [box, copy] = [taskBox(a), taskBox(b)];
		if (box && copy) copy.replaceWith(box);
	}
}

/** What else of the note the text of a section needs: the addresses of its links and a stand-in for its footnotes. */
function definitions(text: string, markdown: string): string {
	const links = text.match(/^ {0,3}\[(?!\^)[^\]\n]+\]:[^\n]*$/gm) ?? [];
	const notes = new Set(Array.from(markdown.matchAll(/\[\^([^\]\s]+)\](?!:)/g), (m) => `[^${m[1]}]: .`));
	const all = [...(markdown.includes('][') || markdown.includes(']') ? links : []), ...notes].filter((d) => !markdown.includes(d));
	return all.length ? `\n\n${all.join('\n')}` : '';
}

export function registerReading(plugin: Plugin): void {
	const { app } = plugin;
	const recent = new Map<string, Located>();
	const located = (text: string): Located => {
		const l = recent.get(text) ?? locate(text);
		recent.delete(text);
		recent.set(text, l);
		if (recent.size > 8) recent.delete(recent.keys().next().value!);
		return l;
	};

	/** What a section shows of other sections: which variants are selected, and the properties, and the language. By file, as last drawn. */
	const drawn = new Map<string, string>();
	const signature = (l: Located): string => JSON.stringify([l.lang, !l.constructs.length, l.parts.map((p) => [p.kind, p.id, p.state]), l.constructs.filter((c) => c.construct?.type === 'prop').map((c) => c.raw)]);

	const outdated = new Set<string>();
	const redraw = debounce(() => {
		for (const leaf of app.workspace.getLeavesOfType('markdown')) {
			const { view } = leaf;
			if (view instanceof MarkdownView && outdated.has(view.file?.path ?? '') && view.getMode() === 'preview') view.previewMode.rerender(true);
		}
		outdated.clear();
	}, 200, true);
	/** Obsidian draws only the sections that changed: when another variant is selected, the others follow here. */
	const compare = (path: string, l: Located): void => {
		const [was, now] = [drawn.get(path), signature(l)];
		drawn.set(path, now);
		if (was === undefined || was === now) return;
		outdated.add(path);
		redraw();
	};
	/** Whether `text` is all of the note as it is open now: an embed has the path of the note and only a part of its text. */
	const isWhole = (path: string, text: string): boolean => app.workspace.getLeavesOfType('markdown')
		.some(({ view }) => view instanceof MarkdownView && view.file?.path === path && view.getViewData() === text);

	/** Renders `range` of the text into `el`. */
	const render = async (el: HTMLElement, ctx: MarkdownPostProcessorContext, text: string, l: Located, range: Range, part: PartSpan | null): Promise<void> => {
		const { markdown, slots } = rewrite(text, l, range);
		const same = markdown === text.slice(range.from, range.to);
		inPart(el, same ? part : null);
		if (same) return;
		const child = new MarkdownRenderChild(el);
		ctx.addChild(child);
		const into = el.ownerDocument.createElement('div');
		const whole = range.from === 0 && range.to === text.length;
		await MarkdownRenderer.render(app, whole ? markdown : markdown + definitions(text, markdown), into, ctx.sourcePath, child);
		if (!whole) carryOver(el, into);
		fillSlots(into, slots, l, part);
		const [title, drawnTitle] = [el, into].map((x) => (x.children.length === 1 ? x.querySelector(':scope > :is(h1, h2, h3, h4, h5, h6)') : null));
		if (title && drawnTitle) {
			// the element of a title stays: Obsidian folds and finds the section by it
			title.replaceChildren(...Array.from(title.children).filter((x) => x.matches(FOLDS)), ...Array.from(drawnTitle.childNodes));
			inPart(el, part);
			return;
		}
		// the name of the note, on top of a PDF when asked for
		el.replaceChildren(...(whole ? Array.from(el.querySelectorAll(':scope > h1')) : []), ...Array.from(into.childNodes));
	};

	const onDisk = async (path: string): Promise<string | null> => {
		const file = app.vault.getAbstractFileByPath(path);
		return file instanceof TFile ? app.vault.cachedRead(file) : null;
	};
	const textOf = async (path: string): Promise<string | null> => {
		for (const leaf of app.workspace.getLeavesOfType('markdown')) {
			if (leaf.view instanceof MarkdownView && leaf.view.file?.path === path) return leaf.view.editor.getValue();
		}
		return onDisk(path);
	};

	/** The PDF export and the embeds in it come in one piece: which piece of the text, null when it is something else. */
	const pieceOf = (el: HTMLElement, path: string, text: string): Range | null => {
		const all = { from: 0, to: text.length };
		if (el.parentElement?.classList.contains('print')) return all;
		const src = el.parentElement?.classList.contains('markdown-embed-content') && el.closest('.internal-embed')?.getAttribute('src');
		if (!src) return null;
		const { subpath } = parseLinktext(src);
		if (!subpath) return all;
		const file = app.vault.getAbstractFileByPath(path);
		const cache = file instanceof TFile ? app.metadataCache.getFileCache(file) : null;
		const found = cache && resolveSubpath(cache, subpath);
		// for a place that is not there Obsidian shows the whole note
		return found ? { from: found.start.offset, to: found.end?.offset ?? text.length } : all;
	};

	plugin.registerMarkdownPostProcessor(async (el, ctx) => {
		const info = ctx.getSectionInfo(el);
		if (info) {
			const text = info.text.replace(/\r\n?/g, '\n');
			const l = located(text);
			if (isWhole(ctx.sourcePath, info.text)) compare(ctx.sourcePath, l);
			if (el.querySelector('.footnotes')) return drawTyped(el, l);
			return render(el, ctx, text, l, linesAt(text, { start: info.lineStart, end: info.lineEnd }), partAt(l, text, info.lineStart));
		}
		if (el.classList.contains('markdown-preview-view')) {
			const text = await onDisk(ctx.sourcePath);
			const piece = text === null ? null : pieceOf(el, ctx.sourcePath, text);
			if (text !== null && piece) {
				const lf = (s: string): string => s.replace(/\r\n?/g, '\n');
				const [all, before] = [lf(text), lf(text.slice(0, piece.from)).length];
				const l = located(all);
				const range = { from: before, to: before + lf(text.slice(piece.from, piece.to)).length };
				const print = el.parentElement?.classList.contains('print');
				// the name of the file, on top of a PDF when asked for: the only title that is not in a section
				const name = el.querySelector(':scope > h1');
				await render(el, ctx, all, l, range, partAt(l, all, all.slice(0, before).split('\n').length - 1));
				const title = print ? readTitle(all) : null;
				if (title) {
					name?.remove();
					el.prepend(headingElement(el.ownerDocument, 'h1', title));
				}
				return;
			}
		}
		if (!el.textContent?.includes('{')) return;
		const text = (await textOf(ctx.sourcePath))?.replace(/\r\n?/g, '\n');
		if (text) drawTyped(el, located(text));
	});

	plugin.registerEvent(app.metadataCache.on('changed', (file, data) => {
		if (drawn.has(file.path)) compare(file.path, located(data.replace(/\r\n?/g, '\n')));
	}));
}
