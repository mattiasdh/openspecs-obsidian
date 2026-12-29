// SPDX-License-Identifier: MPL-2.0
// Copyright (c) 2026 Mattias D'Hooghe (architectesassoc+)
//
// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

// The heading of an article, code and title, where Obsidian shows the name of the file. The inline
// title of Obsidian is never touched (editing it renames the file): an element of our own stands
// after it, and CSS hides it.
import { MarkdownView, debounce, type Plugin } from 'obsidian';
import { readTitle, type Title } from './title';

export function headingElement(doc: Document, tag: 'div' | 'h1', { code, title }: Title): HTMLElement {
	const el = doc.createElement(tag);
	el.className = 'openspecs-title';
	if (code) {
		const span = el.appendChild(doc.createElement('span'));
		span.className = 'openspecs-code';
		span.textContent = code;
	}
	el.append(code ? ` ${title}` : title);
	return el;
}

/** Where the inline title of a view stands, in the editor or in reading view. */
const HOLDERS = [
	':scope > .markdown-source-view > .cm-editor > .cm-scroller > .cm-sizer',
	':scope > .markdown-reading-view > .markdown-preview-view > .markdown-preview-sizer > .mod-header',
];

function draw(view: MarkdownView, title: Title | null): void {
	view.containerEl.classList.toggle('openspecs-titled', !!title);
	for (const holder of HOLDERS.flatMap((s) => Array.from(view.contentEl.querySelectorAll(s)))) {
		const inline = holder.querySelector(':scope > .inline-title');
		const now = title && inline ? headingElement(holder.ownerDocument, 'div', title) : null;
		let kept = false;
		for (const was of Array.from(holder.querySelectorAll(':scope > .openspecs-title'))) {
			// Obsidian moves its inline title between the editor and reading view: ours does not stay behind
			if (now && !kept && was === inline!.nextElementSibling && was.innerHTML === now.innerHTML) kept = true;
			else was.remove();
		}
		if (now && !kept) inline!.after(now);
	}
}

export function registerHeading(plugin: Plugin): void {
	const { workspace, metadataCache } = plugin.app;
	const views = (): MarkdownView[] => workspace.getLeavesOfType('markdown').map((l) => l.view).filter((v) => v instanceof MarkdownView);
	const update = (): void => {
		for (const view of views()) {
			const { mode, source } = view.getState();
			draw(view, mode === 'source' && source ? null : readTitle(view.getViewData()));
		}
	};
	// once more a moment later: Obsidian may build the header, or build it anew, after its events
	const later = debounce(update, 100, true);
	const follow = (): void => {
		update();
		later();
	};
	plugin.registerEvent(metadataCache.on('changed', follow));
	for (const event of ['file-open', 'layout-change', 'active-leaf-change'] as const) plugin.registerEvent(workspace.on(event as 'layout-change', follow));
	plugin.registerMarkdownPostProcessor(() => {
		later();
	});
	workspace.onLayoutReady(follow);
	plugin.register(() => {
		later.cancel();
		for (const view of views()) draw(view, null);
	});
}
