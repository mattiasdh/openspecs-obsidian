// SPDX-License-Identifier: MPL-2.0
// Copyright (c) 2026 Mattias D'Hooghe (architectesassoc+)
//
// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

// What is shown in place of a construct or of the opening line of a part. It says what the article
// prints, with two differences: an open value also shows its question, and an open choice its options.
import { keysOf, methodLines } from 'openspecs-core/measure';
import type { ChoiceModel, FillModel, MeasureModel, PropModel } from 'openspecs-core/notation/constructs';
import type { OptionModel } from 'openspecs-core/notation/notation';
import { valueRuns } from 'openspecs-core/notation/script';
import { MEASURE_LABELS, NATURES, UNITS, type TableEntry } from 'openspecs-core/office';
import { formatNumber } from 'openspecs-core/render/format';
import type { ConstructSpan, Lang, PartSpan } from './locate';
import { WORDS } from './words';

/** `quiet`: a word of the plugin, not of the text. A `\n` is a line break. */
export interface Piece { text: string; script?: 'sub' | 'sup'; quiet?: true }
/** `open`: still to decide. `set`: decided. `info`: nothing to decide. `error`: malformed, shown as typed. */
export interface Shown { state: 'open' | 'set' | 'info' | 'error'; pieces: Piece[]; tip: string }

const ELLIPSIS = '…';
const OPS: Record<string, string> = { '<=': '≤', '>=': '≥', '&lt;=': '≤', '&gt;=': '≥' };

const value = (s: string): Piece[] => valueRuns(s).map((r): Piece => (r.kind ? { text: r.text, script: r.kind } : { text: r.text }));
const quiet = (text: string): Piece => ({ text, quiet: true });
const joined = (parts: Piece[][], sign: string): Piece[] => parts.filter((p) => p.length).flatMap((p, i) => (i ? [{ text: sign }, ...p] : p));

export const plain = (s: Pick<Shown, 'pieces'>): string => s.pieces.map((p) => p.text).join('');

const listed = (options: readonly OptionModel[], lang: Lang): Piece[] =>
	joined(options.map((o) => [...value(o.label), ...(o.isDefault ? [quiet(` (${WORDS[lang].default})`)] : [])]), ' / ');

/** The options that were selected, or all of them. */
function options(m: Pick<ChoiceModel | PropModel, 'sel' | 'options'>, lang: Lang): { pieces: Piece[]; open: boolean } {
	const on = m.options.filter((o) => m.sel?.includes(o.key));
	return on.length ? { pieces: joined(on.map((o) => value(o.label)), ', '), open: false } : { pieces: listed(m.options, lang), open: true };
}

/** A value with its unit; null or '' is still to fill in. */
function quantity(raw: string | null | undefined, attrs: ReadonlyMap<string, string>, lang: Lang): Piece[] {
	const unit = attrs.get('unit');
	const text = raw ? value(unit || attrs.get('type') === 'number' ? formatNumber(raw) : raw) : [quiet(ELLIPSIS)];
	if (!unit) return text;
	const code = lang === 'en' ? undefined : UNITS.find((u) => u.key === unit)?.[lang];
	return [...text, { text: ` ${code ?? unit}` }];
}

function choice(m: ChoiceModel, lang: Lang): Shown {
	const { pieces, open } = options(m, lang);
	return { state: open ? 'open' : 'set', pieces, tip: `${m.id}: ${plain({ pieces: listed(m.options, lang) })}` };
}

function fill(m: FillModel, lang: Lang): Shown {
	const amount = quantity(m.value, new Map(m.attrs), lang);
	const hint = value(m.hint);
	return { state: m.value ? 'set' : 'open', pieces: m.value ? amount : joined([hint, amount], ' '), tip: joined([[{ text: `${m.id}:` }], hint], ' ').map((p) => p.text).join('') };
}

