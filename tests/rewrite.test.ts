// SPDX-License-Identifier: MPL-2.0
// Copyright (c) 2026 Mattias D'Hooghe (architectesassoc+)
import { expect, test } from 'vitest';
import { locate } from '../src/locate';
import { linesAt, partAt, rewrite } from '../src/rewrite';

const all = (t: string) => rewrite(t, locate(t), { from: 0, to: t.length });
test('constructs become placeholders', () => expect(all('a {ref#A} b {ref#B}').markdown).toBe('a \uE0000\uE001 b \uE0001\uE001'));
test('fences stand alone, also without blank lines', () => expect(all(':::optional#x1\nText. ^b1\n:::').markdown).toBe('\uE0000\uE001\n\nText. ^b1\n\n\uE0001\uE001'));
test('fences that stand alone keep their lines', () => expect(all(':::optional#x1\n\nText.\n\n:::').markdown).toBe('\uE0000\uE001\n\nText.\n\n\uE0001\uE001'));
test('a rubric key goes', () => expect(all('## T {#t}').markdown).toBe('## T'));
test('a rubric that is not printed keeps a mark', () => expect(all('## T {#t .noprint}').markdown).toBe('## T\uE0000\uE001'));
test('a table keeps its cells', () => expect(all('| A |\n|---|\n| {choice#c1: o1=a \\| o2=b} |').markdown).toBe('| A |\n|---|\n| \uE0000\uE001 |'));
test('a note with that character is left alone', () => expect(all('\uE0000\uE001 {ref#A}')).toEqual({ markdown: '\uE0000\uE001 {ref#A}', slots: [] }));
test('a part that never ends is left alone', () => expect(all(':::variant#v1\n\nx').markdown).toBe(':::variant#v1\n\nx'));
test('lines and the part around them', () => {
	const t = 'a\n\n:::optional#x1\n\nb\n\n:::\n\nc';
	expect(t.slice(linesAt(t, { start: 2, end: 4 }).from, linesAt(t, { start: 2, end: 4 }).to)).toBe(':::optional#x1\n\nb');
	expect(linesAt(t, { start: 8, end: 8 })).toEqual({ from: t.length - 1, to: t.length });
	expect(linesAt(t, { start: 1, end: 1 })).toEqual({ from: 2, to: 2 });
	expect([0, 2, 4, 6, 8].map((n) => partAt(locate(t), t, n)?.id ?? null)).toEqual([null, 'x1', 'x1', 'x1', null]);
});
