# Changelog — @iyulab/u-board

All notable changes to this package are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the package follows
[Semantic Versioning](https://semver.org/) — below 1.0, a minor release may contain breaking changes.

## [Unreleased]

## [0.65.0] - 2027-01-02

### Added

- `@iyulab/u-board/element`: `<u-board-view>`, `BoardView` as a custom element for a page without React — its props are properties, its callbacks events
  (`u-board-trigger`, `u-board-navigate`, …), and React is inside the file.
- Markers with `labelAt: "auto"` make room for each other's words: none is written over another, over a point or outside the canvas. Where a plan is
  too crowded for all, those in an alarm or a warning, or whose value is not current, say everything and the rest their names; a point with no room for its name
  gives it on hover, and a line under the board says how many there are (`ub-labels-left`, labels `labelsLeftOut` and `labelsNameOnly`).

### Fixed

- A marker drawn as a point, once more parts are in view than are kept as page content, stays where it is and as wide as it was. It was drawn at the middle of the
  part's box and as wide as the box is high, though a marker with no `labelAt` has its point at the left.

## [0.64.0] - 2026-12-31

### Added

- A template element is styled by class words — the utility classes of Tailwind CSS, in the skin's colours, fonts and radius:
  `class="text-3xl text-muted bg-tone/10"`. CSS in `style` is for what no word says, and wins. The compiler (`@unocss/core`, MIT) is a new
  dependency, about 66 KB compressed, loaded when a board first draws such an element.
- An element knows the status it is in without a binding: `text-tone`, and `<status>:` before a word for that status only
  (`down:line-through`). Each item of a list whose `items` have a `state` has its own, and a status's `emphasis` is drawn. `"state": "<field>"` on
  the part says which field where several have one; the check asks for it.
- `skin.looks` names class words used more than once.
- `skin.palette` takes the tones: `{ "alarm": "#d8232a" }` is that tone's colour in every widget, link, ring and element of the board.
- `@iyulab/u-board/classes`: `classAdvice(board)` names class words nothing answers for, and words worth a look.

### Changed

- An element's class that its own `style` has no rule for and that is a utility's name (`flex`, `hidden`, `p-4`) is now drawn as that utility.

### Fixed

- The stripes behind a symbol whose status is hatched show in Firefox, which drew a few thin lines of them.
- A link, line or path whose `flow` names a field keeps the form of its status: one in a `hatch` status is dashed. The field took the
  form's place, so that a cut line was drawn solid while nothing travelled along it.

## [0.63.0] - 2026-12-31

### Added

- A click on a category of a `chart.bar`, `chart.line`, `chart.area` or `chart.waterfall` hands its item on, as a click on a row of a table does:
  `{{key}}` and `{{field}}` in what the click does are the item's. It is pressed anywhere in its band or from the keyboard, and where the click
  sets a variable the category chosen now is picked out. A chart split by `color` hands on only the field on its axis; which series was pressed is not told.
- `withBase(board, base)`, and `base` on `BoardView`: what an app gives all its boards — statuses, symbols, elements, presets, data reads, a skin — laid over a board as it
  is opened, so a change to it reaches the boards saved before. `base.open` names places a board may say for itself; `differsFromBase`,
  `baseNames` and `isOfBase` tell what is whose.
- The check advises where a `{{field}}` stands in words that read none — a shape's `text` or `label`, the `label` of the boxes a rule draws,
  which writes only `{{key}}` — since it is drawn as it is written.
- The check advises where a canvas's boxes are written as two corners, `[left, top, right, bottom]`, and gives the first that reaches past the
  canvas as `[x, y, width, height]`.

### Changed

- Requires `@iyulab/u-widgets` `^0.62.0`: a table wider than its place fades the edge toward its hidden columns. An app that names the widget
  library itself raises it with this one, so that a page has one copy.

### Fixed

- An item placed by its data's fields over what is drawn under it — a dot on a plan — is not called an overlap. Two such items on each other still are.

## [0.62.0] - 2026-12-30

### Changed

- Bars and points take the colour of their value's status. A `chart.bar`, `chart.waterfall`, `chart.line`, `chart.area` or `chart.scatter` of one
  series whose `y` field has a `state` is drawn in it, as a table's cell is; it was drawn in the series' colour. A line and a fill keep that
  colour, a chart that gives `colors` keeps those, and the check advises where several series leave a state unshown.
- Requires `@iyulab/u-widgets` `^0.61.0`. An app that names the widget library itself raises it with this one, so that a page has one copy.

## [0.61.0] - 2026-12-30

### Added

- `empty` takes words: a chart, a `table`, a `list`, a `bar-list` or a `status-grid` shows them in its place while the list it reads has no
  items (`true`: the usual ones in the viewer's language). A list that could not be read is not said to be empty. `false` still leaves the part out.
- From `@iyulab/u-widgets` 0.60: `color` on a `chart.bar`, `chart.line` or `chart.area` draws a series for each value of that field, so rows of
  one value per category and group are stacked and coloured as they come; and a line of `referenceLines` across an axis of times stands at its time.
- The check advises on a chart that is told to `stack` and has one series.

### Changed

- Requires `@iyulab/u-widgets` `^0.60.0`. An app that names the widget library itself raises it with this one, so that a page has one copy.

## [0.60.0] - 2026-12-30

### Added

- `BoardView` and `ViewerPage` take `pointAt`: parts to point at for now, by id, each with a ring and an optional short label, the others faded and the view moved to them — for an answer given beside the board. It works on any board, prepared widgets and elements alike, and nothing of it is in the document. On a canvas nobody has moved meanwhile the view goes back when it ends; `dim: false` and `reveal: false` leave out the fading and the moving.
- From `@iyulab/u-widgets` 0.59: a `chart.waterfall` that reads as a statement of profit and loss — `connectors`, `showLabel`, `unit`, `xFormat`, `yFormat`; `valueAxis: false` on a bar, line, area or waterfall chart whose marks carry their values. A chart's `selectable` and `selected` are not options of a board: a press on a category reaches nothing in one yet.

### Changed

- Requires `@iyulab/u-widgets` `^0.59.0`. An app that names the widget library itself raises it with this one, so that a page has one copy: two copies of it register the same elements, and the page fails. A bar, a meter or a gauge goes to a new value in a short transition instead of jumping, and not where the reader asked for less motion. In `chart.waterfall`, `colors` is increase, decrease, total.

### Fixed

- From `@iyulab/u-widgets` 0.59: a script address behind a control character is not linked to; a waterfall that falls below zero is drawn below it; a chart's labels, scales and gaps are drawn for a dark board.

## [0.59.0] - 2026-12-29

### Changed

- While a polling board is not updating — nothing has arrived for two intervals, which the line above it says with the time — its parts no longer say so each: a last known value stays drained of colour, without a dashed frame and a tag of its own. A part with no value keeps its frame. A board where only some parts are held is drawn as before. For a host that draws parts itself, `GridBoard` and `toCanvasKit` take `notUpdating`.

### Fixed

- With `pollIntervalMs`, `BoardView` follows the lists its parts are made from (`each`) while the board is open: an item that comes is drawn, one that goes is taken away, and a place read from an item's fields moves with them. It read each list once, so a new item was never drawn and one the source no longer had stayed as `disconnected`. The choices made on the board stay, and so do the items while the source does not answer.

## [0.58.0] - 2026-12-28

### Added

- `"scroll": "y"` on a grid item that holds a `canvas`: the canvas is drawn as wide as its cell and scrolled, instead of fitted whole, so a long list laid out on it keeps its size (`"x"`: as tall as the cell, scrolled across). `fixed` is how much of it stays while the rest moves — a heading, a time scale. It needs a `height`.
- A row an element's template repeats can say which one it is: `data-ub-value` beside `data-ub-event`, read as `{{event.value}}` in what the trigger does. A press on such a region may set a variable, and the region chosen is marked (`data-ub-chosen`) and said to assistive technology.

### Changed

- A press on a region of a template element is heard every time, as a click on a part is. It was held to one a second, with the events a script element raises.
- For a host that draws parts itself: `elementListeners` gives, for each event, what a press on its region sets, in a `Map` where it gave a `Set`; `FiredEvent` for an element event may carry the `press`.

## [0.57.0] - 2026-12-28

### Added

- `subtitle` on every part a widget draws: a second line under its title, with `{{field}}` as in the title. A `stat` writes it under its figure; a `gauge` with one draws its title over the dial. It was read on a `status-card` and a `header` only.
- `"grow": true` on a grid item: its row takes the height the board leaves free in its container, shared evenly among the rows that grow. A cell that holds a grid grows in all of its rows.
- From `@iyulab/u-widgets` 0.58: a chart's `colors` as an object that pairs a value or a series with its colour — a value the board gives a word (`names`) is written as the source has it; `showLabel: "total"` on a stacked `chart.bar`; `viewAsTable` on every chart, and a table of its values for a screen reader; `layout: "inline"` on a `bar-list`; the formats `date:short` and `date:weekday`.

### Changed

- Requires `@iyulab/u-widgets` `^0.58.0`. An app that names the widget library itself raises it with this one, so that a page has one copy. Names beside a pie and the label of a lone reference line stay on the canvas, and a chart's values can be read by a screen reader.
- A `gauge` part's `subtitle` was the widget's option of that name and replaced the title in the dial. It is now the line under the title.

### Fixed

- A `chart.*` part draws a field the source holds under another name (`"at": "/n"`) or deeper in its item (`"at": "/drill/depth"`). The chart looked for the field's own name in the rows and drew nothing.

## [0.56.2] - 2026-12-28

### Fixed

- A `grid` in a cell that holds an `each` part draws however many items the list has. A seventh row, a row the count left short, or a cell beside it with another number of rows took the whole board away with an error. A row left short is filled by its last item, and the last row of the shorter cell spans the rows left.
- While the code of the charts loads, a `chart.*` part waits in its place as a part does whose values have not come. It showed «module not loaded» with the widget's JSON; that card is now for a load that failed.

## [0.56.1] - 2026-12-28

### Fixed

- A value whose source is still being read (`pending`) is asked for again within three seconds, and so is a list. It stood as «Reading» until the next poll, and for good on a board that does not poll.

## [0.56.0] - 2026-12-28

### Added

- A board shows itself while its sources are read: after a fifth of a second its parts stand in their places with their titles, and each is filled as its own source answers — a slow source holds back only what reads it. A part made per item of a list that has not answered stands once. `BoardView` was empty and `ViewerPage` a line of text until every value had come. The surface is `aria-busy` meanwhile, and `onBoardState` is first called when every part has answered. `useResolvedDocument` gives the same with `inParts` (`soFar`).

### Changed

- `BoardView` keeps the board on screen until the one that replaces it is drawn; it went blank at every new `board` object. To show another board altogether, give it another `key`.

### Fixed

- A field's `names` reach every word a chart writes: the rows, labels and legend of a `chart.gantt`, the slices of a `chart.pie` and a `chart.funnel`, the groups of a `chart.scatter`, the cells of a `chart.heatmap` and the axes of a `chart.radar`. Only a category axis and a treemap had them. A gantt's `categories` still name its rows as the source writes them.
- On a board with `density: "compact"` every framed part has the compact inset. A chart's frame kept the regular one, so its title stood further in than those of the tables beside it.

## [0.55.0] - 2026-12-28

### Changed

- Requires `@iyulab/u-widgets` `^0.57.0`. An app that names the widget library itself raises it with this one, so that a page has one copy. Five colours of a chart's light palette are darker, each 3:1 against a white page; a board that names its colours, and one with a dark skin, is unchanged.

### Fixed

- On a page with `style-src 'self'` the bars of a `bar-list`, a `progress` and a status card's meter have their length. Every bar was drawn full.
- A stacked bar with `showLabel` writes a value only where its segment has the room; a segment of zero wrote `0` over its neighbour's edge. The tooltip still has every value.
- The figures `lastValue` writes on lines that end close together stand apart. They were written over each other.
- The time axis of a `chart.gantt` names its months in the board's language. They were English on every page.
- A printed chart is whole and in the light colours. It kept its width on the screen, and its right part fell off the paper.

## [0.54.1] - 2026-12-28

### Fixed

- `validateBoard` says nothing of the `since` of an `unchanged` that has none, in a read without a `time`. It gave a hint about a field named "undefined"; the board was accepted.

## [0.54.0] - 2026-12-28

### Added

- `unchanged` without `since` on a field of an HTTP read: `"unchanged": { "limit": 600 }` judges the value by what the adapter reading it has seen (`ResolvedBinding.unchangedSince`), for a source that does not say when a value last changed. An adapter that remembers nothing leaves it unjudged.

### Changed

- A value marked `unchanged` says how long ago it last changed — «Not changing · 7 hours ago» —, on its mark and in its description. It said how long ago it was observed, which for such a value is a moment ago. A `ResolvedWidget` carries the time as `unchangedSince`.

## [0.53.0] - 2026-12-28

### Added

- A click opens an address the item holds: `"url": "{{href}}"` in an `open-link`, the field alone, on a part made per item or on a row of a `table` or a `list`. The data chooses where such a link goes, so it opens only at an origin the host names in `linkOrigins` — none when it names none —, on a click only, and only a whole `https` address without a user name or password (`http` on the viewer's own machine). `dataLinkFor`, `triggersThatAct` and `isDataLink` are in `./picture` for a host that draws a picture its own way.

### Fixed

- A click on a row of a `table` whose action reads a field inside an object of the row (`"at": "/source/id"`) does what it says. It did nothing.
- `validateBoard` refuses a variable in the address of an `open-link` (`"{{$site}}"`, `"https://{{$host}}/"`) when the board does not list its values — its options are read from a data, or it is of a `kind`. Such a value chose the site the link went to. It fills the path, query or fragment, as an item's value does; a variable whose options the board lists may still be anywhere.

## [0.52.0] - 2026-12-27

### Added

- A part reads a list inside one item: `"of": "pumps[P1].readings"` (or `"pumps[$pump].readings"`), where the field `readings` says what its items' fields mean with `items`. A chart or a table then draws the rows that item holds — the detail of a chosen item, from one read. Before, the only parts that could read such a list were the ones a group makes per item of it.
- A field can say how long its value may stay the same: `"unchanged": { "since": "changedAt", "limit": 600 }` marks a value the source calls current but that has not changed for longer — a stuck sensor — as `stale` for the new reason `unchanged`, in the look of a late one, its colours kept. `since` names the field holding when the value last changed, as the source says it (`unchangedSincePath` of an HTTP reference); an adapter of one's own gives `ResolvedBinding.unchangedSince`. Where neither says, the value is not judged. A late value stays `lagging`. A map of texts by `QualityReason` needs a word for `unchanged`.
- A chart's reference line can read its value: `{ "of": "limits", "value": { "field": "max" }, "label": "{{name}}" }` draws a line per item of a list, `"of": "limits[A]"` that item's own, and a field computed over a list (`derive`) one line of it — an average, say. A line whose value has not been read is not drawn, and the chart carries the mark of the read that failed. In a view document an item field can be a text of the item (`ItemField.text`).
- `empty: false` on a part that reads a list (a table, a list, a chart, …): the part is left out while its source answers with no items. In a grid the items after it move up; on a canvas its place stays bare and a link to it is not drawn. A list that could not be read, or is only the last one known, is not empty — the part stays, marked. An editor built from the toolkit draws it with `showHidden` (`GridBoard`, `toCanvasKit`). In a view document it is `hideEmpty`.
- A click on one row of a `table` or a `list`: a `click` trigger on the part that writes `{{key}}` or `{{field}}` in what it does (`open-link`, `set-variable`, `go-to-board`) is about the row clicked, as it was already about the item of an `each` part. The rows are what is pressed, by a pointer or the keyboard, and the part is no button. Such a trigger was refused before, so no board means something else now. `rowsClickableNow` and `actionsForRow` (`./picture`) are its two rules for a viewer of one's own.

### Fixed

- An item named by its place, in a list with no `key`, is read with its own `time`. The time was looked for at the top of the answer, and the part read `disconnected`.
- In a grid, an element with a `click` trigger and no words in its drawing is named by its part id, as on a canvas. It was a button without a name.

## [0.51.1] - 2026-12-26

### Changed

- `validateBoard` refuses a `format`, `xFormat` or `yFormat` of a part that the widgets do not read (`"xFormat": "month"`), as it does a field's `format`. The chart wrote the plain value and nothing said why. To write a category in words, give the field `names`.

### Fixed

- A template element with a `click` trigger has a name whatever its markup starts with. Drawn in an `<article>`, `<main>`, `<figure>` or `<nav>` it was a button without a name in 0.51.0: a browser does not look into those for a button's words. What the element's CSS hides is left out of the name.

## [0.51.0] - 2026-12-26

### Added

- `members` on a data read: `list` points at an object keyed by names (`{ "press": { "kw": 40 }, … }`) and is read as a list, one item per member, its name in the `key` field. For members that are plain values (`{ "p50": 0, "p90": 70 }`), `{ "value": "<field>" }` names the field each goes in. Charts, tables, one item (`lines[press]`), `each`, `where` and `time` read it as any list. `HttpRef` carries it as `members`, and `readHttpRef` reads it. Without `members` an object where a list goes is no list, as before; the messages that say so now name `members`.

### Fixed

- On a page whose content security policy refuses inline styles (`style-src 'self'`), a grid keeps its columns and a template element its drawing. `styles.css` now holds the grid's rules, so linking it is enough; an element's CSS and the `style` in its markup are set through the DOM. Parts stood in one column, and an element drew bare — a circle filled black, words out of place. The guide says what such a page needs.
- A trigger reads a status an element binds (`"<field>.status"` or `"<field>.tone"`), named by `field` in `when`, `enter` and `leave`. `validateBoard` accepted such a trigger and `drawBoard` refused it.
- A template element with a `click` trigger is a button named by the words in its drawing. It was announced by its part id — `planet/earth` for one made per item. A drawing without words keeps the id.

## [0.50.0] - 2026-12-26

### Added

- `change` and `polarity` on a `stat`: how much the value moved, read from a field and written with that field's unit, with an arrow from its sign and — with `polarity` — the good or bad colour.
- `flow` on a link, and on a `line` or `path` shape: dots travel along it, always (`true`) or while a field of what it reads is true — a belt that runs, a pipe that carries. They stand still for a reader who asks for less motion.
- The frame `glass`: a see-through pane that blurs the drawing under it.
- `segments` as a form of a status card's `meter`, a `bar-list` and a `gauge` — a scale cut as an instrument's is — and `lastValue` on `chart.line` and `chart.area`, the newest value written at the line's end.
- The trigger action `set-variable`: a click on a part gives one of the board's variables a value — written out, or the `{{key}}` or a field of the item clicked — and what reads the variable is drawn again. The part chosen is marked, and is a pressed button to assistive technology. `BoardView` draws the choice itself and tells it to `onVariable`; `ViewerPage` tells it to its host.
- `variables` on the trigger action `go-to-board`: values for the variables of the board gone to, by name — written out, this board's own (`{{$name}}`), or the `{{key}}` or a field of the item clicked. `onNavigate` hands them to the host.
- `drawBoard` answers `unread`: the data a part is made per item of that gave no answer, with the reason.

### Changed

- Requires `@iyulab/u-widgets` `^0.56.0`: a status card without a title draws its state, readings and meter; it was left blank, values and all.
- What a part only remembers is drawn as remembered: while its source does not answer, or the page has stopped updating, the drawing inside the frame is faded and without colour. The dashed frame said so already, but a status word or an "0 min ago" inside it still read as the source's word of now. A value that is late (`lagging`) is the source's latest and keeps its colours.

### Fixed

- `BoardView` says above the board when a list that parts are made per item of gives no answer, and with `pollIntervalMs` asks for it again. Those parts were missing without a word, and stayed missing after the source came back.
- A list the source wrote as `null` has no items when a `where` picks among them, as it had without one. It read as a value not found.
- The ring of `highlight` follows the rounded corners a skin gives the parts.
- `dim` fades a part laid out by a grid too, not only one on a canvas.
- A trigger on `enter` or `leave` no longer fires on a part that reads something else because a variable changed.

## [0.49.0] - 2026-12-26

### Added

- `onUnplaced` is told, beside how many items a place by fields left out, a `frame` that would place them all; `drawBoard` answers it as `frames`.

### Changed

- A canvas that declares its `size` is framed by it: the viewer, a canvas cell of a grid and a drawn picture show the whole declared area, edge to edge, with no margin added. A part placed at the edge of a 1600 × 900 board now reaches the edge of a 16:9 screen; parts placed within margins keep them. A canvas without a size is fitted to what is on it, with a margin, as before.
- Requires `@iyulab/u-widgets` `^0.55.1`. Plain spreadsheet number codes (digits, thousands, `%`) are read in every `format` without an import, and the check advises only on the other codes. An arc gauge opens at its foot; the values written beside a chart's marks have no outline; a `change` without a `trend` shows the direction of its sign. The options that version adds (`segments`, `glass`, `lastValue`) are not words of the board language.
- The rulebook teaches how a board should look — one visual idea carried through, a hero figure, clear sizes of type, one grid, a second and third look at the picture — and how an element's markup is written: sections, number formats, and that `"<field>.status"` is the name to use as a CSS class while `"<field>"` is the label. It used to tell writers to prefer a built-in part and said nothing about looks. Its worked example draws an element per item.

### Fixed

- The check says, of a `label` given `text`, `content`, `label` or `value`, that its words are its `title`. It listed the options of a label, which do not include it.
- A `table` that leaves `show` out shows the fields its data declares, under their labels. It showed every key an item holds — with keys the library adds for its own use (`status$tone`) among them.
- A `gauge` whose source has not answered draws an empty scale and `—`. It was drawn as a reading of 0.
- A grid's cell draws no surface of its own under an element or on a board whose skin gives its parts a frame: it was a box around a box.
- The check refuses `show` on a part that reads no data. The part was drawn empty.
- A value or a list that is not where a read looks for it says where in the answer there is one (`there is one at "/value/who"`), or what the answer holds; it only said it was not found.
- The check refuses a `{{hole}}` in an element's `style`. CSS is taken as written, so the browser dropped the declaration and what it drew was gone with nothing reported.
- The check refuses an element that reads a whole list and binds a field of its items. No value was ever found there, and the element stayed empty; the message says how to draw one element per item, or the whole list in one.

### Removed

- The advice that a `template` element "draws no shape of its own": a look of its own is a reason to draw one.

## [0.48.0] - 2026-12-24

### Changed

- A `chart.bar`, `chart.line` or `chart.area` takes what the fields of its `y` declare, as a table and a list do: each series is named by its field's `label`, and the value axis, value labels and tooltip are written in the fields' `format` (or `digits`) and `unit`. What the part says itself — `series[].label`, `yFormat`, `unit` — still wins. Before, the legend showed the raw field name and the values were unformatted. Fields that do not agree on a format or a unit leave the axis plain, and the check advises it.

### Fixed

- A chart, a table, a list, a bar list or a status grid whose read finds something other than a list — an object keyed by names, `{ "p50": 0, "p90": 70 }` — is `disconnected` for the reason `format`, with a message that names what was found. Its reading was `live` while the widget drew an error, so a host that watches the board's state saw a healthy board.
- The check advises on a field `format` written as a spreadsheet number code (`"0.0%"`, `"#,##0.0"`). It is read only in an app that imports `@iyulab/u-widgets/components`; elsewhere the value was drawn as the source wrote it, and the check said nothing.
- A `status-card` and a `header` write the value of the field that gives their state when that state comes from bands of a number (`["behind", 100, "up"]`). Before, only the status word was drawn and the number was left out without a word. A card whose `meter` shows that field does not write it twice.
- A formatted value whose source has never answered is written `—`, not `0`, and a `status-card`'s `meter` is not drawn before it has a value.

## [0.47.0] - 2026-12-22

### Changed

- Follows `@iyulab/u-widgets` `^0.54.0`: the value of a chart's reference line that has no label is no longer cut off at the plot's right end (on a wide chart `26` showed as `2`). An app that also uses `@iyulab/components` needs its version 4: it is what the widget library's optional peer now asks for.

### Fixed

- The check refuses a chart, a list, a table, a bar list or a status grid that is given one item — `"of": "<data>[<key>]"`, a part or a group made once per item of keyed data (`each`), or a part inside such a group that reads what its group reads. These kinds draw rows: given one item they drew the widget's «invalid spec» card, and a bar list, a status grid and a histogram drew an empty card that reported no problem, on boards the check had accepted. The message says to read the data and keep the rows with the data's `where`, and which kinds show one item.

## [0.46.0] - 2026-11-26

### Changed

- Follows `@iyulab/u-widgets` `^0.52.0`. Nothing is drawn differently.
- On a screen that cannot hover the zoom buttons are no longer drawn on their own: two fingers pinch the board, which `@canvas-kit/viewer` 0.12 does and the library now takes at `^0.12.0`. The `zoomButtons` option of `ViewerPage` and `canvasButtons` of `GridBoard` still draw them on any screen.

### Fixed

- A field whose value is a list of codes (`["erp", "wms"]`) is now named code by code through the field's `names` and read as one text joined by ` · ` (`ERP · WMS`); before, the whole list went through the map as if it were one value, so a row showed the `"*"` name for every list, or the codes unnamed and run together with nothing between them (`erpwms`).
- A template element no longer replaces its drawn parts when a redraw comes out the same. On a board that re-reads its data on an interval (`pollIntervalMs`), the refresh used to rebuild every part, so a press that began on a part ended on one that was no longer in the page and the browser fired no `click`; the part under a pointer — and the focus a keyboard user holds on a listened region — now stays put.
- A `click` trigger is no longer held to «once a second». Choosing one part after another within a second used to drop the later presses without a word, though every one reached the viewer; the limit stays on state changes (`enter`, `leave`) and element events, where a flapping value or a looping element is the risk it guards against.
- A chart's category axis follows the `names` of its `x` field, as a table, a list and a stat already do: a field whose values are `1`, `2`, `3` and whose `names` say `Jan`, `Feb`, `Mar` is labelled with the names, not the codes.

## [0.45.0] - 2026-11-19

### Added

- `board.fonts`: web fonts a board loads once — `[{ "family": "Noto Sans KR", "src": "https://…" | "data:font/woff2;base64,…", "weight"?: 400, "style"?: "normal" }]`, up to eight. The viewer registers each with the page's font set before the board's text is drawn, so `skin.font`, `skin.display`, `skin.mono` and a template element's CSS name the family like an installed one (text is drawn in the next family of its stack until the face has loaded). `validateBoard` refuses a family that is not one name, a source that is neither an `https://` address nor an inline `data:font/…` URL, a weight outside 100–900 and an inline font over 300,000 characters; the schema and the rulebook carry it. The board only names where a font comes from — which origins may serve one is the host page's (its content security policy `font-src`); a font's licence is its author's. `ViewDocument` carries it as `fonts`.

### Changed

- **The viewer no longer draws the zoom buttons.** A canvas board and a grid's canvas cell have a right-click menu instead — «zoom in / zoom out / fit to view», raised too by the ContextMenu key and Shift+F10 — and `0` fits the board when the board itself holds the focus (beside the `+` and `-` it already took). The browser's own menu stays on a link, an input and selected text, and with Shift held; the menu is a `role="menu"` with arrow keys, Home and End, Escape (focus goes back to the board) and a press elsewhere closing it. Two `ViewerPage` options: `contextMenu` (default `true`; `false` for a board that is only to be looked at — a kiosk, an embedded frame) and `zoomButtons` (default `false`; `true` draws the buttons as before). `GridBoard` takes `canvasControls` (the menu and the `0` key; the buttons on a screen that cannot hover) and `canvasButtons` the same way. On a screen that cannot hover (a finger, `(hover: none) and (pointer: coarse)`) the buttons are still drawn, because there is no right click — until the viewer pinches (`@canvas-kit/viewer`). New label `viewMenu` (the menu's accessible name). `ViewControls` is unchanged and stays what an editor draws. There is no switch back to the old default: a host that wants the buttons passes `zoomButtons`.
- `check-vectors.json` holds three boards for `board.fonts` — one at an `https://` address, one at a plain `http://` address, one whose family names several families — so a host's own engine can try the font rules the check holds.
- Follows `@iyulab/u-widgets` `^0.51.0`: a table orders its text columns with digit runs read as numbers (`A-2` before `A-10`), a column's `align: left | right` reads as the start / end of the line, so it flips in a right-to-left page, and a header with a clock no longer draws a second time when its spec is given after it is on the page.
- A JSON Patch `remove` of a member that is not there now says what its parent does have and that the patch can be sent again without the operation — `nothing at /parts/fro — /parts has header, map; "remove" takes out a value that is there — if this operation was not meant, send the patch again without it` — as `replace` and `add` already refuse. A refused patch still changes nothing.
- The rulebook an assistant reads (`boardRulebook`) is 87 characters shorter: two sentences the rest of it already says — what a data read's `ref` takes, and that there is one way to write each thing — are gone. Nothing it asks of a board changed.
- The example board in the rulebook is printed one entry to a line, the same board in about 470 fewer characters; the rulebook stays well under its length limit.
- The zoom controls a canvas cell draws in a grid carry the class `ub-grid__canvas-controls`, so a picture of the board can leave them out.
- The check refuses a placed box with a side under 8 canvas units. A `size` written as a scale — `"size": [1, 1]`, where it is `[width, height]` in the canvas's own units — was accepted and drew the part as a dot, with nothing in the check to say why; a model writing a board without a picture to look at could not see it. The message names the box's size and the canvas's size and says a size is not a scale or a ratio. It covers a box written by hand (`[x, y, width, height]`), the `size` of items placed by their fields, and the `cell` of a flow. A point (`[x, y]`) is still a point.
- The check refuses a template — `"{{key}}"`, `"{{name}}"` — where an option names a field of each item: a bar list's or status grid's `label` and `value`, a list's `primary` and its other lines. A part given a template finds no field of that name and draws no row: an empty list on a board the check had accepted. The message names the field to write, and for `{{key}}` the field that names the items. A plain `"key"` stays advice, as before.
- The check holds a chart's list settings — a reference line, a series — to the fields the widget reads, and to a list: a field the chart does not know (an ECharts-shaped `yAxis`, `lineStyle` or a `label` object on a reference line) was dropped by the chart without a sign, and `referenceLines` written as an object stopped the chart, which drew nothing, on a board the check had accepted. The message names the field and what an item takes (`axis, value, label, color, style`), and a value of the wrong kind. The fields come from the widget library's own table, carried in the generated catalog with the rest of what the check takes from it. Needs a widget library that carries the fields of a list option (the version after 0.49.0): until the catalog is regenerated from it, the check's copy and the library disagree.

## [0.44.0] - 2026-11-08

### Added

- The check's refusal of a row that does not fill a grid in a cell says how a span is counted there (a twelfth of the cell, so a row adds up to 12) and how far the row is short: "widen an item of that row by n, or add one". In a repair of 13 boards that had it, the refusal was cleared in 25 of 39 attempts (9 of 39 with the message that only said how much the row took).
- A grid item written as a pair with an object in it (`[{ "grid": … }, 4]`, `[{ "canvas": … }, 8]`) is refused as one item with a message that says what a cell holding a canvas or a grid is (`{ "canvas": { … }, "span": n }` or `{ "grid": [ … ], "span": n }`), where it was read as a part named `[object Object]`. In a repair of 19 boards that had it, the refusal was cleared in 38 of 38 attempts (33 of 38 before).
- The check's refusal of a group whose `parts` is not an object says what it is written as: `{ "<id>": <part>, … }`, the parts themselves, each placed in the group's `place` — a list of ids draws nothing. A model that wrote `parts` as a list of part ids kept doing so after being told only that a group needs `parts`; with the shape in the message, 27 of 27 repairs wrote it as an object (3 of 27 before).
- The check's refusal of a part made per item of a data list inside a group (`each` on a part of a group) says where such a part goes: on the board canvas, placed there by a rule at the panel (`"flow": { "at": [x, y], "cell": [w, h], "columns": n }`). Repairing a refused board with the earlier message cleared the refusal in 13 of 39 attempts and the whole board in 6; with this one, 35 and 24.
- The check's refusal of an element prop written in a part's `props` with the wrong kind of value says what to do when the same prop is already in `bind`: leave it out of `props` — a model that copied the prop's declared type (`"dies": "list"`) into `props` kept it after being told "props hold a fixed value", and cleared it once the message said the data fills it (27 of 27 repairs, 24 of 27 before).
- The check's refusal of a field that has to give a state and has none (`state` of a row colour, of a bound reading, of a shape) says how to supply one: `"fields": { "<field>": { "state": { "<value>": "<status>" } } }`, or `"raw"` when its values already are status names. It named only what was missing — the most repeated refusal in first attempts at a board.
- The rulebook says an element's name is lowercase with hyphens (`wafer-map`): a model writing a board from it named elements in camelCase in most first attempts at a board that needs one, and the check refused the name. In a repeat of that attempt (eight answers) none did.
- A part that shows a text or a number — a figure, a status card's reading, a state's word, a label's text — draws no value when the read answers an object or a list, instead of the text `[object Object]` with its quality `live`: the reading is `disconnected` for the reason `format`, its `message` says to name where in the answer the value is (a `valuePath` on the read, or the field's own pointer), and the prop keeps its static value. The picture marks such a binding `scalar` (`Binding.scalar`); a binding without the mark, and what takes a structure (an element's data), take what the source answered, as before.
- The check says, as advice, that a marker that draws a symbol puts its words under the symbol, so its `labelAt` (the side of a point's words) changes nothing on it.
- The check says, as advice, that a `stat-list`, `gauge`, `list`, `bar-list` or `header` shows a field's state by its colour only: when the status the field maps to has an `emphasis` (hatch, blink, invert …), that emphasis is drawn on a stat, a status card, a table row, a status grid or a marker, and these five draw none of it — the board's second channel for that status was not there, and nothing said so. The same for a `table`: a status's emphasis is drawn on a row (the field the table names as its `state`), and the state of any other column is drawn in its cells by colour only.
- A `box` that shows a state (`of` and `show`) draws its status's emphasis on its outline, as a link and a path already did: `hatch` makes the outline dashed, `blink` dots that travel along it, `invert` twice as thick (the colour and a `tone` fill's hatch were all it took before, so a box with those states looked the same in every one of them). A view document's box shape takes bindings for `dash` and `strokeWidth` too (`SHAPE_BINDABLE`), read as a line style's word and a positive number.
- The check says a part's `titles: "band"` or `"tab"` changes nothing on a `stat`, `status-card`, `gauge` or `header`: those draw their own title inside themselves, and the band and the tab are drawn around the title of a stat list, table, list, bar list, status grid or chart. It was accepted and the title stayed plain.
- The check says a palette's `paper` changes nothing where the board draws no frame — no skin `frame`, no part of its own, and nothing else that reads the paper (a band or tab title, an element or a symbol, a background picture): the parts stay transparent on the board's background, and nothing said why.
- The check says `"key"` is not a field where an option names a field of each item — a bar list's or status grid's `label` and `value`, a list's `primary` and its other lines: the part draws nothing for it, and the message names the field that does name the items (`key: "id"` on the data → write `"id"`). Advice, not an error: an item may have a field called key.
- A `table` part takes `header: false`: the rows alone on screen, with no column headers (they stay in the page for a screen reader, and a column cannot then be sorted by clicking its header). Needs a widget library that has the option (the version after 0.48.0).
- The check says a skin's `radius` changes nothing under a frame with square corners (`bevel`, `well`, `block`, `double`) — it was accepted and the corners stayed square, with no word of why.
- A `stat-list` takes `numerals` (`scale`, `weight`, `face`) for its values, as a `list` and a `status-card` do. The scale and the weight need a widget library whose `kv` reads them (the version after 0.48.0); the face reaches it already.
- A status takes the emphasis `strike`: the words it shows are struck through in its colour — a cancelled flight, a withdrawn order, a retired machine — on a table row, a status card, a stat, a status grid cell, and a marker's label. A link's line and a shape's outline have no words to strike and draw as they did. Needs a widget library that reads `strike` on its own widgets (the version after 0.48.0); an older one draws the item with no emphasis.
- `numerals.face` (`plain` · `mono`) of a skin, and of a `stat`, `list` or `status-card` part: `mono` draws the figures in the skin's own `mono` font, digits of one width — a table's right-aligned column, a bar's value, a gauge's reading, a metric's figure. The widget library already read one font token for every figure and nothing a board said set it; the board still names no font here, only which of the two it has.

### Fixed

- A board in a box that is as wide as the window prints fitted to the paper, not to the screen it was on, and its text can be selected again when the host asks for it through `style`: the viewer pin is `@canvas-kit/viewer` `^0.11.0`, which measures the box again when printing starts and gives `user-select` back to the host.
- A `chart.treemap` part takes the `name` and `value` options the rulebook gives every chart: it drew nothing — with an empty report — for a list shaped any other way than `{ name, value }`, because the library's treemap takes no mapping. The part now gives its rows `name` and `value` from the fields it names; a treemap whose rows are already `{ name, value }` is as it was.
- A skin's `palette.ground` is drawn: it is the colour of a text shape that has no tone of its own — the words written on the board's own background (`palette.backdrop`), which stayed in the theme's text colour whatever the backdrop was. It was accepted and checked, and the check said it was not drawn yet; that notice is gone.

### Changed

- The check's advice (`checkBoard`, `sourceAdvice`) gives the same finding in full three times and counts the rest in one line (`BoardFinding.count`): a board whose hundreds of data reads name the same unknown source was answered with a line for each — 85 kB for 520 reads. A finding made fewer times is left as it is.
- The check refuses a `stat` or a `gauge` with no field to draw — no `show` — and a `status-card`, `stat-list` or `bar-list` that has neither a field (`show`; for a card also `state` or `meter`; a bar list may name its field as `value`) nor a `title`. They were accepted and drawn empty, a `stat` as "[object Object]" and a `gauge` as "NaN", with nothing in the board saying why. A card, a list or a bar list with a title and nothing else is a titled frame — the skeleton of a window or a button — and is left alone. A `table`, a `list` and a `status-grid` still take their columns, lines and cells from the data when `show` is left out.
- A chart part takes the fields its chart reads and no others: `x` and `y` on a bar, a line and an area, `label` and `value` on a pie and a funnel, `axis` and `y` on a radar, and so on, as the widget library names them (`chartMapping`, read from the catalog). Every chart was said to take all fifteen field words, so a pie's `name` or a bar's `group` was accepted and changed nothing — the pie drew its slices without names. The check now says such a word is not an option of that chart and lists what the chart takes, and the rulebook's table names each chart's fields on its own row (the sentence that gave every chart all fifteen is gone; the rulebook's budget is 19,600). A treemap takes `name` and `value`, which the board reads itself. The picture of a board that carried such a word is the same as before; the board now has the error.
- The advice on a `template` element that draws no shape of its own says to use a built-in when one shows the thing, and says in the same sentence that the element is the right choice when its look is one no built-in option gives (its own type size, tracking, gradient or colour) — it read as a rule against such an element. The rulebook's sentence on the look no longer says parts set no fonts or colours: a built-in part sets none, an element's own CSS may.

## [0.43.0] - 2026-11-05

### Added

- A box or a path can be filled with no state: `fill` (`tone`, a tint of the shape's own `tone`; `hatch`, lines of it) without `of` and `show`, and `width: 0` draws no outline around a filled box or path — a wash of colour, a cut of ground, a patch. Before, `fill` needed a state to read and a shape always had an outline.
- A `table` with `state` draws each row in its status's emphasis as well as its tone — `invert` (the tone as the row's ground), `hatch`, `blink` (its mark) — where a status names one. Needs a widget library that reads `mapping.emphasis` on a table (the version after 0.47.0); an older one draws the row in its tone only.
- A part a widget draws takes its own `frame` (any frame, or `none`) and its own `titles` (`plain`, `band`, `tab`), in place of the skin's — one panel in a block frame, one title as a tab, one plain under a skin that bands them. It was `frame` for a status card only, and the skin's `titles` for every part or none. A part the board draws itself (marker, label, legend, group, element) has neither. The widget library's own spec check also reads `frame` as an option of every widget now (u-widgets next version).
- A link whose status has the emphasis `blink` is drawn as a dotted line whose dots travel along it, from `from` toward `to` — as the documentation already said; it was a still dotted line. They stand still — a dotted line, apart from a dashed one — for a reader who asks for less motion, and in an editor. A line or a path that shows a state takes the status's emphasis on its outline as a link does: `hatch` dashed, `blink` travelling dots, `invert` twice as thick. A view document's `style.dash` (and a frame's `dash`) takes the word `flowing`; the motion is drawn by `@canvas-kit/viewer` once it supports `dashFlow` — an older viewer draws the line still.
- A `chart.gantt` part takes `texture`: the field whose words say how each interval is drawn — `hatch` (diagonal lines), `dashed` (a dashed outline), or both — what a colour does not say (a stretch whose value was not recovered, one still running that was cut off). No other chart takes it. Needs `@iyulab/u-widgets` 0.47.0, which reads the field.
- A board prints as the screen it is drawn on: printed, or saved as PDF from the browser's print dialog, its colours print — the paper, the widgets, and the frame and badge that say a value is not current, which a browser leaves out of a page unless asked — a blinking state stays drawn on, and the zoom controls are left out. The default stylesheet carries the controls and the blink; the colours are asked for on the part itself, so they print without it.
- A host's identity reaches the widgets of a board through the default stylesheet: `--ub-brand-solid` (with `--ub-text-inverse` for the text on it) is the widgets' primary colour and the first colour of a chart, `--ub-font-sans` their typeface and `--ub-radius-md` their corners. Nothing else crosses — a board's paper, ink and status colours stay the board's own (its `theme`, `skin` and `accent`, which also win over these three), and a host that defines none of them sees no change. Needs `styles.css`.

### Fixed

- A `legend` part's `title` is drawn above its statuses; it was accepted and left out.
- The check refuses a `band` or `tab` skin title on a transparent paper: the title is written in the paper's colour on the ink, so with no colour it was drawn as an empty bar and passed the check.
- The chart engine is fetched when a board names a `chart.*` widget, not when the viewer module is read. A board without a chart no longer downloads it (about 243 KB gzipped in a typical build); `ViewerPage` starts the fetch with the document, before the first reading is back, and any other way a chart reaches the screen starts it when the chart is drawn. A chart drawn before the entry arrives still shows the widget library's «module not loaded» card for that moment and draws itself when it registers.
- A `stat-list` part's `title` is drawn. The part took it (the check accepts it, the rulebook lists it for every part) and handed it to no one, so a stat list showed no title where a list, a table, a bar list and a status grid showed theirs.
- `useResolvedDocument` (and `ViewerPage`'s "Updated …" line built on it) no longer counts a remembered value as an update. A poll in which every binding is `stale` for any reason but `lagging` — the adapter keeping the last value it had while its source did not answer — left `resolvedAt` moving and `stalled` forever `false`, so a screen left open never said it had stopped updating. Only a binding that is `live`, or `stale` because the source answered with a value that is behind (`lagging`), arrived; the values stay on screen as they were. A bound connector now carries `reasons` as a widget does, and a connector inside a grid's canvas cell is read like one on a canvas.

## [0.42.0] - 2026-11-04

### Added

- Items placed by their own fields can take a `matrix` in place of `frame`: `[a, b, c, d, e, f]` puts an item at (x, y) at (a·x + c·y + e, b·x + d·y + f) on the canvas — a plan turned on the page, a floor drawn in isometric, a slanted map — where `frame` could only stretch the values straight across. An item that lands off the canvas is not drawn, as one outside a `frame` is not. The check says it for both at once, a matrix that flattens the plane, or one of the wrong length.
- A `where` can say a field is not a value or is one of some: `{ "room": { "not": "704" } }`, `{ "room": { "in": ["701", "702"] } }` — in a data read (`where`, the rows a part shows and the items a part reads) and in a derived field (`derive.where`). A field the item does not have equals nothing, so `not` keeps such an item and `in` leaves it out. Nothing else is a condition (no expressions). The rulebook's length budget is 19,500 characters (it was 18,500) for this and `dim`.
- A stale value whose source answered but is behind (`lagging`) is drawn apart from one whose source could not be reached: the part's frame is a double amber rule (3px) instead of the dashed one, and a marker drawn as a point gets a double ring instead of a dashed one — the same colour (`--ub-quality-stale`), so the two stay «not current» and differ by their rule, not by colour alone. Needs `@canvas-kit/viewer` with the double edge.
- A marker draws its status's `glyph` — the mark a status names (△, Q?), as the status card already did: inside the point (a dot, a ring or a pin, in the colour the point is not, legible on a hollow or hatched one) and beside the name of a marker drawn as a symbol. A point drawn on the canvas by `summarizeParts` has no mark.
- `dim: "<boolean field>"` on a part that reads one item, the opposite of `highlight`: while the field is true the part is drawn faded (`Placed.dim`, `dimmed` once resolved, `data-dimmed` on the frame), so a set of items stands out among the rest. A marker drawn as a point (`summarizeParts`) is not faded.
- The board check as one self-contained script, for a host that embeds a JavaScript engine of its own instead of writing the check a second time: `@iyulab/u-board/check.bundle.js` (ES2019, no module system, one global `UBoardCheck` with what `@iyulab/u-board/check` exports) and `@iyulab/u-board/check-vectors.json` (a dozen boards with the paths the check tells each one off at — a smoke test for the engine, not a copy of the rules). The check no longer calls anything newer than ES2019 or anything of a page or of Node by name, and reads an `https://` address by its shape rather than with `URL`: an address with a user name, a bracketed or non-ASCII host, a trailing dot, or a numeric host that is not dotted decimal now has no origin, where `URL` would have normalised it — a script element's `resources`, an element's loaded addresses and a trigger's `open-link` are read that way. A label template's `{{key}}` is replaced as written, where it was read as a replacement pattern.
- A marker draws its status's emphasis, as the status card and the grid's cells already did: `invert` (a dot hollow, a ring filled), `hatch`, `blink` (ringed instead for a reader who asks for less motion) on its point, and `stamp` on its status words. A marker drawn as a symbol takes the same four. A summarized marker rings when its emphasis is `blink`.
- `summarizeParts` on `BoardView` and `ViewerPage`: once more than 500 markers are in the view, they are drawn as points on the canvas — each marker's shape, in its status's colour, with a ring around a state that blinks or has an outline, and a dashed (stale) or dotted (disconnected) edge around a value that is not current, apart from the status's colour, in the colours of the part's own frame — instead of as parts of the page, and the view pans and zooms as smoothly as one of a hundred (measured on a slowed processor with a thousand markers in view: the frame time during pan and zoom fell from about five times to about the same as plain boxes). A number changes the count, `true` always does it, `false` never does. While markers are points they take no click, hover or focus and a screen reader is told so (`labels.partsSummarized`); zooming in brings them back as parts. Needs `@canvas-kit/viewer` with `summarizeOverlays`.
- The `adapters` prop of `BoardView` and `ViewerPage` has a documented contract: another array (by identity) reads the board again and the same array reads nothing again, so a host can carry a value it chose — a point in time, a site — to its source by passing a new array of adapters bound to it. This is how it already behaved; it is now documented in the prop's comment and `docs/embedding.md`, and a test keeps it.
- A script element can hand the host a value: `ub.emit(name, value)` carries JSON of at most 2,048 characters, and `onInput` hears it as `{ type: 'element', part, name, value }`. An event without a value stays what it was — one the board's triggers listen for. A value that is not such JSON is not passed on, and the element's box says so. The sandbox is as it was: no network, and the value only leaves the frame — nothing writes it anywhere.
- `drawBoard` also returns `notLists`: the data a part is made per item of (`each`) whose answer was an object keyed by names (`{ "g1": {…} }`) and not a list. Such a data has no items, so the part was drawn zero times without a word. The rulebook now says an item list is a list.
- A skin's `titles` draws the title above every part as a strip (`band`), as a tab that fits its words (`tab`), or plain (default): the skin's tokens for the widget library's new title tokens. Needs `@iyulab/u-widgets` with them; an older library draws the title plain.
- A skin's `frame` takes four more words: `bevel` (raised), `well` (sunken), `block` (a thick rule and a hard offset shadow) and `double` (a double rule), the widget library's new frames. Needs `@iyulab/u-widgets` with them; an older library draws no frame for such a word and warns once.

### Changed

- Two more board-check messages say what to write: a state that maps to something that is not a status name gives the two forms that work (a map of values to statuses, or `"state": "raw"`), and a `bind` given a text made of several fields says it names one field and that two fields in one text are two props, each bound.
- Two board-check messages say what to write: a part that is not placed names the patch that places it (`add "/layout/place/<id>": [x, y, width, height]` on a canvas, `add "/layout/items/-": "<id>"` in a grid), and a place or an item that names no part says to add the part in the same patch or take it out of the layout. The words of the findings are otherwise as they were.
- **Breaking:** the word for how large a `header`'s heading or a `label`'s text is, is now `scale` (it was `size`) — the same word as `numerals.scale`; `size` is only ever `[width, height]`. Write `"scale": "large"` where a header or a label had `"size": "large"`. The board check tells which of the two is meant when one is written for the other.
- A `group` may leave its `size` out when every part is placed with a box (`[x, y, width, height]`): its canvas is as large as the boxes reach (the largest `x + width` and `y + height`, counting the boxes of each item of a part made per item). A part placed at a point has no reach, and the size is then asked for as before. The schema no longer lists `size` among a group's required keys. A group written without a size was refused outright, though a model writing one rarely knows which size the canvas should have.
- The board check refuses an option value its widget does not take. A widget given a word outside its list (`"dial"` as a gauge's `form`, `"row"` as a stat list's `layout`) drew it its own default way without a word; now the part's path names the value and lists the words the option takes. A board that wrote such a value reads again with that part's option corrected.

- A state field's value is shown in its status's words wherever a value is shown on its own — a table's column, a stat list's row, a bar list's label, a list's line, a text of fields — when the field gives no `names` of its own: the source's word becomes the label of the status it stands for (a value the statuses do not name stays as written). Before, a table showed `departed` where the board's status said «Departed», and the field had to repeat the words in `names`.
- The board check refuses a field `format` the widgets do not read (`"HH:mm:ss"`): the value was written as the source wrote it, without a word. The words are `number` · `compact` · `currency` · `percent` · `date` · `datetime` · `time` · `bytes`, a number code such as `#,##0.0` also reads.
- A time field missing from an item says what to write instead: the `time` of a list read is a field of each item; a time the whole answer holds is `answerTime`. The rulebook line of a stat list says what the board's one does (one pair for each field `show` names), and the skin line names `palette.ground` and `palette.backdrop`.

- A `table` part takes `state`, the field whose state colours the whole row — a stripe and a tint in the status's tone, as a list's and a status card's `state` do — and the field need not be a column. Before, only the cells of a column whose own field had a state were coloured, so a table of rows that carry one state (a departures board, a queue) had to be drawn by hand.

### Fixed

- A marker's `pin` shape no longer has its tip cut off by its box: the pin was drawn from a square turned 45°, which is wider than the box it stands in, so it looked like a dot with a flat foot. It is scaled to fit, its tip at the foot of the box.

- A `header` part now shows what its `show` names, as a status card does: the first field with a state is the state of the whole header (its tone and words), the others are the values set beside its title (`aside`). `show` on a header was accepted and then ignored.

## [0.41.0] - 2026-11-03

### Added

- `ResolvedBinding.meta`: what an adapter knows about a value beyond how current it is — where it came from, whether it was read or worked out, what it went through — as a flat map of words, numbers and yes/no values under names of the host's own (`ValueMeta`; at most 16 entries, long names and words clipped, anything else left out). It reaches `ResolvedWidget.meta` per bound prop (kept for `live` and `stale` readings) and a viewer shows it as lines in the part's tooltip, after how current the value is. It is not a binding, a state rule does not read it, and it is not in the announcement a screen reader gets. A server that serves a board to the public must not pass it on.
- `onInput` on `ViewerPage` (and `BoardView`, which passes it on): a person typed into an input widget of the picture (`{ type: 'change', part, name, value }`) or submitted or confirmed on it (`{ type: 'submit', part, values }`). A picture can hold the library's input widgets (`form`, `confirm`) but their values had no way out; they now reach the host, and nowhere else — the viewer writes nothing, the values are not a binding, and the host decides whether to confirm, where to send them and who may. Without `onInput` an input widget shows and listens for nothing. The board language offers no input kind of its own yet, so a board drawn by `BoardView` has none to hear. Type `BoardInput`.
- `BoardView` takes `variables`: the values a host gives the board's variables — a line, a day, a shift — by name. The board is drawn again when a value changes (the same values in a new object draw nothing again); a value that is not one of a variable's options, or not of its kind, is read as the default. Until now a board was always drawn at its defaults in a host.
- A variable can be of a `kind` instead of `options`, for a value no list names: `text`, `number`, `date` (`2026-11-03`) or `datetime` (a moment in ISO 8601). It needs a `default` of that kind, and is read in a `where` and a text only — a `path` or an `of` still takes only a value from a set the board or its data has named, so a host's value never becomes part of a request address. A value of the wrong shape is read as the default.
- `cullParts` on `BoardView` and `ViewerPage`: a canvas with more than 500 parts leaves out those well outside the view and builds them again as the view nears (a number sets that size, `true` always, `false` never). A board of thousands of parts no longer costs the view every part's share of the browser's per-frame work while panning, zooming and updating; a script element is never left out. A smaller board is unchanged, whole in the page for a screen reader and the Tab key.

### Fixed

- Reading the item a part names out of a long list scanned the list for every part, so a refresh of a board with a thousand parts did a million comparisons. A list of 64 or more elements is now indexed once per response on the fields asked about, and each part finds its item directly: a two-thousand-part board refreshed seven times, which spent about seven seconds of script (on a processor slowed fourfold), spends about one. Answers are the scan's in every case — which element comes first, `"12"` and `12` as one id, a field that is null or missing — including for a list changed in place after it was searched.

## [0.40.0] - 2026-11-02

### Added

- **`@iyulab/u-board/check`: the board check and the rulebook, under the MIT licence with the rest of the board language.** `checkBoard` (the language's check plus "does it draw", in one list of problems and advice at JSON Pointers), `emptyBoard`, `sourceAdvice` and `boardRulebook` (the text an assistant writes boards by, generated from the same lists the schema reads) were part of the authoring tool's package; the rules they apply were already here, in `validateBoard` and `toViewDocument`. They now ship with the language, so a host that lets an assistant write boards can refuse the same boards in the same words without taking the authoring tool. The entry reaches no package at run time, and neither the package root, `./viewer` nor `./picture` reaches it.

- **A shape shows a state: `"of"`, `"show"` and `"fill": "tone" | "hatch"`.** A shape was a fixed drawing, so an area of a plan, a map or a seating chart
  could not take the colour of what it stands for — a zone's occupancy, a stand's load — except through an element of the board's own. A `box`, a `line` or a
  `path` in `shapes` now reads like a link: `of` names the data item it reads (a shape in a group reads the group's data), `show` a field whose `state`
  colours its outline, and — for a box or a path — `fill` draws its inside: `tone` in the state's tone (faint, so the drawing under it reads), `hatch` as
  diagonal lines in it, a second channel that reads on a printout or without colour; a status whose `emphasis` is `hatch` hatches a `tone` fill as well.
  `validateBoard` checks the three (a text takes none, a line has no inside, `show` needs a field that has a state). In the view document a box (`RectShape`)
  takes `bindings` for `stroke`, `fill` and `hatch` (`SHAPE_BINDABLE`), a static `hatch` and a `fillOpacity`, and `resolveDocument` reads them — in a canvas and
  in a grid's canvas cells; `resolveShape` is exported beside `resolveConnector`. A line or a path is drawn, as before, by an element of its own, whose tone
  (and hatch) is bound to the field. A shape without them is drawn as before.

- **A `header` shows the time and the date its data gives: `"time": "<field>"` and `"date": "<field>"`.** A header drew the time of day now (`clock`) or nothing, so a
  board that says when its data was made — "14:10", "2026-11-02" — could not put it in the header's own place at the right. `time` and `date` name a field of what the
  header reads (`"of"`), a text the widget library formats as a time or a date in the viewer's language (an ISO time such as `2026-11-02T14:10:00Z`; a time
  without a `T` is shown as it is). They are the data's time: `clock` stays the time of day now, and with both, the clock takes the time's place. A header without
  `time` and `date` is drawn exactly as before. `validateBoard` refuses either on a header that reads no data, or one that is not a field name; the advice on
  a `clock` that names a field points at them. `"since": "<field>"` shows the same time as how long ago it was ("now", "3 minutes ago"), refreshed while the
  header is on the page. When the data read declares a `zone`, a header that shows a `time` or a `date` hands its widget that zone as `timeZone`, so a time
  written with an offset reads on the source's clock instead of the viewer's. Needs a widget library whose header reads `since` and `options.timeZone`.
- **A board can declare `variables` and read them — values it takes from outside.** `"variables": { "line": { "options": ["L1", "L2"], "default": "L1" } }`
  names a value; `options` is a list of words, or `{ "from": "<data>", "key": "<field>" }` for the keys of the items a data reads. A variable is
  read in the `where` of a data (`{ "variable": "line" }`), in the item an `of` names (`pumps[$pump]`), in a text (`{{$line}}`) and — for a variable
  whose options the board lists — in a data's `path`. `validateBoard` checks the declarations and that each place that reads a variable names a declared
  one, and that a `path` never takes a variable whose options are read from a data. `toViewDocument` takes `variables` (the values asked for)
  and draws the board with each variable at the value asked for when it is one of its options, else at its default; `expandVariables`,
  `variableValues` and `variablesOf` are exported from `./domain`. `pictureOf`, `drawBoard`, `readLists` and `readKeys` take the same values
  (`{ variables }`, the `DrawOptions` type) so a host that reads a board's lists before drawing it draws it at the values asked for; `drawBoard` also
  answers `variables: { values, unknown }` — what each variable took, and which names were asked a value that is not one of its options. A board
  without `variables` is drawn exactly as before. Nothing in the viewer or the server gives a variable a value yet — a board is drawn at its defaults
  until it is asked.
- **A skin's `numerals` sets the headline figure of a `metric` or `stat-group`: `{ "scale": "large", "weight": 300 }`.** The big number of a card was one size
  and one weight for every board, so a board that wanted a large light figure, or a small plain one, could not say so. `scale` is
  `small` · `regular` · `large` · `xlarge` · `xxlarge` (0.75× · 1× · 1.25× · 1.75× · 2.5× of the size the widget would have drawn, at every width) and `weight`
  a whole number from 100 to 900. A skin without `numerals` draws as before. Needs a widget library that reads the two figure tokens.
- **A part sets how it is drawn with words: `size`, `ink` and `face` on a `label`, `size` and `kickerInk` on a `header`, `numerals` on a `stat`, a `status-card` and a `list`.**
  A text on a board was one size, weight and colour, a heading one size by its level, and the figures of a card's readings and a list's
  values one size whatever the board wanted. `size` is `small` · `regular` · `large` · `xlarge` · `xxlarge` — the same words as a skin's `numerals`;
  `ink` is `text` · `muted` · `accent` (the board's accent colour; a status colours a label over it); `face` is `plain` · `pill` (a faint rounded surface under
  the text); a header's `kickerInk` is `muted` · `accent`; `numerals` is `{ scale?, weight? }` as a skin's — for a `stat` its headline figure over the
  skin's, for a `status-card` the values of its readings, for a `list` the value at the end of a row and its time. The skin's `numerals` still reaches only a `stat`'s figure.
  `validateBoard` names a value that is none of these words. A part that sets none is drawn exactly as before. The part's settings reach the widget
  library as `Widget.tokens` (CSS custom properties on that widget only), carried by `resolveWidget` to the resolved widget; they need a widget
  library that reads `--u-widget-title-scale`, `--u-widget-kicker-color`, `--u-widget-value-scale` and `--u-widget-value-weight`.
- **`marker` takes `labelAt` — the side of its point the words go on.** A marker's point sat at the left of its box with the words beside it, so a link
  to the marker ended at the middle of the box, missing the point, and every label was to the right whatever the line it stood on. With
  `labelAt: "right" | "left" | "above" | "below"` the point is the middle of the part's box and the words are on that side of it — a link meets the point,
  a station on a horizontal line can name itself below and one on a vertical line to its right — `labelAt: "auto"` picks the first side of below, right, above and left that none of the marker's links leaves. The node carries `joint` (the size of its point), and
  `placeConnectors` ends a straight, bent or curved line at that square at the middle of the box, not at the box's edge. Without `labelAt` nothing changes.
- **`board.skin.palette.backdrop` — the board's own background colour.** A board's page was always the viewer's white (or the theme's dark);
  a board that wants a warm paper, a night sky or a tint behind its cards now says it with one palette colour, drawn behind every part and
  under a background picture. A colour only (hex, `rgb()`, `hsl()`, a CSS name, `transparent`) — never a `url()` or a gradient; a gradient or a
  pattern is a background picture. Nothing changes for a board that does not name it.
- **A list inside an item can name its items by a field.** A field that holds a list of objects (`items`) takes `key`: the field of those items that names each
  one. The parts a group makes per item of that list (`each: "/assets"`) are then named by it (`machine/M2`, not `machine/1`) and read the item by it, so a
  list the source sends in another order — or with an item missing — is still the same items, and a status that follows an item stays with it. Without a
  `key` an item is named by its place, as before. `validateBoard` says where a `key` has no `items`, names a field the items do not declare, or sits in an
  item. The reference a part reads with gains an inner selector, `HttpRef.item.inside` (`{ list, where }`, one level), which `isHttpRef` checks and `readHttpRef`
  follows; `observedAtPath` keeps reading inside the outer item. A `key` on the list needs the group's data to have a `key` of its own.

- **The pictures an element's stylesheet draws follow the board's skin.** An element's `background-image: url("data:image/svg+xml,…")` is an image
  and reads no CSS variables, so a pictogram or a pattern kept its own colours however the skin was set. It now follows the skin the way a board's
  background picture does: the colours it writes as the widgets' tokens with its own colour as the fallback (`fill="var(--u-widget-text, #1c1b19)"`)
  take the skin's values before the stylesheet is applied. With no skin, or a token the skin does not name, the stylesheet is what it was.
- **Advice for a fallback an element's CSS can never draw.** The theme sets every `--u-widget-*` colour and font token an element reads, so
  `var(--u-widget-bg, #f6f4ef)` in an element's `style` or markup draws the theme's colour — never `#f6f4ef` — unless the board's skin or accent
  names that token. `validateBoard` now says so as advice, at the element's `style` or `template`, naming the first such `var()` (and the other
  tokens found); write the colour itself to keep it fixed, or leave the fallback out to follow the theme. A picture drawn as a quoted `url(…)` is
  an image, where the fallback is the colour drawn, and is left alone.

### Changed

- **A data's `where` and a derived field's `where` take a reference to a variable in the `Board` type: `{ "variable": "line" }` (`VariableRef`).** `validateBoard` and `expandVariables`
  already read it, but the type said values only, so a board written in TypeScript had to cast. The form a board is drawn in, with every variable written out, is the new
  `Expanded<Board>` (`expandVariables` returns it): its `where`s hold values only, and what reads a board to draw it takes that form.

- **A skin's `density: "compact"` is drawn.** It was accepted and checked but did nothing, and the check said so. A board whose skin says `compact` now draws every
  part whose widget has a `compact` option (`list`, `table`, `steps`, `citation` — and any widget that gains the option) compact; a part that sets `compact` itself
  (`false` keeps it regular) is left as it says. A skin without `density`, or with `regular`, draws as before.
- **A header's `kicker` and `subtitle` read `{{field}}` as its title does.** They were fixed text, and a hole in one drew its braces — the check advised against
  it, and the same slip kept coming back. They now take the fields of what the header reads: `"subtitle": "{{shift}} shift"`. The advice for a hole in them is gone;
  a hole left open is refused in a kicker as in a title.
- The viewer dependency `@canvas-kit/viewer` is raised to `^0.7.0` (a minor, so the earlier `^0.6.1` range no longer covers it). The new version lets a viewer
  that has an `onTap` be tapped from the keyboard; the board viewer sets none, so nothing changes in how a board is drawn or read.

### Fixed

- **A marker's `shape` that is not one of the three it draws is reported.** `"shape": "square"` passed the check and was drawn as a dot, so a board that asked for another shape looked right and said nothing; the check now names the shapes (`dot` · `pin` · `ring`) and the part it found it on.
- **`dataReadOf` and `keyReadsOf` read the board with its variables written out, and take `{ variables }` as `toViewDocument` does.** They read the board as it was written, so for a
  data whose `where` names a variable the read asked the source for `{ "variable": "line" }` instead of the value, and a host that read a board's lists before drawing it read the
  wrong items. They now ask for the value asked for when it is one of the variable's options, else its default.

- **A field's `names` can map a value to no words (`""`), so a link's label can be left off for the value that is normal.** `names` refused an empty
  word ("a name is a word"), so a link labelled by a field showed the normal reading's words on every line — `"run": ""` now draws the line with
  no label chip. A `state` still maps to a status, never to an empty one.
- **A `focus` on the board's first drawing is no longer lost.** A trigger on `open` that brings a part into view did nothing: the first drawing asked before
  the view that shows it had a size (a canvas) or its cells existed (a grid), and the request was dropped, so the board stayed fitted whole or at its top.
  The request is now held until the view is measured, or the cells are drawn, and carried out then, so a board can open on the part it points at; a fit
  asked for before that drops it.
- **A part whose click trigger is guarded shut is no longer offered as a button.** A part with a `click` trigger drew as a button — focusable, `role="button"`,
  a pointer cursor — whether or not the trigger's `when` held, so a card the board meant to open a page only while it is under a warning was a button that did
  nothing the rest of the time. The viewer now offers a part as a button only while a click trigger of it can run (`clickableNow`, exported beside
  `firedBy`, tells which), and takes it away when its guard stops holding.
- **A bar list and a status grid write a value in its field's unit and format.** A field declared with a `unit` or a `format` showed it on a stat, a table's
  column and a stat list's row, but a bar-list's rows and a status-grid's cells took only the number — `72` where the field says `72 %`. They now hand the
  widget the field's `unit` and `format` for every item, as the other parts do.
- **A chart part can name a waterfall's total rows, a radar's axis and a scatter's opacity.** The widgets read `total` (a per-row flag that draws the row as an
  absolute bar from zero, not a delta stacked on the running total), `axis` and `opacity` from their mapping, but a part's list of mapping names left them out, so
  they were handed to the widget as plain options and ignored — a waterfall with an opening and a closing balance drew the closing one twice over. They are in the
  chart's mapping now, and the message that lists a chart's options names them.
- **A grid in a cell that holds only the parts of an `each` no longer fails with a `TypeError`.** `{ "grid": ["pumps"], "span": 12 }` where `pumps` is an
  `each` part has no cells until its list has items; the picture model read the first of its rows and threw, so `toViewDocument` — and the check a
  board meets before it is saved, which draws with no items — stopped with a `TypeError` instead of drawing the cell empty. It is empty now, and fills
  when the list does.
- **A list item's state that follows the clock reads the same moment as the binding.** A binding's own map and the fields its items gain
  (`itemFields`) both read «now» — the moment the board is read. The items read a fresh clock after the source had answered, so a slow source
  moved a session across a band edge («next» became «now») while the binding's state was still the earlier moment. Both read one moment now,
  and `withItemFields` takes it as an optional third argument (the current time when omitted).
- **A state that follows the clock follows the clock the viewer is given.** The `clock` of `ViewerPage` and `useResolvedDocument` — the source's
  time, for a screen whose own clock may drift — measured «N minutes ago» and the time of the last update but not the moment a state read against
  the time (`relative`) is taken from, so an unattended screen with a drifted clock said «now» and «next» by its own time. The viewer now hands its
  clock to each read, and `resolveDocument` takes the moment as an optional third argument (the current time when omitted).
- **An item whose key holds a colon keeps its highlight and its board state.** The picture model found a part's node by the text after the last
  colon of its id, so the items of an `each` part keyed by a time of day (`12:30`, `13:30`) collided on `30` — only one of them read the
  rule that rings it (`highlight`) or names its state for triggers, and the others drew without. The node is found by its own id, past
  the prefix of the canvas cell it sits in.

## [0.39.0] - 2026-10-31

### Added

- **A field's state can follow the clock.** `"state": { "relative": ["past", -2700, "now", 1, "next", 2700, "later"] }` on a field that holds a time (ISO
  text, or epoch seconds or milliseconds) reads bands over the seconds from the time the board is read to that time — negative once it has passed —
  so a timetable, a schedule or a departure board names a session «past», «now» or «next» without the data being rewritten to carry the answer. The
  names are statuses like any other, so their tone, words and emphasis come from `statuses`. The time is taken once for a whole document when it is
  resolved, so every part says the same; a value that is no time takes the last band's `otherwise`. `ValueMap` gains `relativeTo: "now"` and
  `applyValueMap`, `resolveBindings`, `resolveWidgetReadings` and `stateOf` take the time (`Date.now()` when left out).
- **A canvas can place the items of an `each` part by a rule.** `"place": { "tile": { "flow": { "cell": [114, 98], "columns": 7, "gap": [6, 52], "at": [16, 140] } } }`
  lays the items out in the order the data gives them, seven to a row, where a canvas had a coordinate for every item; with
  `"by": "<field>"` and `"boxes": { "columns": 4, "label": "{{key}}" }` the items are grouped by the field's value, each group in a labelled box
  of one size and the items flowing inside it, so «rooms with their beds» or «lines with their machines» is a few lines instead of a place and
  a rectangle per item. It is made from the items the viewer already supplies for a place by fields (`rowsOf`), so a viewer or a server that
  places by fields needs no change. `isFlowPlace` and the types `FlowPlace` and `DataPlace` are exported with the toolkit.
- **`highlight` marks one item out from the others, apart from its status.** A part that reads one item takes `"highlight": "<field>"`, a
  boolean field of the item; while it is true (`true`, the text `true`, or a number other than 0) a ring in the board's accent is drawn
  around the part. A status takes the colour and its emphasis, and a part has one status, so «the one being looked at» had no place that
  did not mix with it. The reading is made beside the widget's own (`Placed.highlight`, resolved to `highlighted`); a binding key that starts
  with `$` is a reading only, written into no prop and saying nothing about how current the widget's values are. `validateBoard` refuses
  it on a part that reads no single item.
- **A background picture follows the board's skin.** A skin's palette reached widgets and template elements but not the background — the
  largest part of what a board paints, drawn as an image that reads no CSS variables — so changing the skin moved a small share of the
  picture. A picture that writes a colour as a widget token with its own colour as the fallback, `fill="var(--u-widget-bg, #f6f4ef)"`, is
  now drawn with the skin's value where the skin names that token, and with its own colour otherwise (drawn on its own, it is the same
  picture). Pictures at an address and pictures that name no token are untouched; the picture is still an image, so it runs no script and
  loads nothing.
- **A status card's `meter` reads the ends of its range from fields of the item.** `meter: { "field": "here", "max": "capacity" }` draws
  the value against a capacity the data carries («now / total» — occupancy, usage, stock against target); `min` takes a field name the
  same way. This is the convention a gauge's `max` already had, so one word means the same in both. A number stays the end itself, and
  a board that wrote numbers draws as before. A name that is empty, or neither a number nor a string, is an error that says so; before, a
  field name was refused with «a meter's end is not read from a field».

### Changed

- `validateBoard` says what a board's `skin` is and the keys it has. A skin written as a frame's name (`"skin": "ticket"` — the natural first try
  for a model that reads «the look is `board.skin` … a frame») was read as no skin at all: the board passed and was drawn as if it had none.
  It is now an error that names the way — `a skin is an object … a frame name goes in "frame": { "frame": "ticket" }` — and so are a skin or a
  palette written as anything but an object, a key a skin or a palette does not have (`background`, `colors`, `bg`, `text` …). Boards that write
  the skin as the documented object are unchanged.

## [0.38.0] - 2026-10-31

### Added
- **`ResolvedWidget.messages`** — what an adapter said about a binding that is not live (`ResolvedBinding.message`) now reaches the
  resolved widget, per prop path, and `describeQuality` writes it after the cause. A viewer's tooltip used to say only «Value not
  found»; with an adapter that explains (an HTTP reference says `the time field "/updatedAt" (observedAtPath) is not in the item`) it now says
  which part of the binding to fix. A binding whose `at` or `derive` finds nothing explains itself the same way. A message is one line
  of at most 160 characters. Adapters that serve the public leave `message` out, as before.
- **`validateBoard` says a skin's `density` and `palette.ground` are not drawn yet** (as a `hint`) — both are accepted and checked but nothing
  draws them, so a board that sets one looked the same without it.
- **A status's `emphasis` reaches the cells of a `status-grid`.** The grid's cells took only the status's tone, so a status with `invert`, `hatch` or `blink` was drawn as a plain tint there. The picture now binds the status's emphasis to each cell (a `bar-list` row has none), and the widget library draws it from the release that gives a cell an `emphasis`.
- **Advice for text a header shows as written.** A header's `kicker` and `subtitle` are fixed text — only its title reads
  `{{field}}` — and its `clock` is `true` or left out. A `{{field}}` in a kicker or subtitle, or a `clock` that names a field, is
  still a valid board, but `validateBoard` now says (as a `hint`) that the braces are drawn as they are and no clock is shown.
  The schema's description of a read's `time` says it is a field of each item, and that a whole list's own time is `answerTime`.

### Changed

- `validateBoard` tells a `chart.bar` · `chart.line` · `chart.area` written with `max` or `min` where the end of its value axis is set — through `echarts`: `{ "yAxis": { "max": 100 } }` (`xAxis` for a horizontal bar). The message used to list the chart's options and stop, and the way to fix it was to delete the `max`, so the board passed with the scale it meant to fix gone.
- `validateBoard` says what a meter's `min` / `max` written as a field name gets wrong — «a number written in the board — a meter's end is not read from a field» — instead of the bare «"max" is a number». Writing the end as another field's name (`"max": "capacity"`) is the natural first try and the one thing a meter's end cannot be.

### Fixed

- A board's `skin` is held to what it is written into the page as: a palette colour is a colour (hex, `rgb()`, `hsl()`, a CSS colour name,
  `transparent`), a font is a list of family names and a radius is a number of pixels, 0 or more. `validateBoard` names a value that is
  none of these, and the viewer leaves it out. A palette value such as `url(…)` used to reach the widgets' background, where it asked
  the browser to load an image from an address the board's media origins had never allowed.
- **`board.skin` is drawn.** The skin was in the schema, checked by `validateBoard` and listed in the rules, but nothing read it:
  a board that set a palette, a font, a frame, a corner radius or a shadow was drawn exactly as one without. The palette's
  `paper` · `ink` · `muted` · `rule` now set the widgets' background, text, secondary text and border (and a surface a little
  toward the ink), `font` · `display` · `mono` their fonts, `radius` their corners and `shadow` their shadow — on every widget and
  every template element of the board, in a canvas and in a grid — and `frame` is each widget's `options.frame` where the part
  names none. A board with no skin is drawn as before. `palette.ground` (text on the board's own background) and `density` are
  still not drawn.

## [0.37.0] - 2026-10-30

### Added

- **`setMediaOrigins` and `getMediaOrigins` from `@iyulab/u-board/viewer`** (the widget library's own, re-exported so a host
  sets the one the viewer draws with). A board an assistant wrote is not input the host can vouch for, and an `image`,
  `gallery`, `video`, card picture or list avatar asks the browser for whatever address the board gives as soon as it is drawn —
  where a picture's address can carry what the board read. A host that lists the origins media may come from
  (`setMediaOrigins(['self', 'https://cdn.example.com'])`, once per page, before the first board is drawn) draws the `alt` text
  in place of anything else. Nothing is limited until it is called. Needs `@iyulab/u-widgets` 0.44.
- **`anchor` for items placed by their fields.** `"place": { "quake": { "at": ["lon", "lat"], "anchor": "left" } }` puts the middle of the
  left edge of each item's box at its place (`"center"`, the default, as before; `"right"`, `"top"`, `"bottom"`). A marker whose dot sits
  at the left of its label no longer drifts off its data point by half its width.
- **A read can compute a field from the items of its list.** `"fields": { "down": { "derive": { "op": "count", "where": { "state":
  "trip" } } } }` — `count`, or `sum` · `min` · `max` · `avg` of one item `field`, over the items equal to `where` — is a number a part
  that reads the list shows like any field (with `names`, `digits`, `format` and a `state`), so a count can raise a status. The
  list is read once; the number is as current as the list. `Binding.derive` carries it in the view document (`deriveValue` computes
  it); a list with nothing to take the smallest, largest or mean of reads `disconnected` with reason `address`.
- **A part inside a group can be made per item of a list inside the group's item.** In a group made per item of a data
  (`"use": "zone", "each": "zones"`), a part with `"each": "/assets"` — a pointer into the item, as a field's `at` is — is drawn once
  per item of that list, ids `zones/Z1/machine/0` (an item is named by its place in the list), and reads it from the one answer
  the group's item came with: no read of its own. Place it by item (`"machine": { "0": [x, y, w, h], … }`) or by the fields of
  its items (`"at": ["x", "y"]`); the fields it shows are what the list field's `items` say. The pointer is relative to the item
  — the same rule `items`' `at` has. Outside a group it is refused.
- **A list an element reads can carry the meaning of its items' fields.** A field that holds a list of objects takes `items` —
  `{ "value": { "items": { "state": { "names": {…}, "state": {…} } } } }`: the same `at` (relative to the item), `names` and
  `state` a field of a read has. An element's `list` prop bound to it (`"bind": { "items": "value" }`) reads every item with
  the words under the field's own name (`{{state}}`) and its tone, status words, emphasis and mark beside it (`{{state$tone}}`,
  `{{state$status}}`, `{{state$emphasis}}`, `{{state$glyph}}`), so a board keeps the raw value in its data and the words in
  its `fields`, as it does for a single value. Items do not nest. A template hole may now contain `$`.
- **A board's background picture answers to the same list.** With origins set (`setMediaOrigins`), a `canvas.background` outside
  them is not requested: the board is drawn on an empty background, `ViewerPage` says so beside the view controls
  (`UBoardLabels.backgroundBlocked`, new — a host that supplies a complete labels object adds it), and `toCanvasKit` returns
  `backgroundBlocked: true`. An inline `data:image/…` background is always drawn. `mayLoadBackground(src)` is exported from
  `@iyulab/u-board/toolkit` for a host that draws a background itself. Nothing changes until origins are set.
- **A field that lives deeper in an item reads in a text, a list, a table and a bar list.** A board field declared with a
  deeper `at` (`/properties/mag`) used to be refused wherever more than one value was read from it (`"mag" lives deeper
  in an item …`); the picture now reads it by its pointer, so `title: "M{{mag}}"` and a table column work for a
  GeoJSON-style answer as they do for a flat one.
- **`ItemField.from` accepts a JSON Pointer.** A `from` that starts with `/` is read as a pointer into the item
  (`withItemFields`); any other value is a key, as before. An item without the field gains nothing to show.

## [0.36.0] - 2026-10-27

### Changed

- **The package is licensed under the MIT License** from this release on. Versions up to 0.35.0 were published under
  AGPL-3.0-or-later and stay under it.
- **Breaking: `UBoardLabels` holds only the texts the viewer shows.** The authoring texts (the panels, toolbar and
  editor messages) and their Korean are `DesignerLabels` and `KO_DESIGNER_LABELS` in `@iyulab/u-board-designer`;
  `KO_LABELS` keeps the viewer's.
- **Breaking: the authoring tool and the board check moved to `@iyulab/u-board-designer`.** `BoardAuthoring` and
  `layoutEditable` are no longer exported from the package root, and `checkBoard`, `emptyBoard`, `sourceAdvice`,
  `boardRulebook` and `RULEBOOK_EXAMPLE` are no longer exported from `@iyulab/u-board/domain`; import them from
  `@iyulab/u-board-designer` and `@iyulab/u-board-designer/check`. What stays is the board language (`validateBoard` and
  the schema stay in `./domain`), the viewer and the picture. The authoring classes and tokens of `styles.css`
  (`ub-authoring…`, `ub-panel…`, `ub-action--primary`, `--ub-panel-width`) moved to the designer's own stylesheet. The
  package no longer depends on `@canvas-kit/designer`.

### Added

- **`./toolkit`**: the renderer's building blocks for a tool that edits a board and wants to draw it the way the viewer
  does. **`./examples`**: the sample boards and the fixture adapter the demo and the docs use.
- `./picture` also exports the grid constants (`GRID_COLUMNS`, `GRID_COLUMNS_MEDIUM`, `GRID_DEFAULT_SPAN`,
  `GRID_MAX_ROW_SPAN`).

## [0.35.0] - 2026-10-25

### Added

- **A trigger may name an `each` part by its own id: one trigger per item, and `open-link` fills in the item.** `click`,
  `element`, `enter` and `leave` on `"pumps"` run for every item, each about its own item; the link's `url` may hold
  `{{key}}` and `{{<field>}}` (a declared field), URL-encoded, in the path, query or fragment — never in the address.
  An item with no value for a field gets no link. A board whose `url` held such a hole is refused at save.
  The triggers editor offers «for every item of the part» on an item, and lists those triggers there.
- **A canvas places the items of an `each` part by their own fields.** A place may be
  `{ "at": ["<x field>", "<y field>"], "frame"?: [left, top, right, bottom], "size"?: [w, h] }` in place of one place per
  item: each item is put at the point its two fields say, mapped linearly from the frame's values at the canvas edges
  (the canvas's own coordinates when left out), its box centred there. An item with no number in a field, or outside the
  frame, is not drawn and is counted. For data whose items change and cannot be named — events with a position, vehicles.
  `toViewDocument` takes the items with `rowsOf` and tells the left-out count with `onUnplaced`; `pictureOf` reads them
  with the keys, and the new `drawBoard` also answers the counts (`unplaced`); `readLists` reads the items.

## [0.34.0] - 2026-10-25

### Changed

- **Breaking: a board is written in the board language.** One document says where its values come from and what
  they mean once (`data` — a request to a connector, or an adapter's own `ref`; its list, key, time and freshness;
  its `fields` with their names, units, formats, words and statuses), what it shows by id (`parts` — a kind, the data
  it shows, made per item with `each`), and where (`layout` — a canvas of places, shapes, links and a background, or a
  grid of spans that may hold canvases and grids), with its `statuses`, `symbols`, `elements` (a template, or a script
  run in a sandboxed frame), `presets` and `triggers`. It replaces the view document as what a board is written,
  checked, stored, drawn and edited in; the view document stays only as the picture the renderer draws a board from.
- **Breaking: the entry points.** `@iyulab/u-board/domain` is the board language — its types, `boardSchema()`,
  `validateBoard`, `checkBoard`, `emptyBoard`, `sourceAdvice`, `boardRulebook`, and the picture a board is drawn as
  (`toViewDocument`, `pictureOf`, `readerOf`) — with the `Adapter` contract, JSON Patch and the connection-quality text;
  it loads no other package at runtime. A new `@iyulab/u-board/picture` holds the picture model (`ViewDocument` and its
  types, `resolveDocument`, `boardStateOf`, trigger and HTTP reference helpers, `lintViewDocument`) for code that reads a
  drawn board — a server computing its state, an assistant looking at it. `@iyulab/u-board/viewer` is `BoardView` and
  `ViewerPage`; the root adds `BoardAuthoring`. Removed: `AuthoringView`, `useResolvedDocument`,
  `validateViewDocument`, `parseViewDocument`, `InvalidViewDocumentError`, `emptyViewDocument`, `documentPatch`,
  `applyEditCommands`, `Adapter.references()` with `AdapterReference`, and the `view-document.schema.json` export.
- Requires `@iyulab/u-widgets` 0.42: a `status` item's state is `data.tone` (`ok` · `warn` · `alarm` · `idle` · …), a
  `metric`'s is `data.tone`, a chart's axis format is a string (`xFormat: 'time'`), and an item's own mark is drawn.
  Requires `@canvas-kit/viewer` 0.6.1, where dragging to pan no longer selects overlay text.
- `@iyulab/u-board/picture` no longer exports `expandComponents`, `instancePartId` or `ExpandedView`, nor the types
  `ComponentDefinition`, `ComponentNode` and `ComponentInstance`; `CanvasView` has no `components` or `instances` — the
  picture a board is drawn as has no components.
- `UBoardLabels` drops the keys of the editor parts that are gone (components and instances, the add toolbar, node
  anchoring, and the element, symbol, binding, decoration and connector panels the board editor replaced) — a labels
  object that sets them is no longer typed against them.

### Added

- A link's arrowheads are words — `"end"` (toward `to`), `"start"` or `"both"` — or read from a field when a flow
  reverses: `{ "field", "map": { "<raw>": "end", "*": "none" } }` or bands of a number (`["start", 0, "end"]`). The
  link panel chooses among them and names the field when they are read. `arrow: true` is no longer taken — write
  `"end"`.
- `BoardView`: a board drawn in the application that hosts it — its values, and the items a grid lays out a part per
  item of, read through the host's own adapters, with no U-Board server. `pictureOf(board, read)` with
  `readerOf(adapters)` makes the same picture anywhere a board is drawn.
- `BoardAuthoring`: the authoring surface of a board — parts added, moved, sized, ordered and deleted on a canvas or a
  grid (a grid's canvas and grid cells edited in place), links, frames and texts drawn on a canvas, its background
  chosen, its elements defined, a part's title, kind, data, fields, options and triggers set in its panel, and with
  nothing selected the board's data (each read's source, request, list, key and fields — a read looked at through its
  adapter offers the fields it found), statuses, tone, accent and triggers — with what the board's check finds there. A
  setting the board cannot be drawn with keeps the last board it could draw, and says why. Undo, Redo, Save and Export
  are the board's.
- `Adapter.sample`: an adapter whose values are example data — a board that reads one says «Example data».
- A request read can ask a source for the data of a given time: time places in its `path`
  (`base_date={{now:yyyyMMdd}}`) are filled on the read's zone's clock at the time its `now` names (that much earlier,
  rounded down to its step).
- A colour in a drawing — a shape's, a link's — takes the widgets' tones by name (`ok`, `info`, `watch`, `warn`,
  `alarm`, `off`, `idle`, `past`, `now`, `next`), drawn in the widgets' palette for the board's theme; an element's
  markup reads the same colours (`var(--u-widget-tone-alarm)` …).

## [0.33.1] - 2026-10-21

### Changed

- Requires `@iyulab/u-widgets` 0.39, whose charts with axes are laid out to their box at every size — the plot fills a
  chart a few hundred pixels tall instead of about half of it, and the legend sits on top, clear of the axis labels.

## [0.33.0] - 2026-10-21

### Fixed

- A grid item placing an element without a `height` takes the element's `size.height` as the least height, not a fixed
  one: it stretches to its row and to the rows it spans as every other item does, and at narrow width — one item per
  row, `rowSpan` ignored — it is its own height again instead of a wide layout's.

### Added

- **`Connector.labelSize`** — the label's font size in scene units, 11 when left out; its chip grows with it in the
  same proportion. A board drawn large — a 1080 × 1920 kiosk, a wall — sets it so a connector's label reads at the size
  the board is seen. The validator checks it (a number above 0), the schema carries it, and the editor's connector panel
  sets it.

## [0.32.0] - 2026-10-21

### Added

- A connector's `style.route` takes `curved`: the line bows to the left of the way it runs, from `fromNodeId` toward
  `toNodeId`, as flows on a map are drawn — two connectors running opposite ways between the same nodes bow apart. It
  leaves and enters the boxes' edges as a straight line does, carries its label and arrowheads along the curve, and is
  drawn straight when the boxes overlap. The editor's connector panel offers it.

## [0.31.1] - 2026-10-21

Widgets from `@iyulab/u-widgets` 0.38.2 (funnel and reference line labels placed clear of the data).

### Fixed

- A grid item without `spanMedium` now takes its share of the row it sits on at full width, so a row that fills the
  twelve columns fills the six at medium width. Each item used to take half its span rounded up on its own, which
  pushed rows of odd spans (7 + 5, 9 + 3, four 3s) past six columns: the last item wrapped and left its row half
  empty. A row that divides at its middle becomes two medium rows (four 3s → 3 + 3, 3 + 3); one beside an item
  spanning rows shares what that item leaves.

## [0.31.0] - 2026-10-21

### Changed

- Widgets from `@iyulab/u-widgets` 0.38.1: a pie's legend sits where an `echarts` passthrough places it, a metric with a
  sparkline keeps inside a short box, and a reference line's label reads plainly on a dark board.

### Fixed

- In View, a grid board's canvas cells label their zoom and fit buttons in the editor's language — they were English
  whatever `labels` the editor was given.

### Added

- `AuthoringView` takes `initialMode` (`'edit'` or `'view'`) and `onModeChange`: a host that opens the board again —
  after a change saved elsewhere — gives the mode the author was in, so one watching the board in View stays in View.

## [0.30.0] - 2026-10-20

### Changed

- Widgets come from `@iyulab/u-widgets` 0.38 — `metric` and `stat-group` draw `data.sparkline` (the recent values, as a
  small line under the value), a misspelt field of a reference line or a series is named by the widget checks, an area
  chart takes reference lines, and a horizontal bar chart labels one at its top. Needs `@iyulab/u-widgets` `^0.38.0`.

## [0.29.0] - 2026-10-20

### Changed

- Widgets come from `@iyulab/u-widgets` 0.37 — a `form` writes a toggle in formdown as `c[switch]`, and its parser
  no longer brings a YAML reader (about 30 KB lighter). Needs `@canvas-kit/viewer` `^0.6.0`.

### Added

- **Breaking: a grid cell can hold a canvas** — `GridItem` is `GridWidgetItem | GridCanvasItem`. A canvas cell
  (`{ id, canvas: { background, nodes, connectors, decorations }, span, spanMedium, height }`) is the spatial panel of
  a mixed board; the board's elements, symbols and triggers stay on the board, and ids are unique across every cell.
  The validator, the JSON Schema, `resolveDocument` (`ResolvedCanvasItem`), `bindingsIn` and `lintViewDocument` (at
  `/items/<i>/canvas/…`) know it. `placedIn` walks a cell's nodes with the grid's widget items, and `placedAt` gives
  each with its JSON Pointer; `isCanvasItem` tells the two items apart. Code that read `item.widget` on a grid item
  narrows first: `if (!isCanvasItem(item)) item.widget`, or walks `placedIn(doc)`. The viewer draws a canvas cell as
  a canvas board, fitted to its cell (without a `height`, the cell keeps the canvas's proportions) with its own zoom
  buttons; the grid scrolls over it, and Ctrl/⌘ + wheel zooms it. The grid editor adds one (**Add canvas**) and
  edits its canvas in the canvas editor (**Edit canvas**, back with **← Grid**), in the grid's own history. The
  `remove` edit command takes a canvas cell's nodes, connectors and decorations.
- A grid item can span rows: `rowSpan` (1–6, from medium width up) — a map or a large panel beside a column of
  smaller cards, the items after it filling the rows beside it in order. The grid editor sets it (`UBoardLabels.itemRowSpan`).
- A template value or a connector label can show a number with a comma every three digits: `{{orders | grouped:0}}`
  reads `61,700` — `fixed:N`'s digits after the point, grouped.
- `UBoardLabels.canvasCell` (a canvas cell's name — its tag in the grid editor, its region's in the viewer),
  `wheelZoomHint` (the line a canvas cell shows when the wheel scrolls past it), `addCanvas`, `editCanvas`,
  `backToGrid` and `canvasHeightAuto`. A host writing its own labels in full needs them.

## [0.28.0] - 2026-10-20

### Changed

- Widgets come from `@iyulab/u-widgets` 0.36. A `form` written in formdown (`formdown`) is read by formdown itself:
  attributes are separated by spaces (`R[min=0 max=100]`), a multiselect is `s[multiple]`, and a toggle needs a
  `fields` array. A `form` takes `fieldStates` — values suggested for its fields, picked with a click.

### Added

- **Breaking: `QualityReason` has `pending`** — the source is being read and has not answered yet, with no earlier
  answer to show meanwhile (a slow source, the first time a board reads it). `REASON_LABEL`, the default `QualityText`
  and the Korean labels have text for it. A `QualityText` or a `Record<QualityReason, string>` written out in full
  needs a `pending` entry.

## [0.27.0] - 2026-10-20

### Added

- `QualityReason` `source`: the source answered with success but said in its answer that it could not serve the
  request. A host that keeps its own words for each reason (`QualityText`, `UBoardLabels.qualityText`) needs one for
  it — a `Record<QualityReason, string>` without it no longer compiles.
- `ResolvedBinding.message` — what went wrong, in words for whoever can fix the binding or its data source. The binding
  editor's preview shows it beside the cause, and a failed explore says it.
- `SourceErrorField`, `sourceErrorIn(body, field)` and `isSourceErrorField(field)` in `@iyulab/u-board/domain`: where a
  source that answers an error with success writes its status, and the error such an answer reports.

## [0.26.0] - 2026-10-20

### Added

- A drawing colour can be a theme colour's name — `positive`, `warning`, `negative`, `accent` — wherever a board
  colours a part: a state's ring, a connector, a frame, a text. It is drawn in the widgets' palette for the board's
  `appearance` (`accent` is the board's own, else the theme's primary), so a ring and a gauge mean the same green and
  a dark board needs no second set of colours. The states editor offers the names. The board's `accent` itself still
  takes a colour.
- A bound connector label can keep its unit: when its text names `{{value}}`, the bound value fills that place —
  `"{{value | fixed:1}} Mbps"` reads `820.4 Mbps` — and `—` stands in while there is no value. Text without `{{` is
  replaced by the value, as before. Strict validation refuses a pattern that names anything else, or one with no
  `label` binding.

### Changed

- Every size inside an element includes its padding and border (`box-sizing: border-box`, for a template's markup
  and a script element's page alike), so a root of `height: 100%` with padding fits its box instead of being cut off
  at the bottom. An element that relied on the old sizing can say `box-sizing: content-box` in its own CSS.

## [0.25.0] - 2026-10-20

### Added

- A `template` element may use a description list — `<dl>`, `<dt>`, `<dd>` — for names and their values.
- A template value may say how many digits a number shows after the point: `{{inlet | fixed:1}}` (0–6) — `24` and
  `24.25` read as `24.0` and `24.3` side by side. Anything that is not a number shows as it is.

### Changed

- A canvas document field written under `/components` (`instances` beside the definitions) is refused with where it
  belongs — `/instances`, beside `/components` — instead of «expected an object». A component can no longer be named
  after a document field (`nodes`, `instances`, …).

## [0.24.0] - 2026-10-19

### Added

- The grid editor duplicates the selected item (**Duplicate item**) right after it — its widget, bindings and layout;
  the copy is selected.
- `applyEditCommands(doc, commands)` (`@iyulab/u-board/domain`): the edits that change a board in more than one
  place, as the editor makes them — rename or remove an element or a symbol, remove parts with the lines and triggers
  that name them, make a component, detach an instance, rename or remove a component with its instances. All or
  nothing; a command that cannot run throws `EditCommandError` with the path it is about.
- `documentPatch(before, after)` (`@iyulab/u-board/domain`): the JSON Patch that turns one document into another —
  members and id-carrying list items changed where they are, removed from the last, added at the end — so a change
  made on a whole document is sent as the few operations it made.

### Changed

- **Edit component** draws the component's parts as an instance will: each `{{name}}` filled with the parameter's
  default, else with the first instance's value — it drew the `{{name}}` text itself. The component keeps its
  placeholders; a name nothing fills stays as written.
- A node or frame added while a component is edited goes near the component's origin, among its parts — it was
  placed from the visible corner of the view and stood off from every instance.

### Fixed

- Validation refuses an element placement's binding key that starts with `props.` (`"props.status"`) when the element
  declares no prop `props` — it wrote into `props.props` and the element never drew the value; the key is the path
  inside the props (`"status"`).
- Validation reports a component that does not hold at the component only: a connector or a trigger naming a part
  of one of its instances was reported as naming nothing too, with a hint that a connector joins only `/nodes`.
- `applyJsonPatch`: a `replace` keeps the member where it stands among the others — it moved it last.

## [0.23.0] - 2026-10-17

### Added

- The editor names a part a component instance draws by the instance and the part — a line's end ("Status 1 →
  press-2 › Temp"), and the choices of a trigger, which can now name such a part, its states offered too.
- The editor makes the selected nodes and frames a component (**Make component**) — the lines between them go with
  them, and an instance draws them where they were, the board's other lines and triggers to them renamed — and draws an
  instance as parts of the board's own again (**Detach into parts**), its values filled in.
- The editor edits a component as a board of its own (**Edit component** on an instance): its parts on the canvas,
  its parameters as a JSON Schema in its panel, a bar above the toolbar naming it with the way back — each change
  written into the board, so every instance draws it and Undo takes it back. A part taken out of it goes from every
  instance, with the board's lines and triggers to it. The board's elements and symbols stay edited on the board.

### Changed

- `@canvas-kit/core` `^0.8.0`, `@canvas-kit/designer` `^0.10.0`, `@canvas-kit/viewer` `^0.5.4`.

### Fixed

- In the editor, a line of the board's own that runs over a component instance is picked there too — the instance's
  box lay over it.
- In the editor, a selected component instance takes no resize or rotate handles — its size is its component's; they
  showed, and let go of, it sprang back.

## [0.22.0] - 2026-10-17

### Added

- Components: a canvas board defines a group of parts once (`components` — nodes, connectors between them and
  decorations, from its own origin, with declared `params`) and draws it any number of times (`instances` — a point,
  `anchored`, a value per parameter). `{{name}}` in any text of its parts, a binding's `ref` included, takes the
  instance's value. `expandComponents` gives the board as drawn — each part with the id `<instance id>/<part id>`
  (`instancePartId`), which a board connector, a trigger and the board state use — and `resolveDocument` and
  `bindingsIn` expand first, so a share link reads only what the instances name. `validateViewDocument`, the JSON
  Schema and the advice know components — the layout advice judges the board as drawn, saying what lies within one
  instance at the component and what involves an instance at the instance. In the editor an instance is selected,
  dragged and deleted as one (its parts drawn locked under it, the board's lines and triggers to its parts going with
  it), its parameter values edited in its own panel; renaming an element renames it inside components too. Editing a
  component itself comes later.

### Changed

- `validateViewDocument`: a field of an element definition written beside the elements (`/elements/template`) says it
  belongs inside one, `/elements/<name>/template`.

### Security

- `@iyulab/u-widgets` `^0.35.3`: a quote in a markdown widget's link can no longer add an attribute (an event handler)
  to the link, and a heatmap's tooltip escapes its row and column names. A board's widget specs are often written by a
  language model — take this.

## [0.21.0] - 2026-10-17

### Added

- Connector `style.route`: `straight` (the default) or `orthogonal` — out of the side facing the other node, one
  right-angle turn at the middle of the gap, into the other's facing side (straight when the two line up, or when the
  boxes overlap and leave no gap to turn in). Side-by-side connectors stay apart along the whole line; the label sits
  along the line's length, arrowheads point along the run they end, and the layout advice follows the turn. The
  editor's connector panel has a **Route** choice. `CONNECTOR_ROUTES` lists the routes.

### Changed

- `applyJsonPatch` (and `getByPointer`): a pointer naming a member an object does not have says what that object does
  have, and where the member is when one of its members holds it — `nothing at /nodes/0/props — /nodes/0 has id, x,
  widget; "props" is at /nodes/0/widget/props`.
- `@iyulab/u-widgets` `^0.35.2`: a Gantt's `color` and `label` and a histogram's `value` are described as theirs in the
  widget help (they read as another widget's).

## [0.20.0] - 2026-10-17

### Added

- `lintViewDocument(doc, { geometryLimit })`: how many layout findings are listed one by one before the rest fold into
  one counted line (`Infinity` lists them all). The folded line carries `count`, how many findings it stands for.

## [0.19.0] - 2026-10-16

### Added

- `AuthoringView` edits states and triggers: a **States** section in the property panel (which binding, the value →
  state rows of the value-map form, each state’s ring colour, blink and hide; renaming a state carries its look;
  removing the binding the states are read from takes them away in the same edit) and a **Triggers** section (the
  selected part’s triggers, and in the board panel the ones that run when the board opens). A trigger is written once
  it is complete and valid. Style contract: `ub-panel__section`, `ub-panel__state-looks`, `ub-panel__state-look`,
  `ub-panel__trigger`, `ub-panel__trigger-action`.

### Fixed

- Deleting a part in `AuthoringView` (`removeParts`, `removeGridItem`) also removes the triggers on it, those waiting on
  its state and actions bringing it into view — a trigger naming a part the board does not place is refused on save,
  so the board could not be saved.

## [0.18.0] - 2026-10-16

### Added

- **Triggers** — `triggers` at the top level of either kind: `on` an event (`click`, `element`, `enter`, `leave`,
  `open`), optionally `when` a part is in a state, `do` actions (`open-link`, `focus`, `emit`, `go-to-board`). Validated
  with paths, in the JSON Schema, and run by `ViewerPage` — a part with a click trigger becomes a button named by its
  caption (or id), each trigger fires at most once a second, links open only `https` or this installation’s paths.
  Host props `boardId`, `onTrigger`, `onNavigate`, `linkOrigins` on `ViewerPage` and `AuthoringView` (View only);
  `BoardEvent` is exported from `./viewer`.
- Elements raise events: `ub.emit(name)` in a script element; a region of a template element’s markup marked
  `data-ub-event="name"`, raised by a click — and, where a trigger listens for it, by Enter or Space (the region is made
  focusable and a button unless the markup says otherwise).
- `firedBy`, `stateChanges`, `linkFor`, `elementListeners`, `FiringLimit` and `isTriggerLink` in `./domain`, for a host
  that draws a board its own way.

### Changed

- `@iyulab/u-widgets` `^0.35.0`: gauge and progress show their value in the widget’s locale, `number:N`/`percent:N`
  format hints, a value x axis for line and area charts.
- `applyJsonPatch`: an index that is not in a list says how long the list is (“the list has 44 items (0–43)”).

## [0.17.0] - 2026-10-16

### Added

- **States** — `states` on a node or a grid item (`StateRule`: `from` one of its widget’s bindings, a `map` to state
  names, `looks` per state — `outline`, `blink`, `hidden`). Resolved parts carry `state`; the frame is marked
  `data-state`, says the state first in its title and announcement, and draws the look around itself — the quality
  border is unchanged. Blinking needs the default stylesheet (`.ub-state-blink`, with `--ring` when the look has a ring)
  and stops under `prefers-reduced-motion`. Authoring is through the document for now (the source view or a tool).
- **Board state** — `boardStateOf(resolved, { now, revision? })` and the `BoardState`/`PartState` types: each part’s
  state, worst connection quality and its cause, oldest observation — no values. `ViewerPage`’s `onBoardState` hands it
  to the host each time new values are drawn (`stale` once the view stops updating).
- `ValueMap` and `ValueRange` take the type of the value they give (`ValueMap<string>` for state names); existing uses
  are unchanged.
- `lintViewDocument` points at a look for a state its map never names.

### Changed

- `lintViewDocument` says two overlapping nodes once: their captions lying under each other or running together are
  no longer reported as well — moving the nodes apart fixes them.
- `applyJsonPatch`: a `replace` of an object member that is not there says that `add` sets one.
- `validateViewDocument` with `strict`: a field a part does not have reads “an element definition has no …”.

## [0.16.0] - 2026-10-16

### Added

- `RectShape.labelFill` — a frame's name in a colour of its own (a light frame line under a darker name), the stroke's
  when left out. The decoration panel sets it.
- **Symbols in the editor** — beside the board's elements, its symbols: each with how many templates and symbols
  place it by name, a new one, and the editor of one (name, `viewBox`, markup) with its problems said at once and a
  preview drawn as an element would draw it. Renaming a symbol renames its uses by name; one in use cannot be deleted.
- **Undo and Redo** in the editor, for every edit of either kind of board — the toolbar's buttons, or Ctrl+Z (⌘Z)
  and Ctrl+Shift+Z or Ctrl+Y. What is typed into one field, until focus moves on, is one step; in a field being typed
  into, Ctrl+Z is the field's own. The last 100 steps since the board was opened are kept; viewing turns them off.
  Labels `undo`, `redo`.
- The grid editor moves an item dragged onto another to that item's place (the panel's buttons still move it a
  place at a time, by keyboard too).
- The script element frame runtime keeps the clock a bounded loop asks (`__ubLoopStart`, `__ubLoopCheck` — a
  second): a server that bounds each loop of the element's code with it (U-Board's does) has a loop that never ends
  throw instead of holding the frame.
- `elementFrameLabel(hash)` and `{definition}` in `elementFrames` — a frames address with an origin per definition
  (`https://{definition}.frames.example.com/api/element-frames/<board>`); a script element's frame is loaded from the
  address with its definition's label in place.

### Fixed

- A JSON Patch `add` under a part the document does not have yet (`/symbols/valve` on a board without symbols) says
  to add that part first; a path `"/"` meant as the whole document is told the whole document is `""`.

### Changed

- **A node that gives no box takes the size of the element it places** (`ElementDefinition.size`), as an image without
  a size takes its own; a node placing a prepared widget, or an element without a size, is still 160 × 100. Every
  place that draws or measures a node — the renderer, the editor, the layout advice, anchors, the board's extent —
  asks one function, `nodeSize` (or `sizedNodes` for a board's nodes), exported from `@iyulab/u-board/domain`.
  `anchorPoint`, `coordinateOf` and `placeAt` now take a node whose size is settled.
- The editor selects a node or decoration it adds, as it already did a connector, so the panel to edit it opens at
  once.

## [0.15.0] - 2026-10-16

### Added

- **Connector arrowheads** — `style.arrow`: `none` (the default), `end` (pointing at `toNodeId`), `start` (pointing at
  `fromNodeId`) or `both`. A head is filled in the line's colour, grows with its width, and its tip touches the box it
  points at; the line stops inside it. `style.arrow` is bindable, so a flow that changes sign turns its arrow through a
  value map (`ranges: [{ max: 0, value: 'start' }, { min: 0, value: 'end' }]`). `CONNECTOR_ARROWS` and
  `STROKE_DASHES` list the words each takes.
- **`Connector.labelAt`** — where along the line its label sits, from 0 (the `fromNodeId` end) to 1 (the `toNodeId`
  end). Left out, the label stays at the middle, side-by-side connectors' labels taking turns along their line.
- The schema and strict validation know both, with the words `style.arrow` takes in the error.
- **Each connector has a place on the page.** The viewer lays a display-only mark (the pointer passes through it)
  over the box a connector's line, heads and label take, marked `data-connector-id`: its label is text for a screen
  reader and how current its bound values are is announced as a node's is — a canvas draws the line, so neither
  reached assistive technology before. A page reading the board (a test, a tool taking a picture of one connector)
  finds it there.
- **Connectors are authored in the editor.** Select two nodes (Shift + click the second) and "Connect nodes" joins
  them, the new line selected so its panel opens; click a line, its heads or its label chip to select it. The
  connector panel reverses its direction and sets its label and `labelAt`, colour, width, dash and arrowheads (named
  by the node they point at), and binds any of `CONNECTOR_BINDABLE` with the same binding editor a widget uses.
  Connectors follow their nodes, so they are selected but never dragged (canvas-kit `fixed`).
- **Delete** — a toolbar button and the Delete or Backspace key remove the selected nodes, decorations and connectors;
  a node takes the connectors that join it along.
- A node frame not showing a current headline value carries `data-quality` (`stale` or `disconnected`), as a
  connector's mark does — one attribute for how current any placed part is.
- **Frames name themselves** — a rect decoration's `label` is drawn inside it at `labelAt` (`top-start` when left
  out), `labelSize` (13) in the frame's stroke colour; `radius` rounds its corners and `dash` takes a connector's line
  styles. A text decoration's `anchor` says which point of the text its `x`/`y` is (`top-start`, the top-left, when
  left out — `center` centres it), and `background` fills a box around it. One vocabulary of nine points
  (`Placement`, `PLACEMENTS`) for both. The editor's decoration panel sets all of them; the schema, strict
  validation and the layout advice know them (a frame's name counts as a text a node can cover; a text's own
  background covers a frame edge under it).