function prop(m: PropModel, lang: Lang, named: boolean): Shown {
	const attrs = new Map(m.attrs);
	const op = attrs.get('op');
	const std = attrs.get('std');
	const raw = m.value ?? attrs.get('value');
	const listedOptions = m.options.length ? options(m, lang) : null;
	const open = listedOptions ? listedOptions.open : !raw && (m.fill || attrs.has('unit'));
	const decided = !open && (listedOptions !== null || (m.fill && !!raw));
	const amount = listedOptions ? listedOptions.pieces : raw || open ? quantity(raw, attrs, lang) : [];
	return {
		state: open ? 'open' : decided ? 'set' : 'info',
		pieces: joined([
			named ? value(m.name) : [],
			op && !listedOptions ? [{ text: OPS[op] ?? op }] : [],
			amount,
			std ? [{ text: `(${std})` }] : [],
		], ' '),
		tip: `${m.id}: ${plain({ pieces: value(m.name) })}`,
	};
}

/** The code of a table: French in a French note, else Dutch, as the export has it. */
const code = (table: readonly TableEntry[], key: string, lang: Lang): string => table.find((x) => x.key === key)?.[lang === 'fr' ? 'fr' : 'nl'] ?? key;

/** A line each for the unit, the method and the contract type, without what the measurement lacks. */
function measure(m: MeasureModel, lang: Lang): Shown {
	const { unit, nature } = keysOf(m);
	const lines: [keyof typeof MEASURE_LABELS, Piece[]][] = [
		['unit', unit ? [{ text: code(UNITS, unit, lang) }] : nature === 'PM' ? [{ text: '-' }] : []],
		['method', m.method ? joined(methodLines(m.method).map(value), '\n') : []],
		['nature', nature ? [{ text: code(NATURES, nature, lang) }] : []],
	];
	const mark = m.isDefault ? [quiet(` (${WORDS[lang].default})`)] : [];
	const shown = lines.filter(([, v]) => v.length).map(([name, v], i) => [quiet(`${MEASURE_LABELS[name][lang]}${lang === 'fr' ? ' : ' : ': '}`), ...v, ...(i ? [] : mark)]);
	return { state: 'info', pieces: shown.length ? joined(shown, '\n') : [{ text: m.id }], tip: m.id };
}

/** `all`: the constructs of the note, among which the definition of a property that is named again. */
export function showConstruct(c: ConstructSpan, all: readonly ConstructSpan[], lang: Lang): Shown {
	const k = c.construct;
	if (!k) return { state: 'error', pieces: [{ text: c.raw }], tip: c.error ?? '' };
	switch (k.type) {
		case 'choice': return choice(k.model, lang);
		case 'fill': return fill(k.model, lang);
		case 'prop': return prop(k.model, lang, true);
		case 'propref': {
			const { id } = k.model;
			const found = all.map((x) => x.construct).find((x) => x?.type === 'prop' && x.model.id === id);
			const shown = found?.type === 'prop' ? prop(found.model, lang, false) : null;
			return shown?.pieces.length ? shown : { state: 'info', pieces: [{ text: id }], tip: id };
		}
		case 'ref': return { state: 'info', pieces: [{ text: k.model.key }], tip: k.model.key };
		case 'measure': return measure(k.model, lang);
	}
}

/** The line that opens a variant or an optional part. */
export function showPart(p: PartSpan, lang: Lang): Shown {
	const w = WORDS[lang];
	const variant = p.kind === 'variant';
	const words = variant
		? { taken: w.variantTaken, left: w.variantLeft, open: w.variantOpen, proposed: w.default }
		: { taken: w.optionalTaken, left: w.optionalLeft, open: w.optionalOpen, proposed: w.default };
	const name = p.label ?? (variant ? p.id : null);
	return {
		state: p.state === 'open' || p.state === 'proposed' ? 'open' : 'set',
		pieces: [
			quiet(variant ? w.variant : w.optional),
			...(name ? [quiet(lang === 'fr' ? ' : ' : ': '), ...value(name)] : []),
			quiet(` (${words[p.state]})`),
		],
		tip: p.id,
	};
}
