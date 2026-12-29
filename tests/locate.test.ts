// SPDX-License-Identifier: MPL-2.0
// Copyright (c) 2026 Mattias D'Hooghe (architectesassoc+)
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { locate, type Range } from '../src/locate';

const at = (t: string, r: Range) => t.slice(r.from, r.to);

test('constructs, in a list, a quote and a table', () => {
	const t = '- a {fill#f1: x | unit=mm} ^b1\n\n> [!note] T\n> {ref#EN-1}\n\n| A |\n|---|\n| {choice#c1: o1=a \\| o2=b} |\n';
	expect(locate(t).constructs.map((c) => at(t, c))).toEqual(['{fill#f1: x | unit=mm}', '{ref#EN-1}', '{choice#c1: o1=a \\| o2=b}']);
	expect(locate(t).constructs[2]!.construct).toMatchObject({ type: 'choice', model: { options: [{ label: 'a' }, { label: 'b' }] } });
});
test('a construct over two lines of a quote', () => {
	const t = '> a {choice#c1: o1=x |\n> o2=y} b\n';
	expect(locate(t).constructs[0]).toMatchObject({ from: 4, to: 30, construct: { model: { options: [{ label: 'x' }, { label: 'y' }] } } });
});
test('what is no notation gives nothing', () => {
	for (const t of ['`{choice#c1: o1=a}`', '\\{choice#c1: o1=a}', '%%{ref#A}%%', '```\n{ref#A}\n```', '{b}', ':::note\nx\n:::', '#### T {#id .c}', 'a {>>see {ref#A}<<} b'])
		expect(locate(t), t).toMatchObject({ constructs: [], parts: [], rubrics: [] });
});
test('unfinished notation keeps what stands before it', () => {
	const t = '{ref#A}\n\n{choice#c1: o1=co\n\nnext {ref#B}';
	expect(locate(t).constructs.map((c) => at(t, c))).toContain('{ref#A}');
	expect(locate('{ref#A}\n\n:::variant#v1\n\nx').constructs).toHaveLength(1);
});
test('a malformed construct has a reason', () => {
	expect(locate('{choice#c1: cork}').constructs[0]).toMatchObject({ construct: null, error: expect.any(String) });
});
test('states of parts', () => {
	const v = (a: string, b: string) => locate(`:::variant#v1${a}\n\nx\n\n:::\n\n:::variant#v2${b}\n\ny\n\n:::\n`).parts.map((p) => p.state);
	expect(v(' default', ' sel')).toEqual(['left', 'taken']);
	expect(v(' default', '')).toEqual(['proposed', 'open']);
	expect(v('', '')).toEqual(['open', 'open']);
	expect([' keep', ' drop', ''].map((f) => locate(`:::optional#x1${f}\n\nx\n\n:::\n`).parts[0]!.state)).toEqual(['taken', 'left', 'open']);
});
test('rubric key with the blank before it', () => {
	const t = '## Help {#help .noprint} ^b3\n';
	expect(at(t, locate(t).rubrics[0]!.attribute)).toBe(' {#help .noprint}');
	expect(locate(t).rubrics[0]!.noprint).toBe(true);
});
test('language, and another major version is left alone', () => {
	expect(locate('---\nlang: nl\n---\n\nx').lang).toBe('nl');
	expect(locate('---\nspec_format: "2.0"\n---\n\n{ref#A}').constructs).toEqual([]);
});

const CASES = join(import.meta.dirname, 'conformance');
const inputs = ['markdown', 'critic', 'measure', 'notation'].flatMap((f) => readdirSync(join(CASES, f), { withFileTypes: true }).filter((d) => d.isDirectory())
	.map((d) => [`${f}/${d.name}`, readFileSync(join(CASES, f, d.name, 'input.md'), 'utf8')] as const));
test('every offset is right in the shared cases', () => {
	expect(inputs.length).toBeGreaterThan(300);
	for (const [name, t] of inputs) {
		const l = locate(t);
		for (const c of l.constructs) expect(at(t, c), name).toMatch(/^\{(?:choice|fill|prop|ref|measure)#[\s\S]*\}$/);
		for (const p of l.parts) {
			expect(at(t, p.open), name).toMatch(new RegExp(`^:::${p.kind}#`));
			if (p.close) expect(at(t, p.close), name).toMatch(/^:::[ \t]*$/);
		}
		for (const r of l.rubrics) expect(at(t, r.attribute), name).toMatch(/^[ \t]+\{#[^{}]*\}$/);
	}
});
test('a construct in the title of a rubric is an error', () => {
	const text = '## Wall of {fill#f1=160: t | unit=mm} {#a}\n\n### {ref#C}\n\n#### {ref#D}\n\nThen {ref#B}.\n';
	const found = locate(text).constructs;
	expect(found.map((c) => [text.slice(c.from, c.to), c.construct?.type ?? null, c.error])).toEqual([
		['{fill#f1=160: t | unit=mm}', null, 'a title holds no construct'], ['{ref#C}', null, 'a title holds no construct'], ['{ref#D}', 'ref', null], ['{ref#B}', 'ref', null],
	]);
});
