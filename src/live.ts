// SPDX-License-Identifier: MPL-2.0
// Copyright (c) 2026 Mattias D'Hooghe (architectesassoc+)
//
// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

// Live Preview: the notation is drawn over the text; what the cursor touches shows as typed.
import { syntaxTree } from '@codemirror/language';
import { type EditorSelection, StateEffect, StateField, type EditorState, type Extension, type Range as Placed } from '@codemirror/state';
import { Decoration, EditorView, WidgetType, type DecorationSet } from '@codemirror/view';
import { editorLivePreviewField } from 'obsidian';
import { showConstruct, showPart, type Shown } from './display';
import { constructClass, element } from './dom';
import { locate, type ConstructSpan, type Located, type Range } from './locate';
import { WORDS } from './words';

class Drawn extends WidgetType {
	private readonly key: string;

	constructor(private readonly shown: Shown, private readonly cls: string) {
		super();
		this.key = JSON.stringify([shown, cls]);
	}

	override eq(other: Drawn): boolean {
		return other.key === this.key;
	}

	/** A click goes to the editor: the cursor lands there and the source shows. */
	override ignoreEvent(): boolean {
		return false;
	}

	override toDOM(view: EditorView): HTMLElement {
		return element(view.dom.ownerDocument, this.shown, this.cls);
	}
}

const HIDDEN = Decoration.replace({});
const UPRIGHT = Decoration.mark({ class: 'openspecs-upright' });
const drawn = (shown: Shown, cls: string): Decoration => Decoration.replace({ widget: new Drawn(shown, cls) });

const touched = (selection: EditorSelection, r: Range): boolean => selection.ranges.some((s) => s.from <= r.to && s.to >= r.from);

/** The lines without a blank one between them, around `r`. */
function paragraph({ doc }: EditorState, r: Range): Range {
	let first = doc.lineAt(r.from).number;
	let last = doc.lineAt(r.to).number;
	while (first > 1 && doc.line(first - 1).text.trim()) first -= 1;
	while (last < doc.lines && doc.line(last + 1).text.trim()) last += 1;
	return { from: doc.line(first).from, to: doc.line(last).to };
}

/**
 * Text that stands in italics or bold because of a `*` or `_` inside a construct (the star of a
 * default option): the parts outside the constructs, to be set upright.
 */
function stray(state: EditorState, constructs: readonly ConstructSpan[]): Range[] {
	const out: Range[] = [];
	let done = -1;
	for (const c of constructs) {
		if (c.from < done || !/[*_]/.test(c.raw)) continue;
		const area = paragraph(state, c);
		done = area.to;
		for (const kind of ['em', 'strong']) {
			const signs: (Range & { inside: boolean })[] = [];
			const styled: Range[] = [];
			syntaxTree(state).iterate({
				...area,
				enter: ({ name, from, to }) => {
					const names = name.split('_');
					const inside = constructs.some((x) => x.from <= from && x.to >= to);
					if (names.includes(`formatting-${kind}`)) signs.push({ from, to, inside });
					else if (names.includes(kind) && !inside) styled.push({ from, to });
				},
			});
			for (let i = 0; i < signs.length; i += 2) {
				const open = signs[i]!;
				const close = signs[i + 1];
				if (!open.inside && !close?.inside) continue;
				const end = close?.from ?? area.to;
				out.push(...styled.filter((s) => s.from >= open.to && s.to <= end));
			}
		}
	}
	return out;
}

function decorations(state: EditorState, located: Located): DecorationSet {
	if (!state.field(editorLivePreviewField, false)) return Decoration.none;
	const { doc, selection } = state;
	const { lang, constructs, parts, rubrics } = located;
	const out: Placed<Decoration>[] = [];

	for (const c of constructs) {
		if (!touched(selection, c)) out.push(drawn(showConstruct(c, constructs, lang), constructClass(c.raw)).range(c.from, c.to));
	}
	for (const { from, to } of stray(state, constructs)) if (from < to) out.push(UPRIGHT.range(from, to));

	for (const r of rubrics) {
		if (touched(selection, r.heading)) continue;
		const mark: Shown = { state: 'info', pieces: [{ text: WORDS[lang].noprint }], tip: '' };
		out.push((r.noprint ? drawn(mark, 'openspecs-noprint') : HIDDEN).range(r.attribute.from, r.attribute.to));
	}

	for (const p of parts) {
		if (!p.close) continue;
		const line = Decoration.line({ class: p.state === 'left' ? 'openspecs-in-part openspecs-left' : 'openspecs-in-part' });
		for (let n = doc.lineAt(p.open.from).number; n <= doc.lineAt(p.close.to).number; n += 1) out.push(line.range(doc.line(n).from));
		if (!touched(selection, p.open)) out.push(drawn(showPart(p, lang), 'openspecs-part').range(p.open.from, p.open.to));
		if (!touched(selection, p.close)) out.push(HIDDEN.range(p.close.from, p.close.to));
	}
	return Decoration.set(out, true);
}

/** The mouse button goes down in an editor, or is released. */
const pressing = StateEffect.define<boolean>();

/** A field, not a view plugin: only a field may replace text over a line end. */
export function liveExtension(): Extension {
	// While the mouse selects, nothing is redrawn, as Obsidian and Track Changes do (the idea is
	// theirs, see NOTICE.md): the text would move under the pointer.
	const field = StateField.define<{ located: Located; set: DecorationSet; pressed: boolean }>({
		create: (state) => {
			const located = locate(state.doc.toString());
			return { located, set: decorations(state, located), pressed: false };
		},
		update: (was, tr) => {
			const { state, startState } = tr;
			const pressed = tr.effects.findLast((e) => e.is(pressing))?.value ?? was.pressed;
			if (tr.docChanged) {
				const located = locate(state.doc.toString());
				return { located, set: decorations(state, located), pressed };
			}
			const other = state.field(editorLivePreviewField, false) !== startState.field(editorLivePreviewField, false) || syntaxTree(state) !== syntaxTree(startState)
				|| (was.pressed && !pressed);
			if (!other && (pressed || state.selection.eq(startState.selection))) return pressed === was.pressed ? was : { ...was, pressed };
			return { located: was.located, set: decorations(state, was.located), pressed };
		},
		provide: (f) => EditorView.decorations.from(f, (v) => v.set),
	});
	const mouse = EditorView.domEventHandlers({
		mousedown: (event, view) => {
			if (event.button !== 0) return;
			view.dispatch({ effects: pressing.of(true) });
			const { ownerDocument } = view.dom;
			const listening = new AbortController();
			const release = (): void => {
				listening.abort();
				view.dispatch({ effects: pressing.of(false) });
			};
			// dragging text ends without « mouseup », and leaving the window without either
			for (const type of ['mouseup', 'dragend', 'drop']) ownerDocument.addEventListener(type, release, { capture: true, signal: listening.signal });
			ownerDocument.defaultView?.addEventListener('blur', release, { signal: listening.signal });
		},
	});
	return [field, mouse];
}
