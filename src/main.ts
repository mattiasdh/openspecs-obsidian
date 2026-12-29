// SPDX-License-Identifier: MPL-2.0
// Copyright (c) 2026 Mattias D'Hooghe (architectesassoc+)
//
// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

import { Plugin } from 'obsidian';
import { registerHeading } from './heading';
import { liveExtension } from './live';
import { registerReading } from './reading';

export default class OpenSpecsPlugin extends Plugin {
	override onload(): void {
		this.registerEditorExtension(liveExtension());
		registerReading(this);
		registerHeading(this);
	}
}