- **A board's accent** — `accent` (a canvas or a grid view) is the colour its widgets and elements fill and highlight
  with, in place of the theme's primary colour: it sets `--u-widget-primary`, the first series colour and the ink on a
  primary fill (light, or dark on a light accent) for every widget and element on the board. Set in the editor's
  board panel; the schema and strict validation know it.
- **Shared symbols** — a document's `symbols` (`SymbolDefinition`: a `viewBox` and SVG `markup`, by name) are drawings
  every template element can place with `<use href="#name">`. Each element's isolated root receives the symbols its
  filled markup places, and those they place — so a value can choose one (`href="#state-{{state}}"`) — held to the
  template policy. Validation names a `<use>` of a symbol the document does not define, and a symbol with values.

### Changed

- `ConnectorDash` is now `StrokeDash` — the same line styles serve a connector and a frame.

## [0.14.0] - 2026-10-16

### Added

- **`Node.caption`** — a name drawn centred under a node's box, outside it, on a chip of the board's paper and over
  the connectors (viewer and editor alike). Connectors end at the box, so a device's lines meet its icon however long
  its name. The view fits it, `lintViewDocument` counts it as a text (under another node, running into a text), and
  the schema and strict validation know it.

### Changed

- `validateViewDocument` says what it got where a value is of the wrong kind — «expected true or false — got an object
  {"enum":["false"]}», «expected an array — got an object {…}», «… — it is missing».
