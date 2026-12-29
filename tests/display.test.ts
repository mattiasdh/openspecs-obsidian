// SPDX-License-Identifier: MPL-2.0
// Copyright (c) 2026 Mattias D'Hooghe (architectesassoc+)
import { expect, test } from 'vitest';
import { plain, showConstruct, showPart } from '../src/display';
import { locate, type Lang } from '../src/locate';

const shown = (raw: string, lang: Lang = 'en') => { const l = locate(raw); return showConstruct(l.constructs[0]!, l.constructs, lang); };
test.each([
	['{choice#c1: o1=cork | o2=wood fibre*}', 'open', 'cork / wood fibre (default)'],
	['{choice#c1 sel=o2: o1=cork | o2=wood fibre*}', 'set', 'wood fibre'],
	['{choice#c1 multi sel=o1,o2: o1=cork | o2=wood}', 'set', 'cork, wood'],
	['{choice#c1 sel=: o1=cork | o2=wood}', 'open', 'cork / wood'],
	['{choice#c1: o1=0.25*}', 'open', '0.25 (default)'],
	['{fill#f1: thickness | unit=mm}', 'open', 'thickness … mm'],
	['{fill#f1=1000.5: thickness | unit=mm}', 'set', '1.000,5 mm'],
	['{prop#p1: Thermal conductivity | op=<= | value=0.040 | unit=W/(m.K)}', 'info', 'Thermal conductivity ≤ 0,040 W/(m.K)'],
	['{prop#p2: Reaction to fire | std=EN 13501-1 | o1=A1 | o2=B-s1,d0}', 'open', 'Reaction to fire A1 / B-s1,d0 (EN 13501-1)'],
	['{prop#p3: Thickness | unit=mm | fill}', 'open', 'Thickness … mm'],
	['{prop#p3=20: Thickness | unit=mm | fill}', 'set', 'Thickness 20 mm'],
	['{prop#p9}', 'info', 'p9'],
	['{ref#EN-13171}', 'info', 'EN-13171'],
	['{measure#m1: Net area insulated | unit=m2 | nature=QF | default}', 'info', 'Unit: m² (default)\nMethod: Net area insulated\nContract type: FH'],
	['{measure#m1: | nature=PM}', 'info', 'Unit: -\nContract type: PM'],
	['{choice#c1: cork}', 'error', '{choice#c1: cork}'],
])('%s', (raw, state, text) => { expect(shown(raw).state).toBe(state); expect(plain(shown(raw))).toBe(text); });
test('units in the language of the note', () => {
	expect(plain(shown('{fill#f1=12: surface | unit=m2}', 'fr'))).toBe('12 m²');
	expect(plain(shown('{measure#m1: | unit=m2 | nature=QF}', 'fr'))).toBe('Unité de mesure : m²\nNature du marché : QF');
});
test('tip of a decided choice names every option', () => expect(shown('{choice#c1 sel=o2: o1=cork | o2=wood*}').tip).toBe('c1: cork / wood (default)'));
test('scripts', () => expect(shown('{choice#c1 sel=o1: o1=B<sub>fl</sub>}').pieces).toEqual([{ text: 'B' }, { text: 'fl', script: 'sub' }]));
test('a property that is named again shows its value, as it prints', () => {
	const l = locate('{prop#p1: Density | value=140}\n\n{prop#p1}');
	expect(plain(showConstruct(l.constructs[1]!, l.constructs, 'en'))).toBe('140');
});
test('part headers', () => {
	const head = (raw: string, lang: Lang) => plain(showPart(locate(`${raw}\n\nx\n\n:::\n`).parts[0]!, lang));
	expect(head(':::variant#v1 label="Liège" default', 'fr')).toBe('Variante : Liège (par défaut)');
	expect(head(':::variant#v1 sel', 'nl')).toBe('Variant: v1 (gekozen)');
	expect(head(':::optional#x1', 'en')).toBe('Optional part (to decide)');
});
