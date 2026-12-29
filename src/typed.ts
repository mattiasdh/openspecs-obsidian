// SPDX-License-Identifier: MPL-2.0
// Copyright (c) 2026 Mattias D'Hooghe (architectesassoc+)
//
// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

// Finds constructs in text that Obsidian has rendered without telling where it comes from.
import type { ConstructSpan } from './locate';

/** What Obsidian shows for a construct that it reads as text: its source without the backslashes before punctuation. */
const asShown = (raw: string): string => raw.replace(/\\([!-/:-@[-`{-~])/g, '$1');

export interface Typed { at: number; length: number; span: ConstructSpan }

/** The constructs that stand in `shown` letter for letter, in order. Two constructs that look the same but differ are left out. */
export function findTyped(shown: string, spans: readonly ConstructSpan[]): Typed[] {
	const by = new Map<string, ConstructSpan | null>();
	for (const span of spans) {
		const text = asShown(span.raw);
		const same = by.get(text);
		by.set(text, same === undefined || (same && JSON.stringify(same.construct) === JSON.stringify(span.construct)) ? span : null);
	}
	const out: Typed[] = [];
	for (let i = shown.indexOf('{'); i >= 0; i = shown.indexOf('{', i + 1)) {
		const hit = [...by].filter(([text, span]) => span && shown.startsWith(text, i)).sort(([a], [b]) => b.length - a.length)[0];
		if (!hit) continue;
		out.push({ at: i, length: hit[0].length, span: hit[1]! });
		i += hit[0].length - 1;
	}
	return out;
}
