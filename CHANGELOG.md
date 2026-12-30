# Changelog

All notable changes to this plugin are recorded here, in the form of
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

## [0.1.1] - 2026-12-30

### Changed

- The plugin is credited to Mattias D'Hooghe.
- It reads the notation with `openspecs-core` 0.2.0. The display does not change.

## [0.1.0] - 2026-12-29

First beta release.

### Added

- Display of the notation of OpenSpecs 1.0 in Live Preview, reading view and PDF export: choices, values
  to fill in, properties, references, measurements, variants, optional parts and rubrics that are not
  printed.
- The code and title of an article as its heading, in place of the file name.
- Marks for what is still to be chosen or filled in, what has been chosen or filled in, and faults in the
  notation, with a tooltip that names the fault. A construct in the title of a rubric is a fault (E-RUBRIC).
- The notation appears for editing when the cursor is in it. Source mode shows the file as it is.
- The words of the display in French, Dutch or English, following the `lang` of the note.
- The plugin never writes to a note, uses no network and has no settings.

[Unreleased]: https://github.com/mattiasdh/openspecs-obsidian/compare/0.1.1...HEAD
[0.1.1]: https://github.com/mattiasdh/openspecs-obsidian/compare/0.1.0...0.1.1
[0.1.0]: https://github.com/mattiasdh/openspecs-obsidian/releases/tag/0.1.0
