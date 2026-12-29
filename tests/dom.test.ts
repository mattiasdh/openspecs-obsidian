// SPDX-License-Identifier: MPL-2.0
// Copyright (c) 2026 Mattias D'Hooghe (architectesassoc+)
// @vitest-environment jsdom
import { expect, test } from 'vitest';
import { showConstruct } from '../src/display';
import { constructClass, element } from '../src/dom';
import { locate } from '../src/locate';

const html = (raw: string) => { const l = locate(raw); return element(document, showConstruct(l.constructs[0]!, l.constructs, 'en'), constructClass(raw)); };
test('scripts, line breaks, state and tip', () => {
	expect(html('{choice#c1 sel=o1: o1=B<sub>fl</sub>}').outerHTML).toBe('<span class="openspecs openspecs-choice is-set" title="c1: Bfl">B<sub>fl</sub></span>');
	expect(html('{measure#m1: Area | unit=m2}').querySelectorAll('br')).toHaveLength(1);
});
test('a label never becomes markup', () => {
	const el = html('{choice#c1 sel=o1: o1=<img onerror=x>}');
	expect(el.querySelector('img')).toBeNull();
	expect(el.textContent).toBe('<img onerror=x>');
});
