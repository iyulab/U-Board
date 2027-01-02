// The development demo's boards: a floor plan of pumps (canvas), the same parts as a grid, a grid with the floor plan in
// a cell, and elements the board defines itself — read from the fixture adapter.

import type { Board } from '../board/types.js';

export const demoBoard: Board = {
  "data": {
    "state": {
      "from": "fixture",
      "ref": "pump-a.state",
      "fields": {
        "value": {
          "at": "",
          "label": "Pump A"
        }
      }
    },
    "load": {
      "from": "fixture",
      "ref": "pump-a.load",
      "fields": {
        "value": {
          "at": "",
          "label": "Load %"
        }
      }
    },
    "state-2": {
      "from": "fixture",
      "ref": "pump-b.state",
      "fields": {
        "value": {
          "at": "",
          "label": "Pump B"
        }
      }
    },
    "state-3": {
      "from": "fixture",
      "ref": "pump-c.state",
      "fields": {
        "value": {
          "at": "",
          "label": "Pump C"
        }
      }
    },
    "trend": {
      "from": "fixture",
      "path": "/pump-a/load",
      "list": "/value",
      "fields": {
        "load": {
          "label": "Load %",
          "unit": "%"
        }
      }
    }
  },
  "parts": {
    "pump-a": {
      "as": "stat-list",
      "of": "state",
      "show": [
        "value"
      ]
    },
    "pump-a-load": {
      "as": "gauge",
      "of": "load",
      "show": "value",
      "title": "Load %",
      "max": 100
    },
    "pump-b": {
      "as": "stat-list",
      "of": "state-2",
      "show": [
        "value"
      ]
    },
    "pump-c": {
      "as": "stat-list",
      "of": "state-3",
      "show": [
        "value"
      ]
    },
    "pump-a-load-trend": {
      "as": "chart.line",
      "of": "trend",
      "title": "Pump A load",
      "x": "t",
      "y": [
        "load"
      ]
    },
    "small-gauge": {
      "as": "gauge",
      "of": "load",
      "show": "value"
    },
    "small-chart": {
      "as": "chart.line",
      "of": "trend",
      "x": "t",
      "y": [
        "load"
      ]
    }
  },
  "layout": {
    "kind": "canvas",
    "size": [
      900,
      560
    ],
    "background": "data:image/svg+xml,%0A%20%20%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22900%22%20height%3D%22560%22%3E%0A%20%20%20%20%3Crect%20width%3D%22900%22%20height%3D%22560%22%20fill%3D%22%23f1f5f9%22%2F%3E%0A%20%20%20%20%3Crect%20x%3D%2220%22%20y%3D%2220%22%20width%3D%22860%22%20height%3D%22520%22%20fill%3D%22none%22%20stroke%3D%22%2394a3b8%22%20stroke-width%3D%222%22%2F%3E%0A%20%20%20%20%3Ctext%20x%3D%22450%22%20y%3D%22290%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20fill%3D%22%2394a3b8%22%0A%20%20%20%20%20%20%20%20%20%20text-anchor%3D%22middle%22%3Efloor%20plan%20(placeholder)%3C%2Ftext%3E%0A%20%20%3C%2Fsvg%3E%0A",
    "place": {
      "pump-a": [
        120,
        120,
        180,
        90
      ],
      "pump-a-load": [
        340,
        120,
        160,
        130
      ],
      "pump-b": [
        120,
        300,
        180,
        90
      ],
      "pump-c": [
        340,
        300,
        180,
        90
      ],
      "pump-a-load-trend": [
        540,
        120,
        320,
        260
      ],
      "small-gauge": [
        540,
        400,
        160,
        140
      ],
      "small-chart": [
        720,
        400,
        160,
        140
      ]
    },
    "links": {
      "a-to-b": {
        "from": "pump-a",
        "to": "pump-b"
      }
    }
  },
  "triggers": [
    {
      "on": {
        "event": "click",
        "part": "pump-a"
      },
      "do": [
        {
          "action": "emit",
          "name": "pump-a-details"
        }
      ]
    }
  ]
};