- `applyJsonPatch` says when an operation is wrapped in `"op"`, and which fields an operation without a `path` has;
  `validateViewDocument` says when a document is wrapped in its own `"kind"`.
- **A connector's label and style can be bound** — `Connector.bindings` on `label`, `style.stroke`,
  `style.strokeWidth` and `style.dash` (`CONNECTOR_BINDABLE`), the same shape as a widget's bindings, maps included.
  `resolveDocument` reads them (`resolveConnector`; a value is taken only in the form its path draws, else the static
  value stays) and a resolved connector carries `quality` per path; a bound label not showing a current value is
  rimmed amber or grey. `bindingsIn(doc)` walks every binding of a document — widgets' and connectors' — for whatever
  needs to know what a board reads (the share routes, the attribution line). The schema and validation know them.
- **`lintViewDocument` also counts connector labels** (by their chip — under a node, running into another text) and
  **a frame's edge running through a text** (a rect decoration's stroke across a text, unless a filled rect drawn
  after the frame covers the text — a title tag). A text crossed by a connector is judged against the line as drawn,
  edge to edge and side by side. Connector placement (`placeConnectors`) is one geometry for the renderer and the advice.

## [0.13.0] - 2026-10-16

### Added

- **Editing a placed element in the property panel** — `AuthoringView` reads the board's `elements`: the widget-type
  choice lists them under "This board’s elements" (choosing one starts from its schema's defaults), the props its
  definition's schema lists get a control each — text, a choice, a number within its bounds (whole for `integer`),
  yes/no — and lists and objects stay in the JSON editor, and a binding offers those props as what it fills. An
  element is named by its name where the editor names widgets, and the type choice still shows an element the board
  no longer defines.
- **Editing the board's elements** — while nothing is selected, `AuthoringView` lists the board's elements (how each
  is drawn, where it is placed, one placed but not defined) and opens one to edit: its name (renaming moves every
  widget placing it), template or script, CSS, props schema, origins and size, with the document's own checks of the
  definition shown as it is typed and a template previewed as it is typed. A new element starts from a small template;
  one still placed cannot be deleted.
- **A script element whose code stops answering is stopped** — the page asks a running frame every two seconds
  whether it still answers (`ub:ping`/`ub:pong`) and removes one that leaves a question unanswered for six seconds, with
  a notice on its box. Where the browser runs the frame in a process of its own (Chrome and Edge with site isolation)
  the page stays usable meanwhile. A frame says it answers in its ready message, so frames from an older server are not
  asked.

### Changed

- **A connector can carry a `label` and a `style`** (`stroke`, `strokeWidth`, `dash`: `solid` | `dashed` | `dotted`),
  and is drawn from the edge of one node's box to the edge of the other's — it used to run between their centres,
  under both widgets. A label sits on a chip of the board's paper at the line's middle, over every line; connectors
  joining the same two nodes are drawn side by side. The viewer and the editor draw connectors with one function.
  (`ConnectorStyle`, `ConnectorDash` are exported types; the schema has both fields.)
- **`lintViewDocument` says where a canvas board's parts would be drawn over one another** — overlapping node boxes,
  a text decoration under a node, a connector through a text, texts running together; at most ten, then how many more.
- **`validateViewDocument` refuses a connector to a node the document does not have** (it was drawn as nothing).
- **`validateViewDocument(value, { strict: true })`** — for a document about to be written: it also refuses a field
  the format does not have, naming the fields that place has, and a decoration colour outside hex, `rgb()`/`rgba()`,
  `hsl()`/`hsla()`, CSS colour names, `transparent` and `none`. Without it, unknown fields are still ignored, so a
  document from a newer version opens.
- A decoration colour of `none` paints nothing, in the viewer and in the editor — it used to come out black, or in
  the colour of the decoration drawn before it.
- A canvas node's frame carries `data-node-id` (`NodeFrame`'s new `nodeId`) — how a page or a tool finds one node
  on screen; a grid cell already carries `data-item-id`.
