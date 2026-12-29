// SPDX-License-Identifier: MPL-2.0
// Copyright (c) 2026 Mattias D'Hooghe (architectesassoc+)
//
// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

// What is shown, as an element. Text only ever enters the page as text.
import type { Shown } from './display';

/** `<span class="openspecs CLS is-STATE" title="TIP">`. */
export function element(doc: Document, s: Shown, cls: string): HTMLElement {
	const span = doc.createElement('span');
	span.className = `openspecs ${cls} is-${s.state}`;
	if (s.tip) span.title = s.tip;
	for (const p of s.pieces) {
		const host = p.script || p.quiet ? doc.createElement(p.script ?? 'span') : null;
		if (host && p.quiet) host.className = 'openspecs-quiet';
		p.text.split('\n').forEach((line, i) => (host ?? span).append(...(i ? [doc.createElement('br')] : []), line));
		if (host) span.append(host);
	}
	return span;
}

/** The class of a construct by its kind, `openspecs-choice`, `openspecs-ref`. */
export const constructClass = (raw: string): string => `openspecs-${/^\{(\w+)#/.exec(raw)?.[1] ?? 'construct'}`;
