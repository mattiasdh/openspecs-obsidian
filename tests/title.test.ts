// SPDX-License-Identifier: MPL-2.0
// Copyright (c) 2026 Mattias D'Hooghe (architectesassoc+)
import { expect, test } from 'vitest';
import { readTitle } from '../src/title';

const note = (...lines: string[]) => ['---', ...lines, '---', '', 'Text.', ''].join('\n');
const spec = 'spec_format: "1.0"';

test('code and title as written', () => {
	expect(readTitle(note(spec, 'code: 32.10', 'title: Toiture inclinée'))).toEqual({ code: '32.10', title: 'Toiture inclinée' });
	expect(readTitle(note(spec, 'code: "31.12.1c"', "title: 'L''étanchéité: à côté'"))).toEqual({ code: '31.12.1c', title: "L'étanchéité: à côté" });
	expect(readTitle(note('spec_format: 1.1', 'code: 01.10', 'title: "Portes : \\"bois\\""'))).toEqual({ code: '01.10', title: 'Portes : "bois"' });
	expect(readTitle(note(spec, 'title: yes'))).toEqual({ code: '', title: 'yes' });
});
test('a title over two lines, and CRLF', () => {
	expect(readTitle(note(spec, 'code: "3"', 'title: Formes de pente en béton', '  léger'))?.title).toBe('Formes de pente en béton léger');
	expect(readTitle(note(spec, 'code: "3"', 'title: Toiture').replace(/\n/g, '\r\n'))).toEqual({ code: '3', title: 'Toiture' });
});
test('no heading', () => {
	for (const t of [
		'Text.', note('title: A', 'code: "1"'), note('spec_format: "2.0"', 'title: A'), note(spec, 'code: "1"'), note(spec, 'title:'),
		note(spec, 'title: ""'), note(spec, 'title: [a]'), note(spec, 'title: a: b'), `Text.\n\n${note(spec, 'title: A')}`,
	]) expect(readTitle(t), t).toBeNull();
});
