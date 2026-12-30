# @iyulab/u-board-mcp

An [MCP](https://modelcontextprotocol.io) server that lets an AI assistant read and draw the boards of a
U-Board workspace — its own words to the assistant are in the tools it offers, starting with
`describe({ topic: "rules" })`.

It talks to a U-Board server with a **workspace API token**: in the console, open the workspace settings,
and under **API 토큰** make a token (`write` to draw, `read` to look). The token acts as you, in that
workspace only, and never handles a data source's credentials — you enter those in the console.

## Run it

```sh
UBOARD_URL=https://board.example.com UBOARD_TOKEN=ubt_… npx -y @iyulab/u-board-mcp
```

With Claude Code:

```sh
claude mcp add u-board --env UBOARD_URL=https://board.example.com --env UBOARD_TOKEN=ubt_… -- npx -y @iyulab/u-board-mcp
```

In a client's JSON configuration:

```json
{
  "mcpServers": {
    "u-board": {
      "command": "npx",
      "args": ["-y", "@iyulab/u-board-mcp"],
      "env": { "UBOARD_URL": "https://board.example.com", "UBOARD_TOKEN": "ubt_…" }
    }
  }
}
```

## Tools

| Tool | What it does |
|---|---|
| `describe` | What a board can hold and how to write one: `rules` (read first — how the tools change a board, then the board language), `kind:<name>` (a kind of part in full — its options with their types and defaults; several by commas, `kind:stat,chart.bar`, up to 8 in one read), `design:<name>` (a finished look to work from — a whole small board with its palette, typefaces and drawn parts), `schema` (with a JSON Pointer for one part). |
| `list_boards` | The workspace's boards. |
| `get_board` | A board, or one part of it by JSON Pointer (`/parts/pump`), with its revision. |
| `create_board` | A new board of a kind (`grid` or `canvas`), empty or with a first board. |
| `patch_board` | Changes part of a board with a JSON Patch (RFC 6902) on a revision; answers the new revision and advice. With `look: true` (where `look` is offered) it also draws the saved board and answers what `look` answers. |
| `edit_text` | Changes words inside strings of a board — an element's CSS or markup, a title — without sending the whole string: each edit names the string by JSON Pointer and the text to replace, which stands once in it; all are made or none; answers the new revision and advice. `UBOARD_EDIT_TEXT=0` leaves it out. |
| `board_history` | What changed, newest first: each revision with when, why and the places it changed; with `since`, everything that differs from that revision as one list. Offered when asked for (`--history`, `history: true`), by a store that holds the board's revisions (`DocumentBoardStore`, a board in a file). |
| `revert_board` | Puts the board back as it was at a revision, whole, as a new revision — the undo of every change since. Offered where `board_history` is. |
| `rename_board` | Renames a board; its id, share links and history stay. |
| `delete_board` | Deletes a board for good (marked destructive, so a client can ask first). A data source is removed in the console. |
| `validate` | Checks a board, a board with a patch, or — with neither — the board as it is saved, without saving. |
| `look` | A picture of a saved board as its viewers see it, with what went wrong while drawing and notes on its design; `focus` one part (`/parts/<id>`), or `appearance` the other paper. Needs Chrome or Edge on this computer, or `UBOARD_BROWSER`. Against a file (`--board`) it draws that board here, with no server. |
| `point_at` | Points at parts of the board on the person's screen while the assistant answers — a ring, a short label, the others faded. Changes nothing. Offered in your own app, where `onPoint` is given. |
| `list_sources` | The workspace's data sources — never a credential; a static one with the paths it answers and whether its answers are example data. Offered for one board too when its host gives it `sources`, or `--data`. |
| `sample_source` | What a source's response looks like: each value's JSON Pointer, type and example, and the fields that tell a list's items apart. |
| `create_source` | A data source that needs no credential — an API, or one that answers what is stored in it by path (example values when no source has them yet); one that needs a credential is made by a person in the console. |

Reads take a JSON Pointer so only the part needed travels, and a change is a patch answered with the new
revision — the document is never sent back. Every answer is compact JSON.

Every tool states its [MCP tool annotations](https://modelcontextprotocol.io/specification/2025-06-18/server/tools#tool), so a client can run a read without asking
and ask before a change: the tools that only read (`describe`, `list_boards`, `get_board`, `get_bundle`, `board_state`, `validate`, `look`,
`board_history`, `list_sources`, `describe_source`, `sample_source`) are `readOnlyHint`; the ones that may overwrite or remove what stands there (`patch_board`,
`edit_text`, `put_bundle`, `revert_board`, `delete_board`) are `destructiveHint`; the ones that only add (`create_board`, `create_source`) or only rename (`rename_board`)
say `destructiveHint: false`. `openWorldHint` is `false` for the tools that read or write only the workspace's own records, and `true` where the
answer comes from a data source or from drawing a board from its data.

### What changed, and going back (optional)

With a board in a file, `--history` (or `UBOARD_HISTORY=1`) offers `board_history` and `revert_board`, and a change takes a `reason`. They are
left out otherwise: a model reads every tool in every conversation, and most conversations only draw.

### A board as files (optional)

Start with `--bundle` (or `UBOARD_BUNDLE=1`) and two more tools read and write the same board as files — for an assistant that edits an
element's markup, style and script more than it moves parts. The board is still one stored document; the files are a way to read and write it.

| Tool | What it does |
|---|---|
| `get_bundle` | The board as files: `board.json` (parts, layout, states, skin — where an element's code or the background picture moved out it holds `{ "$file": path }`), `elements/<name>.html`, `.css`, `.js` (a name that is not word characters and dashes is percent-encoded) and `background.svg`. Without `files`: the list with sizes and `board.json`; with `files`: the text of those. |
| `put_bundle` | Saves the board from files, checked as any change is: `files` replace the files of the same path, `edits` (`{ file, old, new }`) change a file in place — `old` stands exactly once in it — so a long style is not sent again for a small change; the rest stays. An issue names the file it is in. |

### A board in the assistant's window (optional)

Against a server, start with `--app` (or `UBOARD_APP=1`) and one more tool, `show_board`, draws a saved board live in the conversation where the host
can show an [MCP App](https://modelcontextprotocol.io/extensions/apps/overview) — the library's own viewer in the host's sandboxed frame, its values kept
current. A host that cannot show an app gets the board's name, kind and size from `show_board` and nothing else changes; `look` still answers a picture and what
is wrong with the board, which is what to check a board with.

The page reads its values through `read_sources`, a tool offered to the page and not to the assistant. It asks the server to read, by the data source's id and
the binding's reference, exactly as the console does: the server's own rules for a data source apply (its address limits, its credential, what the API token may
read), and this process never fetches an address itself. A read that cannot be made is drawn as a disconnected part. `--app` is for a server — a board kept in
a file (`--board`) has no data sources to read through, and the two are refused together.

The page is one file of about 2 MB (the viewer with its chart and form parts inside it, as a host takes an app's page in one piece).

### A board in a file

`u-board-mcp --board board.json [--kind grid|canvas] [--data answers.json] [--locale en|ko] [--history]` works on one board kept in a file, with no server
(the file is made when it is not there). `look` draws the board in a browser on this computer. A board that reads values draws them
from `--data`, the answers of its sources: `{ "<source id>": { "<path>": <the body that source answered> } }`, the file `u-board-render --data`
takes. The assistant can then list and sample those sources, and is told of a name the board reads by that they do not have. Without it a part made per item of a list draws no item, and a value is drawn as not read. `--locale` is the language dates, numbers
and notices are drawn in. `--data` is for a file, not a server.

## In your own app

The tools are not tied to the MCP server. `@iyulab/u-board-mcp/tools` hands a host the same tools to give its own model — a chat
panel in an admin screen, say — with nothing that needs Node, and `DocumentBoardStore` keeps the board in your app instead of on a U-Board
server: it checks every change as a server would, answers with the new revision, and calls your `save` before it says "saved".

```ts
import { boardTools, DocumentBoardStore, functionTool } from '@iyulab/u-board-mcp/tools';

const store = new DocumentBoardStore(await loadBoardFromMyDatabase(), {
  name: 'Line 3',
  revision: row.revision,
  save: (document, revision) => saveBoardToMyDatabase(document, revision), // rejects → the change is undone and the model is told
  sources: [{ adapter: myAdapter, name: 'Plant', description: 'GET /pumps — one row per pump, by id', paths: ['/pumps'] }], // optional: the data it may read
  base: myAppBase, // optional: statuses, elements, data reads, a skin the same on all your boards
  revisions: await loadRevisionsFromMyDatabase(), // optional: what `save` was handed before, so an undo reaches past this conversation
});
const tools = boardTools(store, { history: true }); // get_board, patch_board, edit_text, validate, describe …
const forYourModel = tools.map(functionTool); // chat-completions `tools`; call `tool.run(args)` for each call the model makes
```

The store holds the last 50 revisions. `save` is handed each one — its number, when, the `reason` the model gave (the words of whoever asked) and the
board — and `revisions` takes back what your app kept of them. With `history: true` the model answers «what did you change?» with `board_history` and
«undo that» with `revert_board`: one step back over every change since a revision, saved as a new one, so an undo can be undone.

`base` is what your app decides for all its boards — what a state means and looks like, its own drawings, the reads of its data, the skin
(`{ statuses, symbols, elements, presets, data, board, open }`). It is laid over the board as the store opens it, so a change to it reaches boards made before; the
model is told those names, uses them, and is refused a change to them — but at the places in `open` (`['/data/view/path']`). The document `save` gets
holds a copy. Give the viewer the same: `<BoardView board={board} base={myAppBase} … />`.

A person who asks «what needs a look?» wants the answer shown, not the board changed. Give `boardTools` an `onPoint` and the model has `point_at`:
it names parts of the board and a short label for each, and you hand that to the viewer until the next words come.

```tsx
const [pointAt, setPointAt] = useState<BoardPointing | null>(null);
const tools = useMemo(() => boardTools(store, { onPoint: setPointAt }), [store]);
// when the person writes again: setPointAt(null)
<BoardView board={board} adapters={adapters} pointAt={pointAt} />
```

`sources` are the adapters you give the viewer, each with what to call it; a data read's `from` is the adapter's `id`. The model lists them with
`list_sources` and sees what a path answers with `sample_source` (your adapter is asked for `{ path }` alone and answers the whole response), and
the picture has its items. A name the board reads by that the data does not have — a source, a path, a list, a field, a column, an item — comes back as
advice at the place it is written; the change is kept, since an item may come later. A source that cannot be reached is not advised of.

A store that holds one board is offered the tools about that board; a store that is a whole workspace on a U-Board server
(`UBoardClient`) is offered the ones about lists of boards and making data sources too. Draw the saved board with `@iyulab/u-board/viewer` for the people who
only read it, and write the board's data side — what each `of` reads — as an adapter of your own.

### A board as a picture

A report, a record or a share wants the board as a file: what it looks like now, as the people who read it see it. `renderBoard` from
`@iyulab/u-board-mcp/render` draws a board the way `BoardView` does, in a browser on this computer, and answers a PNG.

```ts
import { renderBoard } from '@iyulab/u-board-mcp/render';

const { png, report } = await renderBoard({
  board, // the board, as `BoardView` takes it
  adapters: [myAdapter], // read here, in your process — the browser asks them one reference at a time
  width: 1280,
  height: 720,
  appearance: 'dark', // optional: the other paper
});
await writeFile('line-3.png', png);
console.log(report.problems); // parts that did not draw as written, as `look` says them
```

It needs Chrome or Edge on the computer (or `browser`, or `UBOARD_BROWSER`, the path of a Chromium-based browser). There is no server
and no network of its own: the page it draws in ships with this package and is served from it, and a blinking state is drawn on, still. A
binding no adapter answers for, or an adapter that throws, is drawn as disconnected and counted in `report.quality`; so is a part made per item of a list (`each`) that gave no answer, which has no item to draw. An adapter that answers `stale` or `disconnected` is drawn so too, and the report's `problems` name it: one line for each adapter and way of answering, with the reason it gave, the references that were read and what it said (`adapter "farm" answered stale (transport) on 3 reads of /farm/now: "…"`). A source with no adapter is named the same way (`"no adapter has this id"`). In a browser app
there is nothing to run: the viewer is already on the page, and printing it (or saving it as PDF) gives the same colours.

From a program that is not JavaScript, run `u-board-render` (installed with this package) as a process: the board comes from a file or the standard input, the
answers of its sources from a file, and it writes the PNG and a JSON report.

```sh
u-board-render line-3.board.json --width 1280 --height 720 --out line-3.png --data line-3.answers.json   # the report is on the standard output
```

`--data` is `{ "<adapter id>": { "<path>": <the body that source answered> } }` — what each source of the board answered for a path, read as of
`--now` (the moment of the call when left out); a source or a path it holds nothing for is drawn as disconnected. `--appearance`, `--variables`,
`--locale` and `--browser` are as for `renderBoard`; `--report <file>` writes the report to a file, and `--out -` writes the picture to the standard
output (the report then goes to the standard error). A board with problems is not drawn: they are listed by where they are, and the exit status is 2
(1: it could not run; 0: drawn).

## License

MIT. The page behind `show_board` carries the MCP Apps library (`@modelcontextprotocol/ext-apps`), which is licensed MIT and Apache-2.0; its licence text
is shipped with the page as `dist/app/ext-apps.LICENSE`.