- `@iyulab/u-board/domain` exports `DEFAULT_NODE_WIDTH` and `DEFAULT_NODE_HEIGHT` — the size a node without its own
  width/height is drawn at.
- `UBoardLabels` has two more labels, `elementProps` and `boardElements` (`DEFAULT_LABELS` and `KO_LABELS` carry
  them) — a host that builds a full labels object adds them.
- `@iyulab/u-widgets` ^0.33.2: a horizontal chart lists its categories in the data's order, a reference line the data
  does not reach is drawn with the value axis reaching it, its label is no longer cut off, and `status` keeps its rows
  together in a taller cell; ^0.34.0 since.
- `@canvas-kit/core` ^0.6.0, `@canvas-kit/viewer` ^0.5.2, `@canvas-kit/designer` ^0.8.0.

## [0.12.0] - 2026-10-15

### Added

- **Elements in the document format** — a board can define what no prepared widget draws, once, and place it by name:
  `elements: { <name>: ElementDefinition }` with `{ type: "element:<name>", props }` on any node or grid item. A
  definition is a `template` (HTML or SVG with `{{prop}}` values, `{{#list}}` and `{{^flag}}` sections, every value
  escaped, no script) or a `script` (code for a sandboxed frame), with a props schema (a JSON Schema subset), CSS for
  its own markup, its own size and the `https` origins it loads from.