export const demoGrid: Board = {
  "data": {
    "state": {
      "from": "fixture",
      "ref": "pump-a.state",
      "fields": {
        "value": {
          "at": "",
          "label": "Pump A"
        }
      }
    },
    "load": {
      "from": "fixture",
      "ref": "pump-a.load",
      "fields": {
        "value": {
          "at": "",
          "label": "Load %"
        }
      }
    },
    "state-2": {
      "from": "fixture",
      "ref": "pump-b.state",
      "fields": {
        "value": {
          "at": "",
          "label": "Pump B"
        }
      }
    },
    "state-3": {
      "from": "fixture",
      "ref": "pump-c.state",
      "fields": {
        "value": {
          "at": "",
          "label": "Pump C"
        }
      }
    },
    "trend": {
      "from": "fixture",
      "path": "/pump-a/load",
      "list": "/value",
      "fields": {
        "load": {
          "label": "Load %",
          "unit": "%"
        }
      }
    }
  },
  "parts": {
    "pump-a": {
      "as": "stat-list",
      "of": "state",
      "show": [
        "value"
      ]
    },
    "pump-a-load": {
      "as": "gauge",
      "of": "load",
      "show": "value",
      "title": "Load %",
      "max": 100
    },
    "pump-b": {
      "as": "stat-list",
      "of": "state-2",
      "show": [
        "value"
      ]
    },
    "pump-c": {
      "as": "stat-list",
      "of": "state-3",
      "show": [
        "value"
      ]
    },
    "pump-a-load-trend": {
      "as": "chart.line",
      "of": "trend",
      "title": "Pump A load",
      "x": "t",
      "y": [
        "load"
      ]
    },
    "small-gauge": {
      "as": "gauge",
      "of": "load",
      "show": "value"
    },
    "small-chart": {
      "as": "chart.line",
      "of": "trend",
      "x": "t",
      "y": [
        "load"
      ]
    }
  },
  "layout": {
    "kind": "grid",
    "items": [
      [
        "pump-a",
        6
      ],
      [
        "pump-a-load",
        6
      ],
      [
        "pump-b",
        4
      ],
      [
        "pump-c",
        4
      ],
      [
        "pump-a-load-trend",
        4
      ],
      [
        "small-gauge",
        4
      ],
      [
        "small-chart",
        4
      ]
    ]
  }
};

