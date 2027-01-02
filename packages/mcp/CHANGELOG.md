# Changelog — @iyulab/u-board-mcp

All notable changes to this package are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the package follows
[Semantic Versioning](https://semver.org/) — below 1.0, a minor release may contain breaking changes.

## [Unreleased]

## [0.50.0] - 2027-01-02

### Changed

- Requires `@iyulab/u-board` `^0.65.0`.

### Added

- `look` says how many markers have no room for a name and show a point alone.

### Fixed

- `look` no longer counts words kept for a screen reader as cut short.

## [0.49.0] - 2026-12-31

### Changed

- Requires `@iyulab/u-board` `^0.64.0`.
- The finished looks `describe` answers (`design:<name>`) are drawn in class words and the skin's names, with no CSS: about an eighth shorter to read.
- `validate`, `patch_board` and `look` advise on class words: those nothing answers for, and those worth a name in `skin.looks`.

### Fixed

- `look` reads the contrast of a text whose colour is mixed (`color-mix()`), and of one with an opacity as it is seen through.

## [0.48.0] - 2026-12-31

### Added

- `DocumentBoardStore` takes `base`, what the app gives all its boards (`withBase` in `@iyulab/u-board`). `get_board` says which names are the app's
  and leaves out the markup of its elements; a change to one is refused at its path, in `validate` as in saving, but at the places the app
  leaves open; a whole board written over it keeps the app's and says so; `revert_board` goes back on the board's own only.

### Changed

- `board_history`, `revert_board` and the `reason` of a change are offered when asked for: `boardTools(store, { history: true })`, or `--history`
  (`UBOARD_HISTORY=1`) with a board in a file. They were always there with a store that holds revisions, and a model reads every tool in every
  conversation — the list is a quarter shorter without them. The store holds its revisions either way. An app whose assistant undoes changes
  adds the option.
- Requires `@iyulab/u-widgets` `^0.62.0`.

### Fixed

- A change that places items by their data over a plan is no longer answered with an overlap for each.
- Advice on a shape or a link names it by where the board writes it (`/layout/shapes/frame`, or in its group), not by where its picture holds
  it (`/decorations/1`), a path the board does not have.

## [0.47.0] - 2026-12-30

### Changed

- Follows `@iyulab/u-board` 0.62, where bars and points take the colour of their value's status — `validate` advises where a chart of several
  series leaves a state unshown — and `@iyulab/u-widgets` 0.61.

## [0.46.0] - 2026-12-30

### Changed

- Follows `@iyulab/u-board` 0.61 with words for an empty list (`empty`) and a chart split by a field (`color`), and `@iyulab/u-widgets` 0.60.

### Fixed

- `look` no longer reports low contrast for a chart's values that are there for a screen reader only.

## [0.45.0] - 2026-12-30

### Added

- `DocumentBoardStore` takes `sources`: the adapters the host's viewer reads through, each with a name, a description and the paths it answers. With them `list_sources` and `sample_source` are offered, the board's picture has its items without a `pictureOf`, and a changed or checked board is advised of the names it reads by that the data does not have — a source, a path, a list, a key, a `where`, a field, a table's column, an item — each at the place it is written. It is advice, never a refusal: an item may come later. A field only some items have, an empty list and a source that cannot be reached are not spoken of.
- `u-board-mcp --board` with `--data` gives the assistant those answers as sources, so a board in a file has the same.
- `point_at`, offered where the host gives `boardTools` an `onPoint`: the assistant points at parts of the board on the person's screen while it answers, each with a short label. It is a read — the board is not changed — so a question about a board no longer has to be answered by editing it.

### Changed

- Requires `@iyulab/u-board` `^0.60.0` and `@iyulab/u-widgets` `^0.59.0`.
- `standing`, in the answer of a change, counts the advice about data that stood before it as well.

## [0.44.0] - 2026-12-29

### Added

- `board_history` and `revert_board`: what changed in a board and why, and one step back over every change since a revision, saved as a new one. A `DocumentBoardStore` (and a board in a file) holds the last 50 revisions; its `save` is handed each as a second argument, and its `revisions` option takes back those the host kept. Changes take a `reason`, kept with the revision. With a U-Board server neither is offered.
- `look` says when a `chart.line` is drawn nearly straight because its axis starts at zero, far from its values.
- `LocalLooker` takes `locale` and `now` (as `renderBoard` does), and `u-board-mcp --board` takes `--locale en|ko`: the picture an assistant judges by is in the language of the board's viewers.

### Changed

- Requires `@iyulab/u-board` `^0.59.0`.
- A change is answered with the layout advice it brings; advice the board already had is counted in `standing` and not said again. `look` still says all that stands.
- `LocalLooker`'s third argument is an object — `new LocalLooker(store, answers, { browser })` where it was the browser's path.

### Fixed

- `get_board` and `get_bundle` leave out the files embedded in a board (a font, a picture as a `data:` address of 1,000 characters or more) and give a mark in their place: one embedded font made an answer of a quarter of a million characters. A mark sent back in a change is the file again, one that stands for no file of the board is refused, and the pointer of the string itself gives the file whole. A refusal does not spell such a file out either.
- A path that starts with `/document` is refused with the path to write instead.
- A change refused with 412 because the writer's own change just before it moved the board on says so, and names the revision to send it on.
- A picture's report (`renderBoard`, `u-board-render`, `look` of a board in a file) says when a list was not answered. A part made per item of it (`each`) draws nothing, and the report read as if the list were empty: a source with no adapter — an id `--data` does not hold — is now named in `problems`, and the part is counted in `quality.disconnected`.

## [0.43.0] - 2026-12-28

### Changed

- Requires `@iyulab/u-board` `^0.58.0`: `describe` and the check know `scroll` and `fixed` on a grid item that holds a canvas, and `data-ub-value` with `{{event.value}}` for a row an element's template repeats.

### Fixed

- `look` no longer says one text is drawn over another when one of them is a row scrolled out of sight in a list of the element's own.

## [0.42.1] - 2026-12-28

### Fixed

- `look` measures a chart by what is drawn. `@iyulab/u-widgets` 0.58 keeps a chart's values as a table for a screen reader, hidden in a box a pixel across; `look` counted its rows and reported that the chart runs past its box.

## [0.42.0] - 2026-12-28

### Changed

- Requires `@iyulab/u-board` `^0.57.0`: `describe` and the check know `subtitle` on every part a widget draws, `grow` on a grid item and the widget library's new options.

### Fixed

- `renderBoard`'s `now` and `u-board-render --now` reach a clock on the board. A header's `clock` was drawn at the machine's time of day, whatever moment was given; it and a script's `Date` now start at that moment.

## [0.41.0] - 2026-12-28

### Changed

- Requires `@iyulab/u-board` `^0.56.0`, where a board shows its parts waiting until their sources answer: `look` takes its picture when every part has its values.

## [0.40.0] - 2026-12-28

### Changed

- Requires `@iyulab/u-board` `^0.55.0`: `look` draws charts as the library now does, their labels apart and the months of a time axis in the board's language.

## [0.39.0] - 2026-12-28

### Changed

- Requires `@iyulab/u-board` `^0.54.0`: the rulebook of `describe` teaches `unchanged` without `since`, and the check takes it.

## [0.38.0] - 2026-12-28

### Changed

- Requires `@iyulab/u-board` `^0.53.0`: the rulebook of `describe` teaches a click that opens an address the item holds, and the check refuses a variable that would choose the site of a link.

## [0.37.0] - 2026-12-27

### Changed

- Requires `@iyulab/u-board` `^0.52.0`: the rulebook of `describe` teaches a list inside a picked item, a click on a row, `empty`, reference lines read from data and `unchanged`, and the check knows them.

## [0.36.0] - 2026-12-26

### Changed

- Requires `@iyulab/u-board` `^0.51.0`, whose `members` the rulebook of `describe` teaches.
- A data read as an object keyed by names, where a part is made per item of a list, is told how to read it as one: `members`, with `key`.

## [0.35.0] - 2026-12-26

### Added

- The `design` notes of a picture name a chart pressed flat: title and axis words keep their size in a low box, and what is left between them — a few px — shows nothing, with no problem reported.

### Changed

- Requires `@iyulab/u-board` `^0.50.0`, whose new words — `change`, `flow`, `glass`, `segments`, `lastValue`, `set-variable` — the rulebook of `describe` teaches, and follows `@iyulab/u-widgets` `^0.56.0`, whose charts say where their values are drawn.

## [0.34.0] - 2026-12-26

### Added

- `describe({ topic: "design:<name>" })` — a finished look to work from: ink · night · signal · drawing · daylight · field · crew · cutout. Each answers when it suits, what makes it work and a whole small board drawn in it, with its palette, typefaces, sizes and the CSS of its parts. The workflow asks the writer to choose one before the first patch and to take its composition first. The boards read their web fonts from a public CDN.

### Changed

- `patch_board` and `validate` take a patch as it was meant: `add` of `/data/pumps` on a board without `/data` makes the section, and `replace` of a member that is not there sets it. Both were refused, and a new board cost several round trips before its first picture. A patch that sets a whole section over one that held more says what it took out.
- Requires `@iyulab/u-board` `^0.49.0` and follows `@iyulab/u-widgets` `^0.55.1`.
- The workflow in `describe({ topic: "rules" })` asks the writer to judge the picture as an art director would and to fix its three weakest things; a report without problems is not yet a good board.
- `look`, and `patch_board` with `look`, answer `design`: up to six notes measured on the drawn picture — no figure that leads, type too small to read across a room, a text pressed against the edge of its card, a part mostly empty, edges that miss each other by a few px, blank sides, long numbers without separators, a board of built-ins as they come, rows left under the edge of a box that only scrolls, one text drawn over another, a part stuck to the one above it, an area nothing stands in, bars that do not start at zero, a background picture that ends before the screen does, three parts or more each in a card of the same colour, a colour given to a state that a more specific rule of the same element beats. They are not faults; the status says a board with notes is not a well-made picture yet. `u-board-render` writes them in its report.

### Fixed

- The report of items a `frame` left out says what `frame` means and gives one that places them all. It said to check `at` and `frame`, and a writer that had taken `frame` for a box on the canvas tried box after box.
- A refused patch says that nothing was saved and that it is sent again with `patch_board`; a writer that answered with the corrected patch as text left the board as it was.
- `describe({ topic: "kind:<name>" })` lists the options and words the board language takes, not every one the installed widget library has. A board that used one of the others was refused.
- The report of a picture (`look`, `u-board-render`) reads what stands under a part's title. For a part with a title and no frame it measured the title alone, so a bar list whose last bar was cut off, or a table whose rows ran past its box, had no problem reported.
- The report names a part whose texts are cut off at the side. It read only what was cut off below.
- The report names the texts an element's own box cuts off. An element clips what does not fit, so a last line could be gone with no problem reported.

## [0.33.0] - 2026-12-24

### Changed

- `describe({ topic: "rules" })` says that only a save changes the board. A writer that answered with the whole board as text, and called no tool, left the board empty.
- Follows `@iyulab/u-board` `^0.48.0`: the number a card's state comes from is drawn, and a value no source has answered is `—`.

## [0.32.0] - 2026-12-22

### Changed

- Follows `@iyulab/u-board` `^0.47.0` and `@iyulab/u-widgets` `^0.54.0`: a board drawn for `look` or by `u-board-render` shows the value of a chart's reference line that has no label in full.

## [0.31.0] - 2026-11-26

### Added

- `patch_board` takes `look: true` where `look` is offered: the change is saved and the board drawn in the same call, and the answer is what `look` answers of the saved revision — the picture, what went wrong while drawing, the status and the advice. A writer that checks after every change spends one round trip on it instead of two; a refused patch draws nothing, and a drawing that fails leaves the saved change as saving answered it, with the reason. `look` on its own stays for a board as it is saved and for one part up close (`focus`).

### Changed

- Follows `@iyulab/u-board` `^0.46.0` and `@iyulab/u-widgets` `^0.52.0`.
- The `patch` argument's description no longer repeats that a patch is applied entirely or not at all; `patch_board`'s own description says it.

## [0.30.0] - 2026-11-19

### Added

- `look` for a board kept in a file (`--board`): the same tool, name and answer as against a server — a picture of the board as its viewers see it, what went wrong while drawing, and the advice that stands — drawn in a browser on this computer with no server. `--data <answers.json>` gives it the answers of the sources the board reads (`{ "<source id>": { "<path>": <body> } }`, the file `u-board-render --data` takes), so a part made per item of a list draws its items and a part drawn past the edge or over another can be seen; without it a board reads no values. `--data` is refused against a server. The tool list of a board in a file grows by this tool.
- The report of `renderBoard` and `u-board-render` names, in `problems`, every adapter that answers short of live — `stale` (a last-known value, or one that is late: `lagging`) or `disconnected` — not only one that throws: one line for each adapter and way of answering, with the reason it gave, the references that were read and what it said. The drawing already showed these states in frames of their own; the report now says which source and why. No new field.
- The pictures `look, `renderBoard` and `u-board-render` take draw a board in the web fonts it declares (`board.fonts`, in `@iyulab/u-board`): the browser on the machine that draws fetches an `https://` font from its address, as it does an image a board names.

### Changed

- `patch_board`, `edit_text` and `put_bundle` answer a saved change with the layout advice `look` gives, beside the advice saving gave — parts drawn over one another, a text lying under a part — read from the board's picture, so no drawing is needed. A writer learns of an overlap in the answer of the change that made it, not a turn later in a picture; a fix that was a patch and then a look is a patch. The answer has the shape it had (`advice` was already in it), and a failure to read the board back after the save leaves the answer as saving gave it — the change is kept either way.
- Follows `@iyulab/u-widgets` `^0.51.0`.

### Fixed

- The report of `look`, `renderBoard` and `u-board-render` says when a canvas leaves items out. A part made per item of a list, placed by fields (`place` with `at`, `frame` and `size`), draws no item whose fields hold no number or whose position falls outside its frame — and a board read from a file got a clean report for it, where `look` against a server already named the part. The report now names the part and how many of its items are not drawn, in the same sentence for a board in a file and one on a server.
- A board with no part on its layout is reported as "nothing is drawn" instead of a blank picture with an empty list of problems.
- The picture of a canvas drawn inside a grid cell no longer carries the viewer's zoom controls (`− + Fit to view`), which sat over the part beneath them.

## [0.29.0] - 2026-11-08

### Changed

- Follows `@iyulab/u-board` `^0.44.0` and `@iyulab/u-widgets` `^0.49.0`.
- The workflow `describe("rules")` gives, and the tool-use instructions, ask for `look` in the same turn as the `patch_board`, after it: the picture's answer names the revision it drew, so a client that runs a turn's calls out of order, or a refused patch, shows. A model that asked for the picture in a turn of its own spent a round trip on each look.

### Fixed

- `validate` of a whole `document` that passes says that nothing is saved (`next`), as the check of a patch already did: a writer that took "valid" for "written" kept checking drafts and never wrote the board.
- `look` and `renderBoard` wait for the page's fonts to finish loading before they take the picture, so text set in a face the board brought along is not photographed in the fallback face.
- `u-board-mcp --help` (and `-h`) prints how it is used and exits 0, instead of refusing "unknown argument" with exit status 1.
- The advice of `validate` (and of `create_board` and `patch_board` against a file) no longer grows with the board: the same finding made at many places — one unknown source named by hundreds of data reads — is given three times and then counted in one line.
- `look` and `renderBoard` no longer answer "done — nothing to fix" for a board whose markers are drawn as points: a view crowded enough to draw them so (more than 500) has no page element for them, so what is wrong with them and how current their values are could not be read — a board whose every value was disconnected passed as clean. The report now has `unchecked` (how many parts it could not look at) and the status line says so; `board_state` tells their values.
- `look` (and `renderBoard`) no longer hang on a board crowded enough that its markers are drawn as points: with more than 500 markers in view there is no element of the page to measure, and the picture waited out a browser timeout for each one before it answered. The boxes are now read off the page in one pass, and a part with nothing drawn is passed over at once. Focusing such a marker says it has no box of its own.
- `look` no longer reports a visually hidden box (a pixel across, clipping) as content cut off inside a widget — a table's headers kept for a screen reader are not cut off, they are not meant to be seen.

### Added

- `look` says "not done" when the page logged errors while it drew the board — a board whose chart threw drew blank with an empty `problems` and was answered "done — nothing to fix"; the count is in the status line and `console` says what.
- `look` and `renderBoard` report a part whose widget draws `[object Object]`, `NaN`, `undefined` or `Infinity` where a value goes — a read that answers an object, with no `valuePath` or field saying where in it the value is, drew it as that text with its quality `live`, so nothing but the words on the part said it was wrong. The problem names the part and what to give it.
- `u-board-mcp --app` (or `UBOARD_APP=1`), against a server, offers `show_board`: a saved board drawn live in the host's own window where the host shows MCP Apps. The page is the library's viewer in one file served as an app resource, and reads its values through `read_sources`, a tool for the page alone — every read goes to the server's own resolve route, with the connector's rules and the token's reach, and this process fetches nothing. A host that shows no app gets the board's name, kind and size. Refused with `--board`: a board kept in a file has no data sources to read through. The page carries `@modelcontextprotocol/ext-apps` (MIT and Apache-2.0), whose licence text ships beside it.
- `renderBoard` (`@iyulab/u-board-mcp/render`): a board as a PNG, for a host that keeps its boards itself — a report, a record, a share. It draws the board with the library's own viewer in Chrome or Edge on this computer, reads its values through the host's own adapters (they stay in the host's process; the page asks them one reference at a time), and answers the picture with the report `look` gives: what did not draw as written, how current the values were, what the page complained of. No server and no network: the page it draws in ships with the package. `look` takes its pictures the same way. An adapter that throws is drawn as disconnected, and the report's `problems` says which adapter and what it said (once, with the number of reads it failed), so the cause is not left to be guessed.
- `u-board-render`, a program for the same picture: `u-board-render <board.json | -> --width <px> --height <px> --out <file.png | ->`, for a host that is not a JavaScript program (a server in another language runs it as a process). The board comes from a file or the standard input, the answers of its sources from a file (`--data`, `{ "<adapter id>": { "<path>": <the body that source answered> } }`; a source it holds nothing for is drawn as disconnected), and it writes the PNG and a JSON report of what was drawn. A board with problems is not drawn: they are listed by where they are and the exit status is 2.

## [0.28.1] - 2026-11-05

### Changed

- Follows `@iyulab/u-board` `^0.43.0` and `@iyulab/u-widgets` `^0.48.0`.

## [0.28.0] - 2026-11-04

### Added

- `look` names a data read as an object keyed by names and not a list as a problem of that data, with the way to write the answer — a part made per item of it has no items. Needs a server that reports it (`notLists` of a board read); an older one reports nothing.

## [0.27.1] - 2026-11-03

### Fixed

- Depends on `@iyulab/u-board` `^0.41.0`. 0.27.0 asked for `^0.40.0`, which below 1.0 does not take 0.41, so an app on the current library that also used this package got a second copy of the library installed beside its own — and two copies of a web component registering the same name.

### Changed

- Needs `@iyulab/u-board` `^0.41.0`. The rulebook the tools hand a model now says that a variable can be of a kind (a day, a number, a word) instead of listing its options.

## [0.27.0] - 2026-11-02

### Changed

- **The package is under the MIT licence and lives in the `U-Board` repository.** It was AGPL-3.0-or-later in the application repository; the language, the viewer, the board check and the rulebook (`@iyulab/u-board/check`) and now the MCP server — the surface a host embeds to let an assistant read and draw boards — share one licence. Earlier versions keep the licence they were published under. The tools, their arguments and their answers are unchanged; `@iyulab/u-board-designer` is no longer a dependency (the check and the rulebook come from `@iyulab/u-board/check`).

### Added

- **`DocumentBoardStore`, from `@iyulab/u-board-mcp/tools`: one board an app keeps itself.** The board tools need a store that answers as a server does — a board with its
  revision and picture, a change answered with the new revision and advice, a refused change with its issues at their paths — and the only one that did
  without a U-Board server was the file the MCP server's `--board` mode opens. `DocumentBoardStore` is that store with the keeping left to the host:
  `new DocumentBoardStore(document, { name?, revision?, save? })` checks every change, puts changes one after the other, calls `save` before it answers and undoes
  the change if `save` rejects; `DocumentBoardStore.empty(kind)` starts one. Nothing in it needs Node. The `--board` file store is now a `DocumentBoardStore` that saves to a file.

- **`edit_text`: a change inside a string of the board, by the words around it.** `edits` is a list of `{ pointer, old, new }`: each names a string of the
  board (an element's `/elements/<name>/style` or `/template`, a title …) and text that stands once in it, and the text replaces it; the edits are made
  together or not at all and saved on one revision, through the same check as any change. A JSON Patch can only replace a whole string, so an assistant
  changing two numbers in a long stylesheet had to send the stylesheet again — and could change it by a character it did not mean to. It is offered
  with the other tools; `UBOARD_EDIT_TEXT=0` leaves it out.

- **Every tool states its MCP tool annotations.** Only `delete_board` and `rename_board` did, so a client that decides what to run without asking from
  `readOnlyHint` had to ask before even `list_boards` or `get_board` (an unstated hint reads as its protocol default: not read-only, destructive, open to the
  world). The ten tools that only read now say `readOnlyHint`; `patch_board`, `edit_text` and `put_bundle` (which may overwrite or remove what stands
  there) say `destructiveHint`; `create_board`, `create_source` and `rename_board` say they are not destructive; `openWorldHint` is `false` for the tools
  that touch only the workspace's own records and `true` where the answer comes from a data source or from drawing a board from its data. The hints are also
  exported as `ToolHints` on `BoardTool.annotations` for hosts that hand the tools to a model themselves.

### Fixed

- **`look` reports content a widget cuts off inside itself.** A card short of height shrinks the box its readings sit in, and that box clips: a bar under a state chip went missing
  and `look` said nothing, because the widget's own box still held what was left and only the reach of the content was measured. A box inside the widget
  that clips (`overflow: hidden`) and loses at least two px and a seventh of a part is reported now, as "its content is cut off inside the widget — up to N px
  of it sits past a box that clips it"; a box that scrolls is not, and none of the boards of the site's gallery is reported newly.
- **`look` reports a text a widget cuts short with an ellipsis.** A grid of chips keeps its number of columns at any width, so on a narrow screen a name read "API 게이…" and
  nothing spilled for `look` to see; the texts a widget cuts short with "…", in the shadow roots within it too, are reported as an element's are (drawn at 390 px,
  one board of the site's gallery shows it, the one with the chips).
- The rulebook writes the rule that places the items of a part as a part's `place` value (`"<part>": { "flow": … }`), with the shapes of `gap` and `at`;
  it called the value `"tile"`, a key the language does not have.

## [0.26.0] - 2026-10-31

### Added

- **A board as files, on request.** Started with `--bundle` (or `UBOARD_BUNDLE=1`), the server also offers `get_bundle` and `put_bundle`: the
  board read and written as `board.json` plus the markup, style and script of its elements and its inline SVG background as files of their
  own. `put_bundle` takes only what changed — whole files, or `edits` that replace text standing once inside a file — saves the board whole
  through the same check as any change, and names the file each issue is in. The stored board is the same single document either way; the projection is lossless.

### Fixed

- **`describe` rules name only the tools the assistant has.** On a board in a file (`--board`) the rules told of `list_boards`,
  `create_board`, the data sources' tools and `look`, which that mode does not offer, and an assistant followed them to a source
  that was not there. The rules now carry the workflow of the mode they are read in: a board in a file says there are no sources
  and no values, and to write the reads the board will need; a server's rules name `board_state` and `look` only when they are offered.
- **`validate` with neither a document nor a patch checks the board as it is saved.** It refused, naming what it wanted.
- **A board in a file is no longer advised that its reads name sources "of this workspace"** — it has no workspace, so every read
  was called wrong by `validate`.
- The rules' JSON Patch section says `add` makes only the last part of its path — a new board has no `/data` or `/statuses` to
  add into — and that renaming a part changes every `of` and `each` that names it.
- **`look` does not call a board done while a part is disconnected** — a part whose read answered nothing drew its own «no value»
  notice and `look` still said "done — nothing to fix" (it only listed the count under `quality`). The status now says how many parts are
  disconnected, and the rules point to `board_state` for which and why.
- **`look` reports a text an element cuts short with "…"** — a built-in marker whose box is too narrow for its name showed
  "Ex…" while `look` answered "nothing to fix", because nothing spilled. It now says the element cuts a text short and that the
  node needs more width.
- **`board_state` says where to look for a connection reason** — it answered a bare `address` for a part whose field points at a value the
  answer does not have, and an assistant spent dozens of turns guessing. The answer now carries `hints`, once, for each such reason
  (`address`, `format`) that appears.

## [0.25.0] - 2026-10-27

### Added

- **`describe_source`**: what a data source says about itself, from the description document its owner named for it (an OData
  `$metadata`, an OpenAPI document) — its paths a page at a time, and for one path in full its fields with their types, its
  key, what it relates to and the query options it accepts.
- **A board in a file, with no server**: `u-board-mcp --board <file> [--kind grid|canvas]` works on one board kept in a file
  (made when it is not there). Its tools are `describe`, `get_board`, `patch_board` and `validate`, with no board named;
  every change is checked as a server checks it and written to the file at once. Giving a file and a server
  (`UBOARD_URL` / `UBOARD_TOKEN`) together is refused.
- **`BoardStore` and `WorkspaceStore`**: the board tools (`boardTools`, `createServer`) take a store of boards — a board to read
  and to change — instead of the HTTP client itself; the HTTP client is a `WorkspaceStore`, which also offers the tools about
  the list of boards and the data sources. The tools and their answers for a server are unchanged.

## [0.24.0] - 2026-10-27

### Changed

- **The board check and the rulebook come from `@iyulab/u-board-designer/check`**, and the board language and the viewer
  from `@iyulab/u-board` 0.36.0 (MIT). The tools and their answers are unchanged.

## [0.23.0] - 2026-10-25

### Added

- `look` reports, as a problem of the part, how many items placed by their own fields were left out (no number in a field,
  or outside the frame); the rules (`describe({ topic: "rules" })`) teach the place by fields.

## [0.22.0] - 2026-10-25

### Changed

- **Breaking: the tools read and write boards in the board language** (data read once and given meaning once, parts by
  id, a layout per view kind). `describe("rules")` is how the tools change a board, then the language's rulebook,
  generated from its schema and kinds; `describe("kind:<name>")` gives a kind in full (its options with their types and
  defaults, several by commas); `describe("schema")` is the language's JSON Schema. `create_board` without a first
  board makes an empty one of its kind. `look` draws the picture the server makes of a board — the one the board is read with, so no
  second read — takes `focus: "/parts/<id>"`, and says what it found of the board's parts.
- Requires `@iyulab/u-board` with the board language in `./domain` and the picture model in `./picture`.

### Removed

- `UBoardClient.getPicture` (`./tools`): `getBoard` answers a board with its picture (`SavedBoard.picture`), read from
  the workspace's board route rather than the share route.
- `edit_board`: a board's parts are addressed by id, so a rename or a removal is a patch at the part and at where the
  layout places it. The topics `canvas`, `data`, `elements`, `components`, `mixed`, `widgets` and `widget:<type>` —
  the rulebook and `kind:<name>` say what they said, in the board language.
- `inDocument` (`./tools`), and a `look` focus on `/instances/<i>`: the picture a board is drawn as has no component
  instances, so a problem `look` finds is already reported at the part it is about.

### Added

- `create_source` makes a static source when no source has the values yet: `answers` as `[{ path, answer }]` (a list,
  so no tool argument is an open object) and `sample: true` for example values — the board reads it by path as any
  source and says «Example data» under it. `list_sources` gives a static source's type, the paths it answers and
  whether its answers are example data, not the answers themselves. Requires a server with static sources.
- `sample_source` names a list's items: for each list of objects, the values of the field that tells them apart
  (`names: { "id": ["input", "process-01", …] }`, up to 12) — an item is read by what it is called, not guessed from the
  first one. `validate`, as saving does, advises on a data read whose `from` is not a source's id — and gives the id when
  it names a source by its name.
- `sample_source` takes `timeZone` and `requestTime`, so a request with time places is read for the time the binding
  will ask for.
- `findProblems` (from `./tools`) takes `{ spillTolerancePx }`: how far an element may draw past its box before it is
  reported (1 px, as before, when left out) — for a page that draws a few px of decoration over an edge on purpose.

### Changed

- `describe("elements")` says that nothing an element draws reaches past its box, so a shadow needs room inside it.
- `describe("data")` says how to bind a source asked for the data of a given time: time places in `path`
  (`{{now:yyyyMMdd}}`) with `timeZone` and `requestTime`.
- Requires `@iyulab/u-widgets` 0.42 (a state is a `tone`; a format is a string; a toned item may give its own mark).

### Fixed

- `look` measures a widget in a canvas drawn larger or smaller than its size (a canvas scaled to its grid cell) in the
  widget's own px: it reported a widget that fits as running past its box by the scale, and missed one that did not fit
  in a canvas drawn smaller.
- `look` with `focus` on a part drawn outside the screen, or with no size, says so instead of failing to take the
  picture.
- `look` no longer reports an element drawing past its box for what the element itself cuts off: a part's box is cut by
  every box inside the element whose `overflow` clips it (from a positioned part's containing block up), so a
  decoration clipped at the element's edge is not taken for one drawn over its neighbours.

## [0.21.1] - 2026-10-21

### Changed

- Requires `@iyulab/u-board` 0.33.1 and `@iyulab/u-widgets` 0.39.

## [0.21.0] - 2026-10-21

### Changed

- Requires `@iyulab/u-board` 0.33, which sizes a connector's label (`labelSize`) and lets a grid item drawn by an
  element stretch to its row.
- The `elements` topic says a grid item without a height grows from the element's `size.height`.
- The `canvas` topic teaches a connector's `labelSize`, and to raise it on a board drawn large.

## [0.20.0] - 2026-10-21

### Changed

- Requires `@iyulab/u-board` 0.32, which draws a connector's `curved` route.
- `describe("view")` names a connector's `route: "curved"` (a bow to the left of the way it runs, as flows on a map).

## [0.19.0] - 2026-10-21

### Added

- `describe` reads several widgets in one call: `widget:metric,chart.bar,status` answers each in full by its type (up
  to 8), an unknown one answering why in its place. An assistant read the widgets of a step one call at a time — a
  round trip each to the model endpoint.

### Changed

- `describe("rules")` says a prepared widget's title is its `title` prop, drawn inside its box — a chart is titled there,
  not with a header item above it. Other lines of the topic are shortened to keep it within its size.

## [0.18.0] - 2026-10-21

### Changed

- Needs `@iyulab/u-board` `^0.31.0`.

### Added

- `@iyulab/u-board-mcp/tools`: the board tools without the MCP server, for a host that offers them to a model itself —
  `boardTools(client)` gives each tool's name, description, input and handler, and `functionTool(tool)` lists it as an
  OpenAI-compatible chat completions function, with the same input schema the MCP server lists. Nothing it imports
  needs Node. `UBoardClient` also takes a workspace instead of a token, for a page signed in to the console: its
  requests carry the session cookie.
- `look` from a looker that draws the board without taking a picture (`Looker.picture: false` — a host drawing it in its
  own page) answers the report alone, and its description says so. The checks it runs on the drawn page —
  `findProblems`, `countQualityMarks` (both now taking the box the board is drawn in), `placedParts`, `inDocument` — are
  exported from `@iyulab/u-board-mcp/tools`.

## [0.17.0] - 2026-10-20

### Changed

- Needs `@iyulab/u-board` `^0.30.0` (widgets from `@iyulab/u-widgets` 0.38 — `describe("widget:metric")` shows a
  sparkline, and the advice of the tools that write and check a board names a misspelt field of a reference line or a
  series).

### Fixed

- `look` no longer reports a widget's content running past its box when only a line's text reaches a few pixels below
  it — a font taller than a tight line height, as a metric's large value draws on its own in a grid cell with no
  height. What runs past downward is measured by the boxes drawn, shadow roots within the widget included.

## [0.16.0] - 2026-10-20

### Changed

- Needs `@iyulab/u-board` `^0.29.0`.

### Added

- A grid's cell can hold a canvas (a mixed board — a plan or map in one cell, cards around it). `describe` teaches it,
  `edit_board`'s `remove` takes a canvas cell's nodes, connectors and decorations, and `look` checks a cell's nodes and
  focuses them — `describe("mixed")` is its topic. A grid item can span rows (`rowSpan`).

## [0.15.0] - 2026-10-20

### Changed

- Needs `@iyulab/u-board` 0.28 and `@iyulab/u-widgets` 0.36 — a binding still being read from a slow source reads
  `pending`; `help('form')` and `validate` know a form's `fieldStates`, and a form's `formdown` is checked by formdown.

## [0.14.0] - 2026-10-20

### Changed

- Needs `@iyulab/u-board` 0.27 — it checks a board with the same rules the server saves by.

### Added

- `create_source` takes `sourceError` — where a source that answers an error with success says so — and
  `sample_source` says, for such an error, what the source said and who fixes it.

## [0.13.0] - 2026-10-20

### Changed

- Needs `@iyulab/u-board` 0.26 — it checks a board with the same rules the server saves by.
- `sample_source` takes a source's name as well as its id, when no other source has that name — people name their
  sources, and an assistant uses their words. The answer then gives the id, which a binding's adapter takes.
- The connector rules show a bound label keeping its unit: `"{{value | fixed:1}} Mbps"`.
- The element rules say an element's sizes include padding and border.
- The colour rules name the theme colours a board can use instead of a hex value: `positive`, `warning`, `negative`,
  `accent`.

### Fixed

- `look` takes its picture with animations stopped at their start, so a blinking state's ring is always drawn on —
  a picture taken mid-blink showed the ring as missing, and an assistant rebuilt it inside its element instead.

## [0.12.0] - 2026-10-20

### Added

- `rename_board({ board, name })`: renames a board in place — its id, share links and history stay. Without it, an
  assistant asked to rename a board made a new one with the same document and deleted the old one. The rules point to it.
- `describe("elements")` names a template value's digits, `{{v | fixed:1}}`.

### Fixed

- The README's tool table lists `edit_board`.

### Changed

- Takes `@iyulab/u-board` 0.25: a template value's digits (`{{v | fixed:1}}`) and a description list validate as the
  server does.

## [0.11.0] - 2026-10-19

### Added

- `list_sources` answers each source's description (the paths it answers, as its owner wrote them); `create_source`
  takes one. `sample_source` that finds nothing at a path points to it.
- `edit_board({ board, revision?, commands, dryRun? })`: the edits that change a board in more than one place, as the
  editor makes them (rename or remove an element, a symbol or a component; remove parts with the lines and triggers
  that name them; make a component; detach an instance), saved as one JSON Patch on the revision it read. A command that
  cannot run answers `INVALID_COMMAND` with its index and path, and nothing is saved. The rules point to it.

### Changed

- Needs `@iyulab/u-board` `^0.24.0` (`applyEditCommands`, `documentPatch`).
- `validate` of a board and a patch says nothing is saved yet and the revision to send the patch on (`next`).
- The data rules say a binding's key is the path inside the props — an element's own prop `"status"`, never
  `"props.status"`.
- `sample_source` that could not read a source says what to do next (`next`), by the reason: for a path the source
  has nothing at, ask the person for the source's paths rather than guess them; for a refused credential, the
  source's owner fixes it in the console; for an answer that is not JSON, the path is not one a binding can read.

## [0.10.1] - 2026-10-17

### Changed

- Needs `@iyulab/u-board` `^0.23.0`.

## [0.10.0] - 2026-10-17

### Added

- `describe("components")` teaches components — a group of canvas parts defined once and drawn per instance with its own
  parameter values: when to use one, `{{param}}`, the `<instance id>/<part id>` names, where an issue is reported.
- `look` checks the parts component instances draw, reporting a problem at the part's node in the component and naming
  the instance; `focus: "/instances/1"` shows one instance, with what is said of its component.

### Changed

- Needs `@iyulab/u-board` `^0.22.0` (components).
- `describe("components")` tells a component from an element: a card that is one picture filled with values is an
  element placed per card; a component is for a group whose parts are nodes of their own. A schema pointer with nothing
  there says to leave it out for the whole schema.

### Fixed

- Widget advice judges a component's widgets as each instance draws them, its parameters filled in, rather than the
  `{{name}}` they are written with.

### Security

- `@iyulab/u-widgets` `^0.35.3`: the widget advice and rules come from the release that escapes markdown link quotes and
  heatmap tooltip names.

## [0.9.0] - 2026-10-17

### Added

- The rules teach a connector's `style.route: "orthogonal"` — pipes and wiring with right-angle turns.

### Fixed

- `look` no longer reports bold text on a gradient as reading at 1:1: the colour behind a text is the commonest one
  in its box other than its own ink — the glyph's pixels could outnumber each step of the gradient. Text drawn on its
  own colour is still reported.

### Changed

- `@iyulab/u-board` `^0.21.0` — a patch naming a member an object does not have says what the object has and where
  the member is; `@iyulab/u-widgets` `^0.35.2` — `describe("widget:chart.gantt")` says `color` groups its bars.

## [0.8.0] - 2026-10-17

### Added

- `look` answers a one-line `status` first: `done — nothing to fix`, or how many problems and pieces of advice are left
  (for the part, when it looks up close). The count includes the layout advice folded past the list's limit, and up
  close every finding about the part is kept, even one the whole board's list would fold.

### Fixed

- `look` with `focus` answers only that part's problems, as it already did its advice — it gave the whole board's
  problems while its status counted them as the part's.

### Changed

- `@iyulab/u-board` `^0.20.0`.

## [0.7.1] - 2026-10-16

### Changed

- `@iyulab/u-board` `^0.19.0`.

## [0.7.0] - 2026-10-16

### Added

- `describe("rules")` teaches triggers: their shape, the five events and four actions, how an element raises an event
  (`data-ub-event`, `ub.emit`), that a link fills only `{{node}}`, `{{state}}`, `{{board}}`, and that showing another
  board is the host’s to do.

### Changed

- `@iyulab/u-widgets` `^0.35.0` — the widget examples and option lists `describe` answers come from it.

## [0.6.0] - 2026-10-16

### Added

- The `board_state` tool — what a saved board shows now, part by part (state, connection quality and why, how old its
  data is), without values. The rules name it as the cheap check before `look`; `describe("data")` teaches `states`.

## [0.5.0] - 2026-10-16

### Added

- The `canvas` topic teaches a frame name's own colour, `labelFill`.

### Changed

- The `canvas` topic says a node without a box takes its element's size; `look` measures the board the same way.
- The `elements` topic says how a symbol's parts are styled: in the symbol, or by what they inherit from the `<use>` —
  an element's CSS selectors do not reach into what a `<use>` draws.

### Fixed

- `look` answers the advice that still stands with its picture — parts drawn over one another, as saving reported
  them. A picture with no drawing problems no longer reads as a board without faults; with `focus`, only that part's
  advice.

## [0.4.0] - 2026-10-16

### Added

- `look` can `focus` a connector (`"/connectors/2"`) — its line, heads and label up close.
- The `canvas` topic teaches a connector's `arrow` (and binding it to a value's sign) and `labelAt`.
- The `canvas` topic teaches a frame's own name (`label`, `labelAt`), `radius` and `dash`, and a text's `anchor` and
  `background` — a frame no longer needs a separate text for its name, nor a tag a rect behind it.
- `delete_board` — deletes a board for good, marked destructive so a client can ask first. A data source is still
  removed by a person in the console.
- The `elements` topic teaches document `symbols` — drawings every template element places with `<use href="#name">`.
- The rules teach a board's `accent` — the colour to set instead of fixing one in a widget or an element.

### Changed

- `look`'s `quality` counts the parts — nodes, grid items and now connectors — by the quality they show (`stale`,
  `disconnected`) instead of by the words on a node's mark, so a connector whose bound label or style is not current is
  counted too.

### Fixed

- `look` no longer reports text kept for a screen reader alone (in a box of a pixel) as reading poorly against the
  picture.

## [0.3.0] - 2026-10-16

### Changed

- `create_board` makes no board when its first document is refused: the document is checked first, as the server
  would, and a board the server then refuses is taken away again — failed attempts used to leave empty boards.
- The tools' inputs declare their shape: a patch operation is `{ op, path, value?, from? }` and a document needs
  `kind`; an operation or a document nested in its own first key is refused with what to write instead.
- Open objects in the tools' inputs are written `additionalProperties: true`, never the empty schema `{}`: a widely
  used open-model tool-call parser rewrites the values under an empty schema (arrays came back as objects), so the
  model was refused for what it never sent. A test keeps `{}` out.
- `look` reports text that reads under 3:1 against what is actually drawn behind it (measured on the picture, so a
  panel painted under a widget counts) — on either paper. A focused part is taken with room around it (at least half
  its size), so what spills past its box shows.
- The `canvas` and `data` topics teach a connector's `bindings` (label and style from live values).
- The `canvas` topic teaches a node's `caption` — a device's name under its icon, with the box kept icon-sized.

- `@iyulab/u-board` ^0.14.0.
## [0.2.0] - 2026-10-16

### Added

- **`look`** — draws a saved board as its viewers see it, in Chrome or Edge on this computer (or the browser
  `UBOARD_BROWSER` names), through the server's share viewer, and answers a picture with a report: how big it was
  drawn, an element's error or notice, a widget whose content runs past its box, how many values are not live, and
  the page's own errors. `focus` takes a JSON Pointer to one node, grid item or decoration; `appearance` draws it on
  the other paper. The token goes on the server's API requests only. Needs a server that lets a workspace API token
  read through its share routes (U-Board 0.4.0).

### Changed

- The rules tell an assistant that a script element's code must always return.
- `describe` answers in smaller topics: `rules` is the workflow, JSON Patch, the kinds and how a widget's props are
  written; `canvas` (new) gives coordinates, default sizes, connectors, decorations, colours and drawing order; `data`
  (new) holds sources and bindings. `widgets` lists one line per widget by category and takes a `query`;
  `widget:<type>` gives its examples as a board places them (`{ type, props }`).
- An unknown id (404) answers with where to find the ids.
- The `canvas` topic teaches a connector's `label` and `style`, and that links between the same nodes are drawn
  side by side.
- `validate`, `create_board` and `patch_board` advise on the prepared widgets they check or write, with the widget
  library's own check (`checkSpec`): a type it does not have (and a near spelling), a prop no widget reads, an option
  the widget does not have or of the wrong type. A prop a binding fills is not reported.
- `validate` checks as the server saves: a field the document format does not have, a decoration colour a canvas
  cannot read and a connector to a missing node are issues, each naming what that place takes.
- `@iyulab/u-board` ^0.13.0, `@iyulab/u-widgets` ^0.34.0 (its `checkSpec`), `playwright-core` ^1.64.1 (for `look`).

## [0.1.0] - 2026-10-15

### Added

- The first release: an MCP server that lets an AI assistant read and draw the boards of a U-Board workspace
  through a workspace API token (`UBOARD_URL`, `UBOARD_TOKEN`), run with `npx -y @iyulab/u-board-mcp`.
- Tools: `describe` (the rules for writing a board, elements, the JSON Schema by pointer, the prepared widgets),
  `list_boards`, `get_board` (one part of a document by JSON Pointer), `create_board`, `patch_board` (JSON Patch on
  a revision, answering the new revision and advice), `validate` (without saving), `list_sources`, `sample_source`
  (what a data source's response looks like, not the response itself) and `create_source` (a source that needs no
  credential). Answers are compact, and a failure says what to do next.