- **Template elements are drawn** — `ViewerPage` and the editor draw each into an isolated root of its own: its CSS
  reaches only its markup, the page's does not reach in, and the board's theme arrives as `--u-widget-*` CSS variables
  (the colours of the prepared widgets). The markup policy is applied again after the values are filled, so a value
  cannot bring in a URL or CSS its template did not.
- **Script elements are drawn** — each in `<iframe sandbox="allow-scripts">` from a document its server builds, an origin
  of its own with no network, its props and the board's theme sent by message (`ub.onProps`), errors shown on its box,
  loaded as it nears the screen. `ViewerPage` and `AuthoringView` take `elementFrames`, where the frames are served;
  `elementDefinitionHash` names a definition for that address, and `elementFrameHtml`/`elementFrameScripts` build the
  frame for a server that serves one.
- `ViewerPage` and `AuthoringView` `elementOrigins` — the origins an element may load from when it also lists them;
  none by default.
- `validateViewDocument` holds definitions to the element contract and placed elements to their definitions — a
  template’s markup and CSS to the markup policy (no script, no event handler, a URL only to a fragment, an inline
  image or a declared origin), a props schema to its keyword subset, props to the schema — each problem with its path.
- `lintViewDocument` — advice on a valid document: an element placed nowhere, more than 30 script elements, an
  element heavier than 32 KB.