export const demoMixed: Board = {
  "data": {
    "state": {
      "from": "fixture",
      "ref": "pump-a.state",
      "fields": {
        "value": {
          "at": "",
          "label": "Pump A"
        }
      }
    },
    "load": {
      "from": "fixture",
      "ref": "pump-a.load",
      "fields": {
        "value": {
          "at": "",
          "label": "Load %"
        }
      }
    },
    "state-2": {
      "from": "fixture",
      "ref": "pump-b.state",
      "fields": {
        "value": {
          "at": "",
          "label": "Pump B"
        }
      }
    },
    "state-3": {
      "from": "fixture",
      "ref": "pump-c.state",
      "fields": {
        "value": {
          "at": "",
          "label": "Pump C"
        }
      }
    },
    "trend": {
      "from": "fixture",
      "path": "/pump-a/load",
      "list": "/value",
      "fields": {
        "load": {
          "label": "Load %",
          "unit": "%"
        }
      }
    }
  },
  "parts": {
    "pump-a": {
      "as": "stat-list",
      "of": "state",
      "show": [
        "value"
      ]
    },
    "pump-a-load": {
      "as": "gauge",
      "of": "load",
      "show": "value",
      "title": "Load %",
      "max": 100
    },
    "pump-b": {
      "as": "stat-list",
      "of": "state-2",
      "show": [
        "value"
      ]
    },
    "pump-c": {
      "as": "stat-list",
      "of": "state-3",
      "show": [
        "value"
      ]
    },
    "pump-a-load-trend": {
      "as": "chart.line",
      "of": "trend",
      "title": "Pump A load",
      "x": "t",
      "y": [
        "load"
      ]
    }
  },
  "layout": {
    "kind": "grid",
    "items": [
      {
        "canvas": {
          "size": [
            900,
            560
          ],
          "background": "data:image/svg+xml,%0A%20%20%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22900%22%20height%3D%22560%22%3E%0A%20%20%20%20%3Crect%20width%3D%22900%22%20height%3D%22560%22%20fill%3D%22%23f1f5f9%22%2F%3E%0A%20%20%20%20%3Crect%20x%3D%2220%22%20y%3D%2220%22%20width%3D%22860%22%20height%3D%22520%22%20fill%3D%22none%22%20stroke%3D%22%2394a3b8%22%20stroke-width%3D%222%22%2F%3E%0A%20%20%20%20%3Ctext%20x%3D%22450%22%20y%3D%22290%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20fill%3D%22%2394a3b8%22%0A%20%20%20%20%20%20%20%20%20%20text-anchor%3D%22middle%22%3Efloor%20plan%20(placeholder)%3C%2Ftext%3E%0A%20%20%3C%2Fsvg%3E%0A",
          "place": {
            "pump-a": [
              120,
              120,
              180,
              90
            ],
            "pump-a-load": [
              340,
              120,
              160,
              130
            ],
            "pump-b": [
              120,
              300,
              180,
              90
            ],
            "pump-c": [
              340,
              300,
              180,
              90
            ],
            "pump-a-load-trend": [
              540,
              120,
              320,
              260
            ]
          },
          "links": {
            "a-to-b": {
              "from": "pump-a",
              "to": "pump-b"
            }
          }
        },
        "span": 8
      }
    ]
  },
  "triggers": [
    {
      "on": {
        "event": "click",
        "part": "pump-a"
      },
      "do": [
        {
          "action": "emit",
          "name": "pump-a-details"
        }
      ]
    }
  ]
};

