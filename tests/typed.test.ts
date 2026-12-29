// SPDX-License-Identifier: MPL-2.0
// Copyright (c) 2026 Mattias D'Hooghe (architectesassoc+)
import { expect, test } from 'vitest';
import { locate } from '../src/locate';
import { findTyped } from '../src/typed';

const spans = (t: string) => locate(t).constructs;
test('exact text only', () => {
	expect(findTyped('a {choice#c1: o1=x | o2=y} b', spans('| h |\n|---|\n| a {choice#c1: o1=x \\| o2=y} b |'))).toMatchObject([{ at: 2, length: 24 }]);
	expect(findTyped('{choice#c1: o1=a|b} | o2=c}', spans('{choice#c1: o1=a\\|b\\} | o2=c}'))).toMatchObject([{ at: 0, length: 27 }]);
	expect(findTyped('{choice#c1: o1=x | o2=z}', spans('{choice#c1: o1=x | o2=y}'))).toEqual([]);
});
test('two in a row, and two that look the same but differ', () => {
	expect(findTyped('{ref#A}{ref#B}', spans('{ref#A} {ref#B} {ref#A}')).map((x) => x.at)).toEqual([0, 7]);
	expect(findTyped('{choice#c1: o1=a | o2=b}', spans('{choice#c1: o1=a \\| o2=b} {choice#c1: o1=a | o2=b}'))).toEqual([]);
});