- The published JSON Schema describes `elements`, and names the rules it cannot express.
- `applyJsonPatch`, `getByPointer`, `JsonPatchError` — JSON Patch (RFC 6902) and JSON Pointer (RFC 6901): a document
  changed by a list of operations, entirely or not at all, with the failing operation named.

## [0.11.0] - 2026-10-15

### Added

- **A second view kind, the grid view** — widgets in order, each taking a span of a 12-column row (`GridView`,
  `GridItem`: `span`, `spanMedium`, `height`). `ViewerPage` shows it: items in order on cells, laid out to the width
  of the viewer's own container (one per row below 600px, 6 columns below 1024px, 12 above), rows as tall as their
  tallest item, each item's data quality marked as a canvas node's is; no pan or zoom, it scrolls. `AuthoringView`
  edits it: its items in order, "Add item" after the one selected, each item's width at full and medium size, its
  height and its place in the order in a layout panel above the widget's, and the layout seen at a wide, medium or
  narrow width. Importing a document of the other kind opens it in that kind's editor.
- **`emptyViewDocument(kind)`** — a document of either kind with nothing on it yet, what a new board starts as.
- **`placedIn(doc)`** — every placed widget of a document of either kind, resolved or not: the walk for code that
  looks at every binding. Both kinds place a `Placed` (`{ id, widget }`), which a canvas `Node` extends.
