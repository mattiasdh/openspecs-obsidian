// SPDX-License-Identifier: MPL-2.0
// Copyright (c) 2026 Mattias D'Hooghe (architectesassoc+)
//
// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

// Code and title of an article as the front matter has them. Not from the cache of Obsidian, which
// reads an unquoted 32.10 as a number; here every scalar is text as written (format 1.0, section 2).
import { splitFrontMatter } from 'openspecs-core/frontmatter';
import { META_SCHEMA } from 'openspecs-core/yaml/schema';
import { parse } from 'yaml';

export interface Title { code: string; title: string }

/** Null when the note has no heading: not an article of format 1.x, or without title. */
export function readTitle(text: string): Title | null {
	const { fm } = splitFrontMatter(text.replace(/\r\n?/g, '\n'));
	const yaml = /^\uFEFF?---[ \t]*\n([\s\S]*?)^---/m.exec(fm)?.[1];
	if (!yaml) return null;
	let meta: Record<string, unknown> | null;
	try {
		meta = parse(yaml, { ...META_SCHEMA, logLevel: 'error' }) as typeof meta;
	} catch {
		return null;
	}
	const scalar = (key: string): string => (typeof meta?.[key] === 'string' ? meta[key].trim() : '');
	const [major, title] = [scalar('spec_format').split('.')[0], scalar('title')];
	return major === '1' && title ? { code: scalar('code'), title } : null;
}