export const elementsDemo: Board = {
  "elements": {
    "pump": {
      "template": "<figure class=\"pump {{state}}\">\n  <svg viewBox=\"0 0 64 64\" role=\"img\" aria-label=\"{{name}}: {{state}}\">\n    <circle class=\"casing\" cx=\"32\" cy=\"32\" r=\"26\"/>\n    <g class=\"impeller\"><path d=\"M32 32 L32 12 A20 20 0 0 1 49 42 Z\"/><path d=\"M32 32 L15 42 A20 20 0 0 1 32 12 Z\" opacity=\".6\"/></g>\n    <circle cx=\"32\" cy=\"32\" r=\"4\" class=\"hub\"/>\n  </svg>\n  <figcaption>{{name}}{{#rpm}} · {{rpm}} rpm{{/rpm}}</figcaption>\n</figure>",
      "style": ".pump{margin:0;height:100%;display:grid;grid-template-rows:1fr auto;place-items:center;gap:4px}\nsvg{height:100%;max-height:120px}\n.casing{fill:var(--u-widget-surface);stroke:var(--state);stroke-width:4}\n.impeller path,.hub{fill:var(--state)}\n.run{--state:var(--u-widget-positive)} .stop{--state:var(--u-widget-text-secondary)} .fault{--state:var(--u-widget-negative)}\n.run .impeller{transform-origin:32px 32px;animation:spin 1.2s linear infinite}\n@keyframes spin{to{transform:rotate(360deg)}}\nfigcaption{font-size:13px;color:var(--u-widget-text-secondary)}",
      "props": {
        "name": "string",
        "state": "string",
        "rpm": "number"
      }
    },
    "ring": {
      "template": "<div class=\"ring\" style=\"--v: {{value}}\"><b>{{value}}%</b></div><p>{{label}}</p>",
      "style": ":host{display:grid;grid-template-rows:1fr auto;place-items:center;gap:4px}\n.ring{height:100%;aspect-ratio:1;max-height:120px;border-radius:50%;display:grid;place-items:center;\n  background:radial-gradient(closest-side,var(--u-widget-bg) 76%,transparent 77%),conic-gradient(var(--u-widget-primary) calc(var(--v) * 1%),var(--u-widget-surface) 0)}\nb{font:600 18px var(--u-widget-font-family)}\np{margin:0;font-size:13px;color:var(--u-widget-text-secondary)}",
      "props": {
        "label": "string",
        "value": "number"
      }
    },
    "tank": {
      "template": "<div class=\"tank\" style=\"--level: {{level}}\">\n  <div class=\"fill\"></div><span class=\"value\">{{level}}%</span>\n</div><p>{{name}}</p>",
      "style": ":host{display:grid;grid-template-rows:1fr auto;gap:4px}\n.tank{position:relative;border:2px solid var(--u-widget-border);border-radius:8px;overflow:hidden;background:var(--u-widget-surface)}\n.fill{position:absolute;inset:auto 0 0 0;height:calc(var(--level) * 1%);background:var(--u-widget-primary);opacity:.75}\n.value{position:absolute;inset:0;display:grid;place-items:center;font:600 20px var(--u-widget-font-family)}\np{margin:0;text-align:center;font-size:13px;color:var(--u-widget-text-secondary)}",
      "props": {
        "name": "string",
        "level": "number"
      }
    }
  },
  "parts": {
    "p-101": {
      "as": "element",
      "element": "pump",
      "props": {
        "name": "P-101",
        "state": "run",
        "rpm": 1450
      }
    },
    "p-102": {
      "as": "element",
      "element": "pump",
      "props": {
        "name": "P-102",
        "state": "stop"
      }
    },
    "p-103": {
      "as": "element",
      "element": "pump",
      "props": {
        "name": "P-103",
        "state": "fault",
        "rpm": 0
      }
    },
    "oee": {
      "as": "element",
      "element": "ring",
      "props": {
        "label": "OEE",
        "value": 72
      }
    },
    "t-1": {
      "as": "element",
      "element": "tank",
      "props": {
        "name": "Raw water",
        "level": 64
      }
    },
    "t-2": {
      "as": "element",
      "element": "tank",
      "props": {
        "name": "Clear well",
        "level": 18
      }
    },
    "avail": {
      "as": "element",
      "element": "ring",
      "props": {
        "label": "Availability",
        "value": 91
      }
    }
  },
  "layout": {
    "kind": "grid",
    "items": [
      { "id": "p-101", "span": 3, "height": 160 },
      { "id": "p-102", "span": 3, "height": 160 },
      { "id": "p-103", "span": 3, "height": 160 },
      { "id": "oee", "span": 3, "height": 160 },
      { "id": "t-1", "span": 4, "height": 160 },
      { "id": "t-2", "span": 4, "height": 160 },
      { "id": "avail", "span": 4, "height": 160 }
    ]
  },
  "triggers": [{ "on": { "event": "click", "part": "p-102" }, "do": [{ "action": "emit", "name": "pump" }] }]
};

/** Eight hundred events placed by their own fields on the world — more parts than one view holds, so the viewer leaves
 *  out those beyond the view once it is zoomed in. */
export const demoCrowd: Board = {
  board: { title: 'Crowd' },
  statuses: { big: { tone: 'alarm', label: 'Strong' }, mid: { tone: 'warn', label: 'Moderate' }, small: { tone: 'info', label: 'Light' } },
  data: {
    crowd: {
      from: 'fixture', path: '/crowd', list: '/features', key: 'id',
      fields: {
        lon: { at: '/geometry/coordinates/0' },
        lat: { at: '/geometry/coordinates/1' },
        mag: { at: '/properties/mag', state: ['small', 4, 'mid', 6, 'big'] },
      },
    },
  },
  parts: { crowd: { as: 'marker', each: 'crowd', show: 'mag' } },
  layout: { kind: 'canvas', size: [720, 360], place: { crowd: { at: ['lon', 'lat'], frame: [-180, 90, 180, -90], size: [16, 16] } } },
};