- **A JSON Schema of the view document**, `@iyulab/u-board/view-document.schema.json` (2020-12) — the rules
  `validateViewDocument` applies, for a reader that has only the schema.

### Changed

- **Breaking: `ViewDocument` is `CanvasView | GridView`.** Code that read `doc.nodes`, `doc.connectors`,
  `doc.background` or `doc.decorations` narrows first — `if (doc.kind === 'canvas')` — or takes a `CanvasView`;
  code that walks every widget uses `placedIn(doc)`. Likewise `ResolvedViewDocument` is
  `ResolvedCanvasView | ResolvedGridView`, `resolveDocument` returns the kind it is given, and
  `useResolvedDocument`'s `resolved` is the resolved form of the document passed. `AuthoringView`'s
  `initialDocument` and `onSave` are a `ViewDocument` — an `onSave` written for a canvas view takes the union.
- **Breaking: ids are unique across a document.** `validateViewDocument` reports an id a node, connector, decoration
  or grid item shares with another part of the same document.
- **Widgets come from `@iyulab/u-widgets` 0.33.** Bar, line and area charts take `valueAxisZero: false`, so a value
  axis spans the data instead of always reaching zero (a control chart around its centre line, a temperature near
  180 °C), and `series[].lineStyle` takes the keyword `referenceLines` uses — `'dashed'` now draws a dashed line
  where it was ignored.

## [0.10.0] - 2026-10-15

### Changed

- **Breaking: the `./demo` entry point and `DemoAdapter` are gone.** Its fixed values under the id `demo-cmms` were
  a stand-in for a data source, and they could not follow a board anywhere it was shared. Bind to a real adapter;
  a binding whose adapter is not given resolves `disconnected`, as before.
- **Breaking: a smaller public surface.** Removed exports nothing outside the package used:
  `anchorPoint`, `coordinateAt`, `pointAt` (use `coordinateOf` / `placeAt`); `QUALITY_LABEL`, `REASON_LABEL` (the
  same words are `DEFAULT_QUALITY_TEXT.quality` / `.reason`); `isViewDocumentShape` (an empty
  `validateViewDocument(value)`); `valueAtPath`, `isTimeZone`. `ViewerPage` drops its file-import mode — `document`
  is required — and with it the `noDocument` label and the `ub-viewer__error` class.
- **The entry points carry the same document types.** `ValueRange` is exported, and `./viewer` now has
  `ReferencePoint`; the package root exports everything `./domain` and `./viewer` do (so `useResolvedDocument` too).
- **Breaking: `ViewerPage`'s `initialDocument` is `document`, and it follows a new one.** A different document
  given later replaces the one shown — a board saved again while it is open — resolving its bindings and keeping the
  user's pan and zoom unless it covers a different area. Pass the same object until the document changes.
  `AuthoringView` keeps `initialDocument`: the editor owns its copy once opened.
- **Breaking: `QualityText` has `brief`** — a few words per state and per cause for the mark the renderer now shows
  on a node (below). A `QualityText` written out in full needs them; `DEFAULT_QUALITY_TEXT` and `KO_LABELS` have them.
- **Widgets come from `@iyulab/u-widgets` 0.32.** Widget text now takes the page's `--u-widget-font-family` (and
  `--u-widget-font-mono` for code); an app that set `--u-widget-shadow-hover` can drop it — nothing reads it. A chart
  axis can show the time of day alone (`xFormat: { type: 'time' }`).

### Added

- `resolvedReading(reading)` (`./domain`): a reading that found its value as the binding's result — `live`, or
  `stale` with reason `lagging`. One place for what every reader of a reference reports.
- **A node whose value is not current says why, on screen.** The renderer tags the node, just above its frame, with
  the cause of its headline binding's state and, for a stale value, its age ("Source behind · 3 minutes ago", "No
  reply from source · 30 seconds ago"), in full however narrow the node and covering none of the widget. Until now the cause and the age were in the tooltip and the screen-reader announcement
  only, so a wall display showed a source that stopped updating and one that could not be reached as the same
  dashed frame.
- **Anchored nodes keep their coordinates when the background changes.** Replacing the background image with one of
  the same size keeps its reference points (the same drawing redone); one of another size clears them and says so.
  After the points change — edited, or given again for a new image — the board panel names how many anchored nodes
  no longer sit at the coordinates they had and offers to put them back (`placeAt`) or leave them. New labels
  `referencePointsNeeded`, `anchorsMoved`, `relocateAnchors`, `keepAnchors` (`KO_LABELS` included).

### Fixed

- `ResolvedBinding.observedAt` is documented as what it is since 0.9.0: the time the source says it observed the
  value when the reference names one (`observedAtPath`), else the time it was read.

## [0.9.0] - 2026-10-10

### Changed

- **Breaking: `QualityReason` has `lagging`** (see `maxAgeSeconds` below). A `QualityText` written out in full needs
  text for it — `REASON_LABEL` and `KO_LABELS` have it. `observedAtReads` takes `{age}`.
- **Requires `@iyulab/u-widgets` 0.30.1**, whose `date` and `datetime` formats read dates as APIs write them
  (`202610092100`, `2026-10-09 21:00`) — a chart axis of such times shows dates instead of digits.

### Added

- **Bind a list item by its fields, not its position.** Picking a value inside a list's element in the binding
  form's response explorer offers to name that element by one of its fields (`pickItemBy` — "id = ST-2"); the
  HTTP connector reference then carries `item: { list, where }` and a value path inside the item. A source that
  lists its records in another order on the next read no longer moves another record's value into the binding.
  The form keeps an existing `item` when a binding is edited. New labels `pickItemBy`, `pickItemByPosition`,
  `listItem`, `clearListItem` (`KO_LABELS` included).
- **The time a source says it observed a value.** The HTTP connector reference takes `observedAtPath` — a
  pointer, read where `valuePath` is, to the source's own time for the value — and `timeZone`, the IANA zone of
  a time written without an offset. A reading's `observedAt` is then that time: an hourly measurement fetched at
  :50 says it is fifty minutes old instead of new. Epoch seconds and milliseconds, ISO 8601 and its common
  variations, and compact digits (`202610091900`, as text or as a number) are read; a field that holds no time,
  or one later than the read, makes the binding `disconnected` with reason `format`.
- **Pick the observed time in the binding form.** Once the response is explored, the form offers the fields
  that read as a time where the value is read (inside the list item when there is one) and the time zone of
  the source — filled in with the author's own for a time written without an offset — and shows what the
  picked field reads as, warning when that is later than now. A binding edited later keeps both; changing the
  list item drops the field, which was read inside it. New labels `observedAt`, `observedAtWhenRead`,
  `observedAtHint`, `timeZone`, `unknownTimeZone`, `observedAtReads`, `observedAtLater` (`KO_LABELS` included).
- **A source that falls behind shows as stale.** The HTTP connector reference takes `maxAgeSeconds`: how old
  the source's value may normally be, by the time it says it observed it, as HTTP's `max-age` says of a
  response. Older, the reading is `stale` with the new reason `lagging` — the source answered with its latest,
  but the source is behind, not the network or the binding. The binding form takes it in minutes, and shows how
  long ago the picked time field's value was observed to choose it by. `stale` now covers that case too: the
  value shown is not current. New labels `maxAge`, `maxAgeHint`, `invalidMaxAge`.
