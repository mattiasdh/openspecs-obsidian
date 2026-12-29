// SPDX-License-Identifier: MPL-2.0
// Copyright (c) 2026 Mattias D'Hooghe (architectesassoc+)
//
// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

// The words of the plugin, in the language of the note (`lang`), English for any other.
import type { Lang } from './locate';

export interface Words {
	default: string;
	variant: string;
	optional: string;
	/** A variant that is selected, not selected, or still to choose. */
	variantTaken: string;
	variantLeft: string;
	variantOpen: string;
	/** An optional part that is kept, dropped, or still to decide. */
	optionalTaken: string;
	optionalLeft: string;
	optionalOpen: string;
	noprint: string;
}

export const WORDS: Record<Lang, Words> = {
	fr: {
		default: 'par défaut', variant: 'Variante', optional: 'Partie facultative',
		variantTaken: 'retenue', variantLeft: 'non retenue', variantOpen: 'à choisir',
		optionalTaken: 'conservée', optionalLeft: 'supprimée', optionalOpen: 'à décider', noprint: 'non imprimé',
	},
	nl: {
		default: 'standaard', variant: 'Variant', optional: 'Facultatief deel',
		variantTaken: 'gekozen', variantLeft: 'niet gekozen', variantOpen: 'te kiezen',
		optionalTaken: 'behouden', optionalLeft: 'geschrapt', optionalOpen: 'te beslissen', noprint: 'niet afgedrukt',
	},
	en: {
		default: 'default', variant: 'Variant', optional: 'Optional part',
		variantTaken: 'selected', variantLeft: 'not selected', variantOpen: 'to choose',
		optionalTaken: 'kept', optionalLeft: 'dropped', optionalOpen: 'to decide', noprint: 'not printed',
	},
};