/** A plan crowded with assets, each named where there is room (`labelAt: "auto"`): two in a state that asks for attention, and a click on one. */
export const demoPlan: Board = {
  board: { title: 'Plan' },
  statuses: { trip: { tone: 'alarm', label: 'Tripped' }, high: { tone: 'warn', label: 'High' }, run: { tone: 'ok', label: 'Running' } },
  data: {
    assets: {
      from: 'fixture', path: '/assets', list: '/assets', key: 'id',
      fields: { x: { at: '/x' }, y: { at: '/y' }, load: { at: '/load' }, status: { at: '/status', state: { trip: 'trip', high: 'high', run: 'run' } } },
    },
  },
  parts: { asset: { as: 'marker', each: 'assets', title: '{{key}}', show: 'status', note: '{{load}} bar', labelAt: 'auto' } },
  layout: { kind: 'canvas', size: [1000, 480], place: { asset: { at: ['x', 'y'], frame: [0, 0, 1000, 480], size: [20, 20] } } },
  triggers: [{ on: { event: 'click', part: 'asset' }, do: [{ action: 'emit', name: 'asset' }] }],
};

/** Events placed by their own fields on an equirectangular world — each opens its own page when clicked. */
export const demoQuakes: Board = {
  board: { title: 'Earthquakes' },
  statuses: { big: { tone: 'alarm', label: 'Strong' }, mid: { tone: 'warn', label: 'Moderate' }, small: { tone: 'info', label: 'Light' } },
  data: {
    quakes: {
      from: 'fixture', path: '/quakes', list: '/features', key: 'id',
      fields: {
        lon: { at: '/geometry/coordinates/0' },
        lat: { at: '/geometry/coordinates/1' },
        mag: { at: '/properties/mag', state: ['small', 4, 'mid', 6, 'big'] },
      },
    },
  },
  parts: { quake: { as: 'marker', each: 'quakes', show: 'mag' } },
  layout: { kind: 'canvas', size: [720, 360], place: { quake: { at: ['lon', 'lat'], frame: [-180, 90, 180, -90], size: [16, 16] } } },
  triggers: [{ on: { event: 'click', part: 'quake' }, do: [{ action: 'open-link', url: '/events/{{key}}?mag={{mag}}' }] }],
};

/** Documents that each hold the address of their own page: a click on a row, or on a card made per document, opens it — where the page the
 *  board is on allows that site. */
export const demoSources: Board = {
  board: { title: 'Sources' },
  data: { docs: { from: 'fixture', path: '/docs', list: '/value', key: 'id', fields: { name: { label: 'Document' }, href: { at: '/source/href' } } } },
  parts: {
    docs: { as: 'table', of: 'docs', title: 'Documents', show: ['name'] },
    card: { as: 'stat', each: 'docs', show: 'name', title: '{{key}}' },
  },
  layout: { kind: 'grid', items: [['docs', 12], ['card', 3]] },
  triggers: [
    { on: { event: 'click', part: 'docs' }, do: [{ action: 'open-link', url: '{{href}}' }] },
    { on: { event: 'click', part: 'card' }, do: [{ action: 'open-link', url: '{{href}}' }] },
  ],
};

/** A list longer than its cell: its rows are drawn on a canvas that is scrolled, under a heading that stays, and beside it an element draws
 *  the same rows itself. A press on a row of either chooses the job. */