- **Anchors as coordinates.** A background image can declare two reference points — a point of the image
  and the coordinate it stands for (`referencePoints`) — and an anchored node's place is then a coordinate:
  `coordinateOf` reads it (the center of the node's box), `placeAt` places a node at one, `coordinateAt` and
  `pointAt` map any point. Each axis maps linearly; no projection is applied. `validateViewDocument` checks
  the two points are apart on both axes. New types `ReferencePoint`, `Coordinate`.
- **Place a node by coordinate in the editor.** With nothing selected, the board panel takes the background's
  two reference points (saved once all eight numbers are in and apart on both axes, cleared together). A
  node's panel anchors or frees it and, for an anchored node on such a background, shows its coordinate and
  moves it there when one is typed. New labels `referencePoints`, `referencePointsHint`, `referencePoint`,
  `imageX`, `imageY`, `coordinateX`, `coordinateY`, `referencePointsApart`, `referencePointsIncomplete`,
  `clearReferencePoints`, `anchored`, `anchorNeedsReferencePoints` (`KO_LABELS` included).
- **`@iyulab/u-board/domain` reads the HTTP connector reference.** `HttpRef`, `isHttpRef`, `readHttpRef` (a
  parsed response → the value and its observed time, or why not), `parseSourceTime`, `valueAtPath` and
  `findHttpRefItem` — the reading the hosted connector does, for a host that answers the same references.

## [0.8.0] - 2026-10-09

### Changed

- **Widgets take data as an API returns it.** A chart bound to a time series answered as one array per field
  (`{ "time": [...], "temp": [...] }`) now draws it, where the viewer showed "Invalid widget spec"; a chart or table
  bound to records with nested fields (GeoJSON `properties`) reads them by dotted path (`properties.mag`), and a
  table shows them as columns instead of `[object Object]`. A widget whose bound value still does not fit lists why in
  the board's language. Requires `@iyulab/u-widgets` 0.30, which this release depends on.

### Added

- **Where a board's data comes from, under the board.** An adapter can carry `attribution` (`{ text, url? }`,
  new type `Attribution`) — how its source asks to be credited, which open-data licenses commonly require.
  `ViewerPage`, and `AuthoringView` in view mode, name the credit of every adapter the board binds to, once each,
  on a line under the board ("Data:", `KO_LABELS` "데이터 출처:"); a link only for an http(s) `url`.
  `ViewerPage`'s new `attribution={false}` leaves the line to a host that shows it itself. New label `dataSources`.
- **A reason for an answer that cannot be read: `QualityReason` `format`.** The source answered, but in a form
  the binding cannot read — XML or HTML where JSON was needed, or a value path into plain text — which reported
  `address` ("bound value not found at the source") and sent the author looking for a wrong field.
  `REASON_LABEL.format` and `KO_LABELS` say it. A `QualityText` of your own needs a `format` entry.
- **The binding form warns about a key in the request path.** A path carrying what looks like a credential
  (`serviceKey=`, `apiKey=`, `access_token=`, …) shows `keyInPath` under it: a board keeps its paths and a share link
  hands them out. New label `keyInPath` (`KO_LABELS` included).

## [0.7.0] - 2026-10-09

### Changed

- **A widget stays inside its node.** The widget takes the node's box exactly, where before the box was only its
  minimum: in a node smaller than the widget drew itself, a gauge or chart ran past the box and over its neighbours.
  Now a chart lays itself out compactly, a gauge or image scales down whole, and a table or list scrolls inside the
  node. Requires `@iyulab/u-widgets` 0.29, which this release depends on.
- **The board's settings are in the panel.** While nothing is selected, the panel shows the board itself — its
  background image and its tone — where it showed only "Select a node."; the toolbar keeps adding, saving, the mode
  and the view, and fits one row at 1024px. Labels: `boardHeading` is new (the panel's heading), `appearance` now
  names the tone picker ("Tone", `KO_LABELS` "바탕") rather than the board, and `selectNode` says how to edit a node
  or a decoration. The `ub-authoring__appearance` class stays on the picker; the panel is `ub-panel--board`.

## [0.6.0] - 2026-10-09

### Added

- `labels.locale` — the language of the labels (`en` in `DEFAULT_LABELS`, `ko-KR` in `KO_LABELS`). The widgets on
  the board speak it (their own text, such as a table's pagination or a region's name), and the property panel
  names widget types, data fields and options in it — short names from the widget library ("Minimum", "최솟값"),
  with the library's description as the field's tooltip. With `KO_LABELS` the widgets' own text is Korean too.

- `ViewDocument.appearance` (`'light' | 'dark'`, light when absent) — the board's tone, set to match its
  background. On a dark board the widgets take their dark palette and the paper is dark (`--ub-board-bg-dark`),
  so a dark drawing's widgets read; a text decoration given no colour is drawn in a light ink there. The
  authoring toolbar picks it (`labels.appearance`, `appearanceLight`, `appearanceDark`); a light board leaves the
  field out. The validator accepts only the two values.

### Changed

- **The authoring view edits the board where its widgets are.** Each node's widget is drawn live in place on the
  editor, over the node's footprint, with its widget type named above it; the pointer passes through to the
  node, so selecting, dragging and resizing work as before. The live preview beside the editor is gone: an
  Edit / View switch in the toolbar shows the same board as a shared link does, pan and zoom kept — the editor
  has the width the two panes used to share. **Breaking:** `labels.editorHeading` and `labels.previewHeading`
  are removed and `labels.mode`, `editMode`, `viewMode` added; the class `ub-authoring__pane-heading` and the
  `ub-authoring__pane--editor`/`--preview` modifiers are gone, `ub-authoring__mode`, `ub-authoring__node` and
  `ub-authoring__node-tag` are new. The editor's accessible role is `application` (canvas-kit designer 0.7).
- **Breaking:** `labels.widgetTypeNames` is removed — the type picker names every widget type as the widget library
  does, in `labels.locale`, where the labels named three. Requires `@iyulab/u-widgets` 0.28.

## [0.5.0] - 2026-10-08

### Added

- The default stylesheet has dark fallbacks: the authoring view and the viewer follow the page's declared theme
  (`<html data-theme="dark" | "light">`) and, without one, the system preference — the rule the widgets follow.
  The board itself stays light: its paper (`--ub-board-bg`, white) and the widgets on it.
- The widget form shows each option's default where the value is left out (a gauge's range 0–100, a layout's
  default choice).
- The property panel edits a widget's values with controls: the data fields the widget library
  describes (`@iyulab/u-widgets/tools` `WIDGET_DATA_FIELDS` — a text box, a number, or a choice for a
  set of words such as a status level) and every option whose value is a text, a number, a yes/no or a
  choice (`getWidgetOptions`), each named by the library's description with its key. A value is written when its field is left; a cleared number is
  removed, so the widget's default applies; a bound field is marked. The JSON editor stays for
  everything else, folded under "Advanced", and the panel says how many options only it holds.
- The binding form picks the prop to bind from the widget's data fields — named, with the bound ones
  marked — and takes any other path when "Another path…" is chosen (or for a widget with no known
  data fields).
- Styling hooks: every element of `AuthoringView` and `ViewerPage` carries a stable class name
  (`ub-authoring`, `ub-panel`, `ub-viewer`, `ub-action`, …), and an optional default stylesheet,
  `@iyulab/u-board/styles.css`, gives them a finished look. The sheet reads `--ub-*` custom
  properties (colors, spacing, type, `--ub-panel-width`) with its own values as fallbacks, so a host
  restyles it with its own tokens, or with its own rules on the class names. Classes and tokens are
  listed in the README ("Styling").
- Label `wholeResponse`: the response explorer's name for the whole response (it was fixed Korean
  text).
- `AuthoringView` offers Export beside Save when the host saves (`onSave`): a board kept by the host
  can still be downloaded as the file Import opens — to carry it to another installation, or as a
  backup. That download does not count as saving.
- `Adapter.references()` (optional) and `AdapterReference`: an adapter with a known set of references
  lists them, and the binding form of `AuthoringView` offers them to pick from — by `label` when given
  — instead of the HTTP connector's path and value path. A binding's reference the adapter no longer
  lists stays selected. `DemoAdapter` lists its keys.
- `KO_LABELS`: every label in Korean, with times of day and ages in Korean (`timeText('ko')`,
  `ageText('ko')`), from the package root and `./viewer`. Pass it as `labels`, or lay your own words
  over it.
- `AuthoringView` sets the background image: "Background image" takes a PNG, JPEG, WebP, GIF or SVG
  file of up to 4 MB and keeps it inside the document as a `data:` URL at the image's own size in
  pixels — so a board needs no other store, opens the same on a network without internet access,
  and travels whole in a backup or an exported file — then fits the view to it; "Remove background"
  takes it away. A refused file says why (labels `setBackground`, `removeBackground`,
  `backgroundType`, `backgroundTooLarge`, `backgroundUnreadable`).
- A polling `ViewerPage` (`pollIntervalMs`) suits a board left open on a screen: it shows when its
  values were last updated, and once no update has arrived for two intervals it says it is not
  updating — an announced status — and shows every value as last known (`stale`) rather than
  current. Only a result in which some value arrived counts as an update — a viewer that reaches
  nothing does not read as "updated just now". It also re-reads within a few seconds when the page is
  shown again (`visibilitychange`, `pageshow`) instead of waiting for the next interval.
  `useResolvedDocument` returns `resolvedAt` and `stalled`.
- `Binding.map` (`ValueMap`): translates a source's value into the one a prop takes — `"Fault"` into
  a status level `"error"`, a temperature of 85 into `"error"` too. Tried in order: `values`, looked
  up by the value's text; `ranges` (`ValueRange` — `{ min?, max?, value }`, from `min` up to but not
  including `max`), the first one a number — or text that reads as one — falls in; `otherwise`;
  else the value passes through. Applied to a shown (`live`/`stale`) value before it reaches the
  prop; `validateViewDocument` checks its shape (`values`, `ranges` or both; each range a bound and
  `min` below `max`). `applyValueMap(map, value)` exported. The binding form of `AuthoringView`
  edits it — rows of source value → shown value, numeric range rows (a row with no end, or an inverted one, is named and
  keeps the binding from being saved), and a value for anything else — previews the mapped value,
  and marks a mapped binding in the list (labels `valueMapHeading`, `mapFrom`, `mapTo`,
  `addMapping`, `removeMapping`, `rangeMin`, `rangeMax`, `rangeTo`, `addRange`, `removeRange`,
  `rangeInvalid`, `mapOtherwise`, `mapOtherwisePlaceholder`, `mapped`).
- Labels `lastUpdated`, `notUpdating` and `time` (a time-of-day formatter), and `timeText(locale)` to
  build one.
- `ViewerPage` and `AuthoringView` `clock` (default `Date.now`): what a stale value's age and the
  time of the last update are measured by (`AuthoringView` passes it to its preview and binding form). `serverClock()` estimates a server's clock from the `Date` of its responses
  (`observe(response, sentAt)`), so a screen whose own clock has drifted still says "2 minutes ago"
  when it is. `toCanvasKit` takes `now`, `useResolvedDocument` takes `clock`.

### Fixed

- The binding form starts a new binding on the widget's headline value (`data.value` for `status` and
  `gauge`) while it is unbound, instead of an empty prop path whose placeholder looked filled in;
  when "Save binding" still cannot be pressed, the reason is shown beside it (and is its accessible
  description).
- The binding list shows what each binding points at (its reference, or request path and value
  path), not only its data source.
- The binding preview shows the value as text — `running`, not `"running"` — and says `live` in the
  labels' words rather than the raw quality name.
- The widget type picker names types (`widgetTypeNames`: Status, Gauge, Line chart) instead of
  showing their ids, and a new node starts with `newNodeLabel` / `newNodeValue` (Korean in
  `KO_LABELS`) instead of fixed English text.
- In `AuthoringView`, the background image and the connector lines could be selected and dragged; the
  editor then showed the board moved against its nodes while the document, and the preview, were not.
  They are drawn locked now (`@canvas-kit/core` `Shape.locked`), so a press on the drawing is a press on
  empty space.
- A widget fills its node's height: a chart in a node taller than its own default height was drawn
  at that default, leaving the rest of the box empty. In a node smaller than what a widget can draw
  in, the widget keeps its size as before.
- `AuthoringView`'s property panel has a fixed width (320 px). Sized by its content, the binding
  form's fields widened it until the editor and the live preview were squeezed to a sliver. Its
  fields are one per line, each with its label.

### Changed — breaking

- Requires `@canvas-kit/core` ^0.5.0, `@canvas-kit/designer` ^0.6.0 and `@canvas-kit/viewer` ^0.5.1
  (`Shape.locked`, which keeps the background and connector lines in place in the editor).
- The binding form no longer recognises the demo adapter by its id: a string reference is picked
  from `Adapter.references()`, and the form starts on the first adapter given (it used to skip the
  demo adapter) — list the adapter to start on first. Label `demoReference` is now `reference`, with
  a new `chooseReference` for the picker's empty line.
- The `react` and `react-dom` peer range is `^19.2.0` (was `^19.0.0`): the views read the clock
  through `useEffectEvent`, which React 19.2 introduced.
- `UBoardLabels` has new required members — `lastUpdated`, `notUpdating`, `time` and the value-map
  form's `valueMapHeading`, `mapFrom`, `mapTo`, `addMapping`, `removeMapping`, `mapOtherwise`,
  `mapOtherwisePlaceholder`, `mapped`, the response explorer's `wholeResponse`, and the authoring
  view's `widgetTypeNames`, `newNodeLabel`, `newNodeValue`, `bindingNeedsPropPath`,
  `bindingNeedsReference`, `previewLive`, `widgetData`, `widgetOptions`, `boundField`, `choiceDefault`,
  `advancedProps`, `moreInAdvanced`, `choosePropPath`, `otherPropPath` and `typedPropPath`. Code that builds a whole `UBoardLabels` (rather than the
  `Partial` the components' `labels` prop takes) must add them; spreading `DEFAULT_LABELS` covers it.
- The components no longer set their own look inline — spacing, type, borders and button looks come
  from `styles.css`; import it, or style the class names. Without it the views still work, with the
  browser's own controls. Colors that carry meaning stay inline and read tokens: failure messages
  (`--ub-error`), the viewer's "not updating" notice (`--ub-warning`, `--ub-warning-bg`) and node frames
  (`--ub-quality-stale`, `--ub-quality-disconnected`). Failure messages are announced (`role="alert"`).

### Changed

- Requires `@iyulab/u-widgets` `^0.27.0`: its option metadata (types, choices, defaults) drives the widget form,
  and its widgets follow the page or system theme when the page declares none — which is why the board pins its
  widgets to the light palette (above).
- Requires `@canvas-kit/viewer` `^0.5.0` (was `^0.4.0`; nothing here changes with it).
- Requires `@iyulab/u-widgets` `^0.26.3` (was `^0.24.0`). Widgets' own built-in text — region names,
  fallback cards — now goes through the u-widgets locale table, so a host can translate it with
  that library's `registerLocale`/`setDefaultLocale`. From 0.26.3 a widget element
  carrying the `hidden` attribute stops drawing (it used to stay visible).

## [0.4.0] - 2026-10-05

### Added

- `validateViewDocument(value)` checks every field the `ViewDocument` type promises — nodes,
  widgets, bindings, connectors, decorations and the background — and returns each problem as an
  RFC 6901 pointer with a message (`ViewDocumentIssue`). It leaves a binding's `ref` and a widget's
  `type`/`props` opaque and ignores unknown fields. `parseViewDocument` reports the same issues
  through `InvalidViewDocumentError.issues`.
- `ResolvedBinding.observedAt` and `ResolvedWidget.observedAt` (ISO 8601): when a `live` or
  `stale` value was obtained from its source, so a host can tell a last-known value of seconds ago
  from one of days ago. The hosted HTTP connector reports it.
- Connection-quality text for hosts that render their own UI: `QUALITY_LABEL`, `REASON_LABEL`,
  `worstQuality` and `describeQuality(widget, { text, now })`, exported from the package root and
  from `@iyulab/u-board/domain`. For a `stale` value with an `observedAt`, the text says how long ago
  it was obtained ("5 minutes ago") — in the canvas tooltip, the screen-reader announcement and the
  binding preview. `ageText(locale)` builds those words for another language.
- `ViewerPage` and `AuthoringView` fill their container when `width`/`height` are omitted, open with
  the whole document fitted into view (shrunk to fit, never magnified), and stay fitted as the
  container resizes until the user pans or zooms. "Fit to view" and zoom in/out controls sit next to
  the view, and the view pans and zooms from the keyboard. `ViewerPage` takes an `ariaLabel` for the
  board view (default "Board").
- In `AuthoringView`, the editor and the live preview share one pan/zoom, and a new node or
  decoration is placed where the author is looking. In the editor, a drag across empty space
  selects several nodes and decorations to move together (one undo step); Space + drag or the
  middle mouse button pans; the editor works from the keyboard (arrows move the selection or pan,
  Tab steps through the items, Escape clears the selection). While several items are selected, the
  side panel says how many instead of showing one item's properties.
- `labels` on `AuthoringView` and `ViewerPage` replaces any of the text they show (`UBoardLabels`,
  English defaults in `DEFAULT_LABELS`), including the words for connection quality.
  `describeQuality` takes the same words as its `text` option (`QualityText`,
  `DEFAULT_QUALITY_TEXT`).

### Changed

- `isViewDocumentShape` is now the type guard for `validateViewDocument` — it checks the whole
  document, not only the top-level fields, so it rejects documents it used to accept.
- Requires `@iyulab/u-widgets` 0.24.
- Requires `@canvas-kit/core` 0.4, `@canvas-kit/viewer` 0.4 and `@canvas-kit/designer` 0.5.
- `AuthoringView` no longer shows the edited document as JSON below the editor; pass
  `showDocumentSource` to keep that development aid.
- The node property panel and the decoration panel show English by default, like the rest of the
  components; they used to be in Korean. Pass `labels` to show another language.

### Fixed

- A widget keeps its static value when its binding is `disconnected`; only `live` and `stale`
  readings are merged into its props, as the API reference states. A numeric binding path segment
  (`items.1.value`) updates one array element instead of replacing the array with an object.
- Text decorations without a fill color are drawn in the viewer, the live preview and the share
  page; they were invisible there while the editor showed them. Text sits at the same place in the
  editor and the viewer (the viewer used to draw it one line higher).
- Fitting a document into view takes in the full box of each text decoration, not only its anchor
  point.
