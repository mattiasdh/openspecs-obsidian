# OpenSpecs for Obsidian

Displays the notation of [OpenSpecs](https://github.com/mattiasdh/openspecs), the Open Construction
Specifications format for the articles of specifications (cahier des charges, bestek), in Obsidian.
By Mattias D'Hooghe (architectesassoc+). Beta version.

The plugin changes only what is displayed. It never writes to a note, uses no network and has no settings.

| In the file | In Live Preview, reading view and PDF |
|---|---|
| `{choice#c1: o1=cork* \| o2=wood fibre}` | cork (default) / wood fibre |
| `{choice#c1 sel=o2: o1=cork* \| o2=wood fibre}` | wood fibre |
| `{fill#f1: thickness \| unit=mm}` | thickness … mm |
| `{prop#p1: Density \| op=>= \| value=140 \| unit=kg/m³}` | Density ≥ 140 kg/m³ |
| `{ref#EN-13171}` | EN-13171, in grey |
| `{measure#m1: Net area \| unit=m2 \| nature=QF}` | unit, method and contract type, on three lines |
| `:::variant#v2 label="Wood fibre" sel` … `:::` | a header and a line in the margin; what is not selected is grey |
| `:::optional#x1 drop` … `:::` | the same, grey when dropped |
| `## Help {#help .noprint}` | Help, with "not printed" beside it |

An article with a `title` shows its code and title at the top, in place of the file name, in Live Preview,
reading view and PDF export. Both are read as written in the file, so `code: 32.10` shows as 32.10. A
construct in the title of a rubric is a fault: it stays as typed, with a wavy red line.

Orange dots: still to choose or fill in. Grey dots: chosen or filled in. A wavy red line: the notation has
a fault, and the tooltip says which.

To change something, put the cursor in it: the notation appears and can be edited. Words follow the `lang`
of the note: French, Dutch or English. Source mode shows the file as it is.

## Limits

- Nothing can be chosen or filled in by clicking yet.
- In a table cell or a callout in Live Preview, a construct that the plugin cannot place with certainty
  stays as typed. Reading view draws it.
- In a footnote, the star of a default option can still set text in italics in reading view.
- Quote codes that look like numbers: `code: "32.10"`. The Properties panel of Obsidian turns an unquoted
  `32.10` into `32.1`.
- Leave a blank line after `:::variant…` and before the closing `:::`. Without it Obsidian does not see the
  block id at the end of the text.
- A note whose `spec_format` is not 1.x is left as it is.

Tested on Obsidian 1.15.0 and 1.16.2 for Linux, also beside Track Changes 2.4.0, and by hand on Android
with an earlier build. Not yet tried on macOS, Windows and iOS.

## Installing by hand

Download `openspecs-<version>.zip` from a
[release](https://github.com/mattiasdh/openspecs-obsidian/releases), unpack it into `.obsidian/plugins/`
of the vault, then turn on "OpenSpecs" under Settings, Community plugins.

## Development

Node 22 or later. `npm ci`, then:

| Command | Purpose |
|---|---|
| `npm run build` | types, and `main.js` |
| `npm test`, `npm run lint` | the checks without Obsidian |
| `npm run e2e` | the checks in a real Obsidian (Linux, with `xvfb` and `poppler-utils`; fetches the program once) |
| `npm run package` | the package, and a test vault with the plugin in it |

Reading the notation is the work of the library `openspecs-core`, kept packed in `vendor/`. Changes to the
notation are made there.

## Licence

[MPL 2.0](LICENSE). What it uses of others is in [NOTICE.md](NOTICE.md).