export const demoLong: Board = {
  board: { title: 'Jobs' },
  variables: { job: { options: { from: 'jobs', key: 'id' }, default: 'first' } },
  data: {
    jobs: { from: 'fixture', path: '/jobs', list: '/value', key: 'id', fields: { name: { label: 'Job' }, done: { label: 'Done', unit: '%' } } },
    all: { from: 'fixture', path: '/jobs', fields: { value: {} } },
  },
  elements: {
    'job-row': { template: '<div class="r"><b>{{name}}</b><i style="width:calc(1% * {{done}})"></i></div>', style: '.r{height:100%;display:grid;grid-template-columns:90px 1fr;align-items:center;font-size:15px}i{height:10px;background:var(--u-widget-primary)}', props: { name: 'string', done: 'number' } },
    'job-card': { template: '<section><h3>Jobs</h3><ul>{{#rows}}<li data-ub-event="pick" data-ub-value="{{id}}">{{name}}</li>{{/rows}}</ul><p>Pick one</p></section>', style: 'section{height:100%;display:grid;grid-template-rows:auto 1fr auto;font-size:14px}h3,p{margin:4px 8px}ul{margin:0;padding:0;list-style:none;overflow:auto;min-height:0}li{padding:4px 8px;cursor:pointer}', props: { rows: 'list' } },
  },
  parts: {
    head: { as: 'label', title: 'Job and how far it is' },
    rows: { as: 'element', element: 'job-row', each: 'jobs', bind: { name: 'name', done: 'done' } },
    card: { as: 'element', element: 'job-card', of: 'all', bind: { rows: 'value' } },
    chosen: { as: 'stat', of: 'jobs[$job]', show: 'done', title: '{{name}}' },
  },
  layout: {
    kind: 'grid',
    items: [
      { canvas: { size: [600, 300], place: { head: [12, 6, 400, 28], rows: { flow: { cell: [576, 36], columns: 1, gap: [0, 4], at: [12, 44] } } } }, span: 8, height: 360, scroll: 'y', fixed: 40 },
      { id: 'card', span: 4, height: 360 },
      ['chosen', 12],
    ],
  },
  triggers: [
    { on: { event: 'click', part: 'rows' }, do: [{ action: 'set-variable', variable: 'job', value: '{{key}}' }] },
    { on: { event: 'element', part: 'card', name: 'pick' }, do: [{ action: 'set-variable', variable: 'job', value: '{{event.value}}' }] },
  ],
};

/** A list and the detail of the row chosen in it: a click on a row of the table or of the list, or on a bar, chooses the well, and the parts beside them
 *  read that well's own log — a list inside the item. */
/** Rows that grow: the charts and the table share the height the view leaves free; the figures and the names keep their own. */
export const demoFill: Board = {
  board: { title: 'Wells' },
  data: {
    wells: {
      from: 'fixture', path: '/wells', list: '/value', key: 'id',
      fields: { name: { label: 'Well' }, depth: { at: '/drill/depth', label: 'Depth', unit: 'm' }, deepest: { label: 'Deepest', unit: 'm', derive: { op: 'max', field: 'depth' } }, count: { label: 'Wells', derive: { op: 'count' } } },
    },
  },
  parts: {
    count: { as: 'stat', of: 'wells', show: 'count', subtitle: 'In the field today' },
    deepest: { as: 'stat', of: 'wells', show: 'deepest', subtitle: 'Of every well' },
    dial: { as: 'gauge', of: 'wells', show: 'deepest', max: 200, title: 'Deepest', subtitle: 'Against the 200 m the rig reaches' },
    depths: { as: 'chart.bar', of: 'wells', title: 'Depth', subtitle: 'Metres below ground, by well', x: 'name', y: 'depth' },
    table: { as: 'table', of: 'wells', title: 'Wells', subtitle: 'As drilled', show: ['name', 'depth'] },
    names: { as: 'list', of: 'wells', title: 'By name', primary: 'name' },
    bars: { as: 'bar-list', of: 'wells', title: 'Side by side', subtitle: 'The same depths as bars', show: 'depth', label: 'name', layout: 'inline' },
  },
  layout: {
    kind: 'grid',
    items: [['count', 4], ['deepest', 4], ['dial', 4], { id: 'depths', span: 8, grow: true }, ['table', 4], { id: 'bars', span: 12, grow: true }, ['names', 12]],
  },
};

