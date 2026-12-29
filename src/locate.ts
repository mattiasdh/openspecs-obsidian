// SPDX-License-Identifier: MPL-2.0
// Copyright (c) 2026 Mattias D'Hooghe (architectesassoc+)
//
// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

// Where the notation of OpenSpecs stands in the text of a note: every construct, variant, optional part
// and rubric key, as offsets. The reader of the library cuts a text in pieces that follow each other,
// so the place of each is the sum of the lengths before it.
import { findCritic } from 'openspecs-core/critic';
import { splitFrontMatter } from 'openspecs-core/frontmatter';
import { isRawDiv, readTree, type Quote, type RawBlock, type RawDiv, type Rubric, type Source } from 'openspecs-core/model/blocks';
import { BETWEEN_VARIANTS, shownOf, variantGroups } from 'openspecs-core/model/variants';
import { parseConstruct, type Construct } from 'openspecs-core/notation/constructs';
import { cellText, constructSpans, tableCells } from 'openspecs-core/notation/scan';

export type Lang = 'fr' | 'nl' | 'en';
/** Offsets in the text that was given. */
export interface Range { from: number; to: number }
/** `raw`: as it stands in the file. `construct`: null when malformed, with the reason in `error`. */
export interface ConstructSpan extends Range { raw: string; construct: Construct | null; error: string | null }
/** `proposed`: a default variant while none of its group is selected. */
export type PartState = 'taken' | 'proposed' | 'open' | 'left';
export interface PartSpan { kind: 'variant' | 'optional'; id: string; label: string | null; state: PartState; open: Range; close: Range | null }
/** `attribute`: ` {#key}` with the blank before it. */
export interface RubricSpan { heading: Range; attribute: Range; noprint: boolean }
export interface Located { lang: Lang; constructs: ConstructSpan[]; parts: PartSpan[]; rubrics: RubricSpan[] }

const ATTRIBUTE = /[ \t]+\{#[^{}\n]*\}(?=[ \t]*(?:\^[A-Za-z0-9-]+[ \t]*)?(?:\n|$))/;
/** Kinds whose text holds constructs, a table apart. */
const TEXT: ReadonlySet<string> = new Set(['para', 'item', 'footnote', 'heading']);

const has = (d: RawDiv, flag: string): boolean => d.attrs.some(([k, v]) => k === flag && v === true);

/** The state of each variant and optional part among the pieces of one rubric. */
function states(items: readonly (RawBlock | RawDiv)[], out: Map<RawDiv, PartState>): void {
	const divs = items.filter(isRawDiv);
	for (const d of divs) if (d.kind === 'optional') out.set(d, has(d, 'drop') ? 'left' : has(d, 'keep') ? 'taken' : 'open');
	const groups = variantGroups(items, (i) => isRawDiv(i) && i.kind === 'variant', (i) => !isRawDiv(i) && BETWEEN_VARIANTS.has(i.kind)) as RawDiv[][];
	for (const group of groups) {
		const decided = group.some((d) => has(d, 'sel'));
		const shown = shownOf(group, has);
		for (const d of group) out.set(d, decided ? (shown.includes(d) ? 'taken' : 'left') : shown.includes(d) ? 'proposed' : 'open');
	}
}

/** `text`: a whole note, with LF line ends. */
export function locate(text: string): Located {
	const { fm } = splitFrontMatter(text);
	const lang = /^lang:[ \t]*['"]?(fr|nl)\b/m.exec(fm)?.[1] as Lang | undefined;
	const out: Located = { lang: lang ?? 'en', constructs: [], parts: [], rubrics: [] };
	if (!/\{|:::/.test(text)) return out;
	const major = /^spec_format:[ \t]*['"]?(\d+)/m.exec(fm)?.[1];
	if (major && major !== '1') return out;

	const tree = readTree(text);
	const inNote = text.includes('{>>') ? findCritic(text).filter((m) => m.kind === 'comment') : [];
	let at = tree.src.head?.length ?? 0;
	/** The place of the piece `s`, the next one. */
	const next = (s: Source): Range => {
		const from = at + s.gap.length + s.lead.length;
		at = from + s.rest.length;
		return { from, to: at };
	};

	const constructs = (s: string, base: number, table: boolean, inTitle = false): void => {
		for (const { start, end } of constructSpans(s)) {
			const span: ConstructSpan = { from: base + start, to: base + end, raw: s.slice(start, end), construct: null, error: null };
			if (inNote.some((m) => m.start < span.from && m.end > span.to)) continue;
			out.constructs.push(span);
			if (inTitle) {
				span.error = 'a title holds no construct';
				continue;
			}
			const line = span.raw.replace(/\n[ \t>]*/g, ' ');
			try {
				span.construct = parseConstruct(table ? cellText(line) : line);
			} catch (e) {
				span.error = e instanceof Error ? e.message : String(e);
			}
		}
	};

	const seen = new Set<Quote>();
	let open: Quote[] = [];
	/** Passes over the ids of the quotes that end before `b`, and the title lines of those it opens. */
	const quotes = (b: RawBlock | null): void => {
		for (const q of open.filter((x) => !b?.quote.includes(x)).reverse()) if (q.end) next(q.end);
		open = b ? [...b.quote] : [];
		for (const q of open) {
			if (seen.has(q)) continue;
			seen.add(q);
			if (q.src) next(q.src);
		}
	};
	const block = (b: RawBlock): void => {
		quotes(b);
		if (!b.src) return;
		const { from } = next(b.src);
		const { rest, head, body } = b.src;
		if (b.kind === 'table') {
			let row = from;
			for (const line of rest.slice(0, body).split('\n')) {
				for (const c of tableCells(line)) constructs(c.text, row + c.at, true);
				row += line.length + 1;
			}
		} else if (TEXT.has(b.kind)) constructs(rest.slice(head, body), from + head, false);
	};
	const rubric = (r: Rubric, src: Source): void => {
		const heading = next(src);
		const m = r.key ? ATTRIBUTE.exec(src.rest) : null;
		constructs(src.rest.slice(0, m?.index), heading.from, false, true);
		if (m) out.rubrics.push({ heading, attribute: { from: heading.from + m.index, to: heading.from + m.index + m[0].length }, noprint: r.classes.includes('noprint') });
	};

	const state = new Map<RawDiv, PartState>();
	for (const r of tree.rubrics) {
		if (r.src) rubric(r, r.src);
		states(r.items, state);
		for (const it of r.items) {
			if (!isRawDiv(it)) {
				block(it);
				continue;
			}
			quotes(null);
			const start = it.src ? next(it.src) : null;
			it.blocks.forEach(block);
			quotes(null);
			const close = it.end ? next(it.end) : null;
			const label = it.attrs.find(([k]) => k === 'label')?.[1];
			if (start) out.parts.push({ kind: it.kind, id: it.id, label: typeof label === 'string' ? label : null, state: state.get(it)!, open: start, close });
		}
		quotes(null);
	}
	return out;
}
