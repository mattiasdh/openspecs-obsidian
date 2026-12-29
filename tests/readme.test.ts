// SPDX-License-Identifier: MPL-2.0
// Copyright (c) 2026 Mattias D'Hooghe (architectesassoc+)
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { plain, showConstruct } from '../src/display';
import { locate } from '../src/locate';

const rows = readFileSync(join(import.meta.dirname, '..', 'README.md'), 'utf8').split('\n')
	.map((l) => /^\| `(\{.*\})` \| (.*) \|$/.exec(l)).filter((m) => m !== null).map((m) => [m[1]!.replaceAll('\\|', '|'), m[2]!] as const);

test('the README holds the kinds of constructs', () => expect(rows.length).toBe(6));
test.each(rows)('README: %s', (raw, said) => {
	const l = locate(raw);
	const s = showConstruct(l.constructs[0]!, l.constructs, 'en');
	expect(s.state).not.toBe('error');
	if (!/ in grey$|three lines$/.test(said)) expect(plain(s)).toBe(said);
});