export const demoRows: Board = {
  board: { title: 'Wells' },
  variables: { well: { options: { from: 'wells', key: 'id' }, default: 'first' } },
  data: {
    wells: {
      from: 'fixture', path: '/wells', list: '/value', key: 'id',
      fields: {
        name: { label: 'Well' },
        depth: { at: '/drill/depth', label: 'Depth', unit: 'm' },
        alarm: {},
        log: { items: { at: { label: 'Time' }, level: { label: 'Level', unit: 'm' } } },
      },
    },
  },
  parts: {
    wells: { as: 'table', of: 'wells', title: 'Wells', show: ['name', 'depth'] },
    names: { as: 'list', of: 'wells', title: 'By name', primary: 'name' },
    chosen: { as: 'stat', of: 'wells[$well]', show: 'depth', title: '{{name}}' },
    log: { as: 'table', of: 'wells[$well].log', title: 'Log' },
    levels: { as: 'chart.line', of: 'wells[$well].log', title: 'Level', x: 'at', y: 'level', empty: false, referenceLines: [{ of: 'wells[$well]', value: { field: 'alarm' }, label: 'Alarm {{alarm}}', style: 'dashed' }] },
    depths: { as: 'chart.bar', of: 'wells', title: 'Depth', x: 'name', y: 'depth' },
  },
  layout: { kind: 'canvas', size: [900, 660], place: { depths: [20, 480, 860, 160], wells: [20, 20, 420, 200], names: [20, 240, 420, 220], chosen: [460, 20, 420, 100], log: [460, 140, 420, 150], levels: [460, 310, 420, 150] } },
  triggers: [
    { on: { event: 'click', part: 'wells' }, do: [{ action: 'set-variable', variable: 'well', value: '{{key}}' }] },
    { on: { event: 'click', part: 'depths' }, do: [{ action: 'set-variable', variable: 'well', value: '{{key}}' }] },
    { on: { event: 'click', part: 'names' }, do: [{ action: 'set-variable', variable: 'well', value: '{{key}}' }, { action: 'emit', name: 'well' }] },
  ],
};

/** Elements styled by class words, each drawn by the status it is in — a well's by its own, a list's rows by theirs. */
export const demoStyled: Board = {
  board: {
    title: 'Wells, in class words',
    skin: { palette: { paper: '#fffdf7', ink: '#1d2b36', muted: '#66757f', rule: '#d8d2c2' }, radius: 10, looks: { label: 'font-mono text-xs text-muted', figure: 'font-mono text-4xl font-bold text-tone' } },
  },
  statuses: { good: { tone: 'ok' }, low: { tone: 'warn', emphasis: 'hatch' }, dry: { tone: 'alarm', emphasis: 'strike' } },
  elements: {
    well: {
      template: '<section class="h-full p-4 rounded border border-tone bg-tone/10 flex flex-col justify-between dry:border-4"><span class="label">{{name}}</span><b class="figure">{{depth}}</b></section>',
      props: { name: 'string', depth: 'number' },
    },
    log: {
      template: '<ul class="h-full p-4 rounded bg-paper text-tone">{{#rows}}<li class="flex justify-between py-1"><span class="label">{{at}}</span><b class="text-tone">{{level}}</b></li>{{/rows}}</ul>',
      props: { rows: 'list' },
    },
  },
  data: {
    wells: {
      from: 'fixture', path: '/wells', list: '/value', key: 'id',
      fields: {
        name: {}, depth: { at: '/drill/depth', state: ['dry', 100, 'low', 200, 'good'] },
        log: { items: { at: {}, level: { state: ['good', 7, 'low', 7.2, 'dry'] } } },
      },
    },
  },
  parts: {
    wells: { as: 'element', element: 'well', each: 'wells', bind: { name: 'name', depth: 'depth' } },
    log: { as: 'element', element: 'log', of: 'wells[s]', bind: { rows: 'log' } },
  },
  layout: { kind: 'canvas', size: [900, 400], place: { wells: { n: [20, 20, 200, 160], s: [240, 20, 200, 160], e: [460, 20, 200, 160] }, log: [680, 20, 200, 160] } },
};
