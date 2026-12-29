// SPDX-License-Identifier: MPL-2.0
// Copyright (c) 2026 Mattias D'Hooghe (architectesassoc+)
//
// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

// The Markdown that reading view renders in place of a section: each construct and each line of a
// part is a placeholder, so that Obsidian never reads notation as Markdown (the star of a default
// option would start italics). Afterwards the placeholders are filled in.
import type { ConstructSpan, Located, PartSpan, Range } from './locate';

/** `noprint`: the mark beside the title of a rubric that is not printed. */
export type Slot = { kind: 'construct'; span: ConstructSpan } | { kind: 'open' | 'close'; part: PartSpan } | { kind: 'noprint' };
/** Slot n stands in `markdown` as OPEN n CLOSE. */
export interface Rewritten { markdown: string; slots: Slot[] }

const OPEN = '\uE000';
const CLOSE = '\uE001';
export const SLOT = /\uE000(\d+)\uE001/;

/** Offsets of the lines `start` to `end` (from 0, both included). */
export function linesAt(text: string, { start, end }: { start: number; end: number }): Range {
	let from = 0;
	for (let i = 0; i < start; i += 1) from = text.indexOf('\n', from) + 1;
	let to = from;
	for (let i = start; i <= end; i += 1) {
		const at = text.indexOf('\n', i === start ? from : to + 1);
		if (at < 0) return { from, to: text.length };
		to = at;
	}
	return { from, to };
}

export function rewrite(text: string, located: Located, { from, to }: Range): Rewritten {
	const source = text.slice(from, to);
	if (source.includes(OPEN)) return { markdown: source, slots: [] };
	const within = (r: Range): boolean => r.from >= from && r.to <= to;
	const slots: Slot[] = [];
	const edits: (Range & { by: string })[] = [];
	const slot = (s: Slot): string => `${OPEN}${slots.push(s) - 1}${CLOSE}`;

	const places: (Range & { slot: Slot })[] = [
		...located.constructs.map((span) => ({ from: span.from, to: span.to, slot: { kind: 'construct', span } as const })),
		...located.parts.flatMap((part) => (part.close
			? [{ ...part.open, slot: { kind: 'open', part } as const }, { ...part.close, slot: { kind: 'close', part } as const }] : [])),
	];
	for (const p of places.filter(within).sort((a, b) => a.from - b.from)) {
		let by = slot(p.slot);
		if (p.slot.kind !== 'construct') {
			// a paragraph of its own, also where the file has no blank line
			if (p.from > from && !/\n[ \t]*\n$/.test(text.slice(from, p.from))) by = `\n${by}`;
			if (p.to < to && !/^\n[ \t]*(?:\n|$)/.test(text.slice(p.to, to))) by = `${by}\n`;
		}
		edits.push({ from: p.from, to: p.to, by });
	}
	for (const { attribute, noprint } of located.rubrics) if (within(attribute)) edits.push({ ...attribute, by: noprint ? slot({ kind: 'noprint' }) : '' });

	let markdown = '';
	let at = from;
	for (const e of edits.sort((a, b) => a.from - b.from)) {
		markdown += text.slice(at, e.from) + e.by;
		at = e.to;
	}
	return { markdown: markdown + text.slice(at, to), slots };
}

/** The part that the line `line` (from 0) stands in, its first and last line included. */
export function partAt(located: Located, text: string, line: number): PartSpan | null {
	const at = linesAt(text, { start: line, end: line });
	return located.parts.find((p) => p.close && at.to >= p.open.from && at.from <= p.close.to) ?? null;
}
