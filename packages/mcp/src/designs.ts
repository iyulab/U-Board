/** A finished look to work from: when it suits, what makes it work, and a whole small board drawn in it. */
export interface Design {
  suits: string;
  moves: string;
  /** A board that passes the check — on a subject of its own, reading a source "s". */
  board: Record<string, unknown>;
}

/** The looks `describe({ topic: "design:<name>" })` answers. Each board is complete, so a writer sees the palette, the typefaces, the
 *  sizes and the drawn parts at work together; the data and the arrangement are its own subject's. */
export const DESIGNS: Record<string, Design> = {
  ink: {
    suits: "a printed sheet: white, black and one colour, no boxes — for places, seats, beds, counts",
    moves: "Solid black tiles are the picture; the one colour marks only what matters now. A figure 300 px and more against rules 2–6 px. No rounded corner, no shadow, no grey card.",
    board: {
      board: {
        accent: "#d8232a",
        theme: "light",
        fonts: [{"family":"Barlow Condensed","src":"https://cdn.jsdelivr.net/npm/@fontsource/barlow-condensed/files/barlow-condensed-latin-500-normal.woff2","weight":500},{"family":"Barlow Condensed","src":"https://cdn.jsdelivr.net/npm/@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2","weight":700}],
        skin: {"palette":{"paper":"#ffffff","ink":"#0a0a0a","muted":"#6d6d6d","rule":"#0a0a0a","backdrop":"#ffffff"},"frame":"flat","titles":"plain"},
      },
      statuses: {
        used: {"tone":"idle","label":"이용 중"},
        soon: {"tone":"alarm","label":"곧 반납"},
        held: {"tone":"watch","label":"예약"},
        free: {"tone":"off","label":"빈자리"},
      },
      elements: {
        masthead: {"template":"<header><i></i><h1>{{name}}</h1><p>{{sub}}</p><time>{{time}}</time></header>","style":"header{height:100%;box-sizing:border-box;display:flex;align-items:center;gap:20px;border-bottom:6px solid #0a0a0a;color:#0a0a0a}i{width:44px;height:44px;background:#d8232a}h1{margin:0;font-size:44px;font-weight:800;letter-spacing:-.03em}p{margin:0;font-size:22px;color:#6d6d6d;flex:1}time{font:700 72px/1 \"Barlow Condensed\",sans-serif;letter-spacing:-.01em}","props":{"name":"string","sub":"string","time":"string"}},
        hero: {"template":"<div class=\"h\"><b>{{n}}</b><p>전체 {{all}}석 가운데 지금 비어 있는 자리</p></div>","style":".h{height:100%;display:flex;flex-direction:column;justify-content:flex-start}b{font:700 380px/.78 \"Barlow Condensed\",sans-serif;letter-spacing:-.04em;color:#d8232a}p{margin:28px 0 0;font-size:24px;font-weight:700;color:#0a0a0a}","props":{"n":"number","all":"number"}},
        seat: {"template":"<div class=\"s {{st}}\"><b>{{n}}</b><span>{{who}}</span></div>","style":".s{height:100%;box-sizing:border-box;padding:10px 12px;display:flex;flex-direction:column;justify-content:space-between;color:#0a0a0a}b{font:700 40px/1 \"Barlow Condensed\",sans-serif}span{font:700 22px/1 \"Barlow Condensed\",sans-serif}.s.used{background:#0a0a0a;color:#fff}.s.soon{background:#d8232a;color:#fff}.s.held{background:repeating-linear-gradient(135deg,#0a0a0a 0 2px,#fff 2px 9px)}.s.held b{background:#fff;align-self:flex-start;padding:0 6px}.s.free{border:3px solid #0a0a0a}","props":{"n":"string","st":"string","who":"string"}},
        figures: {"template":"<dl>{{#rows}}<div><dt>{{label}}</dt><dd>{{value}}</dd></div>{{/rows}}</dl>","style":"dl{height:100%;margin:0;display:grid;grid-auto-rows:1fr;color:#0a0a0a}div{display:flex;align-items:center;justify-content:space-between;border-top:2px solid #0a0a0a}dt{font-size:22px}dd{margin:0;font:700 64px/1 \"Barlow Condensed\",sans-serif}","props":{"rows":"list"}},
        key: {"template":"<ul><li class=\"u\">이용 중</li><li class=\"r\">곧 반납</li><li class=\"h\">예약</li><li class=\"f\">빈자리</li></ul>","style":"ul{height:100%;margin:0;padding:0;display:flex;gap:36px;align-items:center;list-style:none;font-size:20px;font-weight:700;color:#0a0a0a}li{display:flex;align-items:center;gap:12px}li:before{content:\"\";width:28px;height:28px;box-sizing:border-box}.u:before{background:#0a0a0a}.r:before{background:#d8232a}.h:before{background:repeating-linear-gradient(135deg,#0a0a0a 0 2px,#fff 2px 7px)}.f:before{border:3px solid #0a0a0a}","props":{}},
      },
      data: {
        now: {"from":"s","path":"/now","fields":{"name":{},"sub":{},"time":{},"free":{},"all":{}}},
        seats: {"from":"s","path":"/seats","list":"/value","key":"id","fields":{"n":{},"who":{},"st":{"state":{"used":"used","soon":"soon","held":"held","free":"free"}}}},
        figs: {"from":"s","path":"/figs","fields":{"value":{}}},
      },
      parts: {
        mast: {"as":"element","element":"masthead","of":"now","bind":{"name":"name","sub":"sub","time":"time"}},
        hero: {"as":"element","element":"hero","of":"now","bind":{"n":"free","all":"all"}},
        seats: {"as":"element","element":"seat","each":"seats","bind":{"n":"n","st":"st.status","who":"who"}},
        figs: {"as":"element","element":"figures","of":"figs","bind":{"rows":"value"}},
        key: {"as":"element","element":"key"},
      },
      layout: {
        kind: "canvas",
        size: [1600,900],
        place: {"mast":[48,36,1504,96],"hero":[48,176,520,380],"figs":[48,600,520,252],"seats":{"flow":{"cell":[106,118],"columns":8,"gap":[8,8],"at":[640,176]}},"key":[640,812,912,40]},
      },
    },
  },
  night: {
    suits: "instruments in the dark: a control room, a wall that is watched — for machines, desks, lines",
    moves: "Depth without grey boxes: panels lit from above by a gradient and a 1 px inset highlight on a ground nearly black. One cool accent glows; a tile in trouble is filled, the rest carry a thin edge of their state.",
    board: {
      board: {
        accent: "#5cc8ff",
        theme: "dark",
        fonts: [{"family":"Barlow Condensed","src":"https://cdn.jsdelivr.net/npm/@fontsource/barlow-condensed/files/barlow-condensed-latin-500-normal.woff2","weight":500},{"family":"Barlow Condensed","src":"https://cdn.jsdelivr.net/npm/@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2","weight":700}],
        skin: {"palette":{"paper":"#0f1620","ink":"#eaf2fa","muted":"#8395a8","rule":"#223042","backdrop":"#070b11"},"frame":"flat","titles":"plain","radius":4},
      },
      statuses: {
        run: {"tone":"ok","label":"관측 중"},
        wait: {"tone":"idle","label":"준비"},
        bad: {"tone":"alarm","label":"정지"},
      },
      elements: {
        masthead: {"template":"<header><h1>{{name}}</h1><p>{{sub}}</p><time>{{time}}</time></header>","style":"header{height:100%;display:flex;align-items:baseline;gap:20px;color:#eaf2fa}h1{margin:0;font-size:34px;font-weight:700;letter-spacing:-.02em}p{margin:0;flex:1;font-size:20px;color:#8395a8}time{font:500 72px/1 \"Barlow Condensed\",sans-serif}","props":{"name":"string","sub":"string","time":"string"}},
        hero: {"template":"<section><p>시상</p><b>{{v | fixed:1}}<em>″</em></b><div class=\"bar\">{{#cells}}<i class=\"{{c}}\"></i>{{/cells}}</div><footer><span>나쁨 3.0</span><span>오늘 밤 가장 좋음</span><span>0.8</span></footer></section>","style":"section{height:100%;box-sizing:border-box;padding:32px 36px;display:flex;flex-direction:column;justify-content:space-between;background:radial-gradient(120% 140% at 0 0,#17354a 0,#0f1c29 48%,#0c131c 100%);box-shadow:inset 0 1px 0 #ffffff1f,inset 0 0 0 1px #ffffff0d;border-radius:4px;color:#eaf2fa}p{margin:0;font-size:24px;color:#a9c4d8}b{font:500 260px/.82 \"Barlow Condensed\",sans-serif;letter-spacing:-.03em;text-shadow:0 0 60px #5cc8ff66}em{font-style:normal;color:#5cc8ff}.bar{display:grid;grid-template-columns:repeat(30,1fr);gap:5px;height:30px}i{background:#ffffff14}i.on{background:#5cc8ff;box-shadow:0 0 14px #5cc8ff80}footer{display:flex;justify-content:space-between;font-size:18px;color:#8395a8}","props":{"v":"number","cells":"list"}},
        dome: {"template":"<article class=\"{{st}}\"><h2>{{name}}<em>{{w}}</em></h2><p>{{what}}</p><div><i style=\"width:calc(1% * {{p}})\"></i></div></article>","style":"article{--c:#4be3a0;height:100%;box-sizing:border-box;padding:22px 26px;display:flex;flex-direction:column;justify-content:space-between;border-radius:4px;background:linear-gradient(180deg,#151f2c,#0e151e);box-shadow:inset 0 1px 0 #ffffff17,inset 4px 0 0 var(--c);color:#eaf2fa}article.wait{--c:#5b6b7d}article.bad{--c:#ff5a4f;background:linear-gradient(180deg,#4a1a1c,#231014)}h2{margin:0;display:flex;justify-content:space-between;align-items:baseline;font-size:20px;font-weight:500;color:#a9b9c9}em{font-style:normal;font-size:18px;color:var(--c)}p{margin:0;font-size:28px;font-weight:700;letter-spacing:-.01em}div{height:4px;background:#ffffff14}i{display:block;height:100%;background:var(--c);box-shadow:0 0 12px var(--c)}","props":{"name":"string","w":"string","what":"string","st":"string","p":"number"}},
        strip: {"template":"<dl>{{#rows}}<div><dt>{{label}}</dt><dd>{{value}}<em>{{unit}}</em></dd></div>{{/rows}}</dl>","style":"dl{height:100%;margin:0;display:grid;grid-auto-flow:column;grid-auto-columns:1fr;grid-template-rows:100%;color:#eaf2fa}div{box-sizing:border-box;padding:0 24px;border-left:1px solid #2a3a4d;display:flex;flex-direction:column;justify-content:space-between}dt{font-size:19px;color:#8395a8}dd{margin:0;font:500 100px/.9 \"Barlow Condensed\",sans-serif;white-space:nowrap}em{font-style:normal;font-size:26px;color:#8395a8;margin-left:8px}","props":{"rows":"list"}},
      },
      data: {
        now: {"from":"s","path":"/now","fields":{"name":{},"sub":{},"time":{},"v":{},"cells":{}}},
        domes: {"from":"s","path":"/domes","list":"/value","key":"id","fields":{"name":{},"what":{},"p":{},"w":{},"st":{"state":{"run":"run","wait":"wait","bad":"bad"}}}},
        figs: {"from":"s","path":"/figs","fields":{"value":{}}},
        hours: {"from":"s","path":"/hours","list":"/value","fields":{"h":{},"v":{"digits":1,"unit":"″"}}},
      },
      parts: {
        mast: {"as":"element","element":"masthead","of":"now","bind":{"name":"name","sub":"sub","time":"time"}},
        hero: {"as":"element","element":"hero","of":"now","bind":{"v":"v","cells":"cells"}},
        domes: {"as":"element","element":"dome","each":"domes","bind":{"name":"name","w":"w","what":"what","st":"st.status","p":"p"}},
        figs: {"as":"element","element":"strip","of":"figs","bind":{"rows":"value"}},
        trend: {"as":"chart.area","frame":"none","of":"hours","x":"h","y":"v","colors":["#5cc8ff"],"smooth":true,"legend":false,"echarts":{"xAxis":{"axisLabel":{"fontSize":17}},"yAxis":{"axisLabel":{"fontSize":17},"splitNumber":3}}},
      },
      layout: {
        kind: "canvas",
        size: [1600,900],
        place: {"mast":[48,40,1504,76],"hero":[48,144,720,440],"domes":{"flow":{"cell":[368,136],"columns":2,"gap":[16,16],"at":[800,144]}},"figs":[48,652,720,200],"trend":[800,616,752,236]},
      },
    },
  },
  signal: {
    suits: "a sign in a hall: one strong ground and rows of very large letters — for departures, queues, calls",
    moves: "The ground is the colour, the rows are black flaps with a fold across the middle. The row that is called now turns white. A heavy display face; nothing under 26 px.",
    board: {
      board: {
        accent: "#ffc21a",
        theme: "dark",
        fonts: [{"family":"Barlow Condensed","src":"https://cdn.jsdelivr.net/npm/@fontsource/barlow-condensed/files/barlow-condensed-latin-500-normal.woff2","weight":500},{"family":"Barlow Condensed","src":"https://cdn.jsdelivr.net/npm/@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2","weight":700},{"family":"Black Han Sans","src":"https://cdn.jsdelivr.net/npm/@fontsource/black-han-sans/files/black-han-sans-korean-400-normal.woff2","weight":400}],
        skin: {"palette":{"paper":"#101114","ink":"#ffffff","muted":"#9a9ca3","rule":"#2c2e33","backdrop":"#ffc21a"}},
      },
      statuses: {
        board: {"tone":"now","label":"승선 중","emphasis":"blink"},
        ok: {"tone":"ok","label":"정시"},
        late: {"tone":"warn","label":"지연"},
        off: {"tone":"alarm","label":"결항"},
      },
      elements: {
        masthead: {"template":"<header><svg viewBox=\"0 0 64 64\"><path d=\"M8 38h48l-8 16H16zM18 34V20h22l8 14zM28 18v-8h8v8z\"/></svg><h1>{{name}}</h1><p>{{sub}}</p><time>{{time}}</time></header>","style":"header{height:100%;display:flex;align-items:center;gap:24px;color:#101114}svg{width:92px;height:92px;fill:#101114}h1{margin:0;font:400 76px/1 \"Black Han Sans\",\"Barlow Condensed\",sans-serif;letter-spacing:-.01em}p{margin:0;flex:1;font-size:26px;font-weight:700;align-self:flex-end;padding-bottom:22px}time{font:700 128px/.8 \"Barlow Condensed\",sans-serif;letter-spacing:-.02em}","props":{"name":"string","sub":"string","time":"string"}},
        sailing: {"template":"<div class=\"r {{st}}\"><b>{{t}}</b><strong>{{to}}</strong><span>{{ship}}</span><i>{{g}}</i><em>{{w}}</em></div>","style":".r{height:100%;box-sizing:border-box;padding:0 28px;display:grid;grid-template-columns:190px 330px 1fr 96px 250px;align-items:center;background:linear-gradient(180deg,#1c1e22 0 50%,#121316 50%);color:#fff}b{font:700 72px/1 \"Barlow Condensed\",sans-serif;color:#ffc21a}strong{font:400 52px/1 \"Black Han Sans\",\"Barlow Condensed\",sans-serif}span{font-size:26px;color:#a7a9b0}i{width:60px;height:60px;display:grid;place-items:center;background:#ffc21a;color:#101114;font:700 48px/1 \"Barlow Condensed\",sans-serif}em{font:400 38px/1 \"Black Han Sans\",\"Barlow Condensed\",sans-serif;text-align:right;color:#fff}.r.board{background:#fff}.r.board b,.r.board strong,.r.board em{color:#101114}.r.board span{color:#55575e}.r.late em{color:#ffc21a}.r.off em{color:#ff5648}.r.off strong,.r.off b{color:#6b6d74;text-decoration:line-through 4px}","props":{"t":"string","to":"string","ship":"string","g":"string","w":"string","st":"string"}},
      },
      data: {
        now: {"from":"s","path":"/now","fields":{"name":{},"sub":{},"time":{}}},
        rows: {"from":"s","path":"/rows","list":"/value","key":"id","fields":{"t":{},"to":{},"ship":{},"g":{},"w":{},"st":{"state":{"board":"board","ok":"ok","late":"late","off":"off"}}}},
      },
      parts: {
        mast: {"as":"element","element":"masthead","of":"now","bind":{"name":"name","sub":"sub","time":"time"}},
        rows: {"as":"element","element":"sailing","each":"rows","bind":{"t":"t","to":"to","ship":"ship","g":"g","w":"w","st":"st.status"}},
      },
      layout: {
        kind: "canvas",
        size: [1600,900],
        place: {"mast":[48,28,1504,120],"rows":{"flow":{"cell":[1504,94],"columns":1,"gap":[0,6],"at":[48,168]}}},
      },
    },
  },
  drawing: {
    suits: "a process drawn on an engineer’s sheet: tanks, pipes, a title block — for plants and flows",
    moves: "Equipment is drawn large and filled to its level in full colour, a dark outline round it, the figure on the fill. Pipes are links in one line through the drawings. The numbers stand in one ruled block at the foot, the first one filled.",
    board: {
      board: {
        accent: "#0f5fd6",
        theme: "light",
        fonts: [{"family":"Barlow Condensed","src":"https://cdn.jsdelivr.net/npm/@fontsource/barlow-condensed/files/barlow-condensed-latin-500-normal.woff2","weight":500},{"family":"Barlow Condensed","src":"https://cdn.jsdelivr.net/npm/@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2","weight":700}],
        skin: {"palette":{"paper":"#eef0ec","ink":"#14202b","muted":"#5d6a74","rule":"#14202b","backdrop":"#eef0ec"},"frame":"flat"},
      },
      statuses: {
        run: {"tone":"info","label":"가동"},
        warn: {"tone":"warn","label":"주의"},
        idle: {"tone":"idle","label":"대기"},
        flow: {"tone":"info","label":"흐름","emphasis":"blink"},
        still: {"tone":"idle","label":"멈춤","emphasis":"hatch"},
      },
      elements: {
        masthead: {"template":"<header><h1>{{name}}</h1><p>{{sub}}</p><time>{{time}}</time></header>","style":"header{height:100%;box-sizing:border-box;display:flex;align-items:flex-end;gap:20px;padding-bottom:14px;border-bottom:3px solid #14202b;color:#14202b}h1{margin:0;font-size:40px;line-height:1;font-weight:800;letter-spacing:-.02em}p{margin:0;flex:1;font-size:20px;color:#5d6a74}time{font:700 64px/.8 \"Barlow Condensed\",sans-serif}","props":{"name":"string","sub":"string","time":"string"}},
        tank: {"template":"<figure class=\"{{st}}\"><div class=\"v\"><i style=\"height:calc(1% * {{lv}})\"></i><b>{{lv}}<em>%</em></b></div><h2>{{name}}</h2><p><strong>{{v}}</strong> {{u}}</p></figure>","style":"figure{--c:#0f5fd6;height:100%;margin:0;display:flex;flex-direction:column;color:#14202b}.v{position:relative;flex:1;border:4px solid #14202b;border-radius:18px 18px 70px 70px;overflow:hidden;background:repeating-linear-gradient(0deg,#14202b22 0 2px,#ffffff 2px 32px)}.v i{position:absolute;inset:auto 0 0 0;background:linear-gradient(90deg,#0000001f,#ffffff2e 35%,#00000014),var(--c);border-top:4px solid #14202b}.v b{position:absolute;left:0;right:0;bottom:42px;text-align:center;font:700 88px/1 \"Barlow Condensed\",sans-serif;color:#fff}.v em{font-style:normal;font-size:40px}h2{margin:18px 0 2px;font-size:24px;font-weight:700;text-align:center}p{margin:0;text-align:center;font-size:22px;color:#5d6a74}strong{font:700 40px/1 \"Barlow Condensed\",sans-serif;color:#14202b}.warn{--c:#c25e00}.idle{--c:#5f6d78}","props":{"name":"string","v":"string","u":"string","lv":"number","st":"string"}},
        block: {"template":"<section><div class=\"a\"><p>{{label}}</p><b>{{v}}</b><span>{{u}}</span></div>{{#rows}}<div class=\"c\"><p>{{label}}</p><b>{{value}}</b><span>{{unit}}</span></div>{{/rows}}</section>","style":"section{height:100%;box-sizing:border-box;border:3px solid #14202b;display:grid;grid-template-columns:2.2fr repeat(3,1fr);background:#fff;color:#14202b}div{padding:20px 26px;border-left:2px solid #14202b;display:grid;grid-template:auto 1fr/auto 1fr;column-gap:10px;align-items:end}.a{background:#0f5fd6;color:#fff;border:0}p{margin:0;grid-column:1/3;font-size:20px;align-self:start}b{font:700 72px/.9 \"Barlow Condensed\",sans-serif}.a b{font-size:132px}span{font-size:24px;padding-bottom:4px}","props":{"label":"string","v":"string","u":"string","rows":"list"}},
        log: {"template":"<ol>{{#rows}}<li class=\"{{lv}}\"><time>{{t}}</time><b>{{what}}</b><span>{{where}}</span></li>{{/rows}}</ol>","style":"ol{height:100%;margin:0;padding:0;list-style:none;display:grid;grid-auto-rows:1fr;color:#14202b}li{display:grid;grid-template-columns:72px 1fr auto;align-items:center;border-top:2px solid #14202b;font-size:20px}time{font:700 28px/1 \"Barlow Condensed\",sans-serif}span{color:#5d6a74;font-size:18px}.warn b{color:#c25e00}","props":{"rows":"list"}},
      },
      data: {
        now: {"from":"s","path":"/now","fields":{"name":{},"sub":{},"time":{},"label":{},"v":{},"u":{},"rows":{}}},
        tanks: {"from":"s","path":"/tanks","list":"/value","key":"id","fields":{"name":{},"v":{},"u":{},"lv":{},"st":{"state":{"run":"run","warn":"warn","idle":"idle"}}}},
        pipes: {"from":"s","path":"/pipes","list":"/value","key":"id","fields":{"v":{"unit":"L/min","state":["still",1,"flow"]}}},
        log: {"from":"s","path":"/log","fields":{"value":{}}},
      },
      parts: {
        mast: {"as":"element","element":"masthead","of":"now","bind":{"name":"name","sub":"sub","time":"time"}},
        tanks: {"as":"element","element":"tank","each":"tanks","bind":{"name":"name","v":"v","u":"u","lv":"lv","st":"st.status"}},
        block: {"as":"element","element":"block","of":"now","bind":{"label":"label","v":"v","u":"u","rows":"rows"}},
        log: {"as":"element","element":"log","of":"log","bind":{"rows":"value"}},
      },
      layout: {
        kind: "canvas",
        size: [1600,900],
        place: {"mast":[48,36,1504,76],"tanks":{"mash":[48,160,252,440],"kettle":[465,160,252,440],"ferm":[883,160,252,440],"bright":[1300,160,252,440]},"block":[48,656,1030,196],"log":[1118,656,434,196]},
        links: {"a":{"from":"tanks/mash","to":"tanks/kettle","of":"pipes[a]","show":"v","label":"{{v}}","arrow":"end","width":8},"b":{"from":"tanks/kettle","to":"tanks/ferm","of":"pipes[b]","show":"v","label":"{{v}}","arrow":"end","width":8},"c":{"from":"tanks/ferm","to":"tanks/bright","of":"pipes[c]","show":"v","label":"{{v}}","arrow":"end","width":4}},
      },
    },
  },
  daylight: {
    suits: "a page with a warm voice: a dark panel over the full height and ruled columns — for sales, weeks, reports",
    moves: "One panel in the darkest colour holds the name and the week’s one figure; the rest stands on paper under rules, without cards. Bars are thick and pale and only the best one takes the accent. A serif for the names. Figures in a row share one baseline: what stands under one of them has a line under each.",
    board: {
      board: {
        accent: "#b5471f",
        theme: "light",
        fonts: [{"family":"Barlow Condensed","src":"https://cdn.jsdelivr.net/npm/@fontsource/barlow-condensed/files/barlow-condensed-latin-500-normal.woff2","weight":500},{"family":"Barlow Condensed","src":"https://cdn.jsdelivr.net/npm/@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2","weight":700},{"family":"Gowun Batang","src":"https://cdn.jsdelivr.net/npm/@fontsource/gowun-batang/files/gowun-batang-korean-700-normal.woff2","weight":700},{"family":"Gowun Batang Latin","src":"https://cdn.jsdelivr.net/npm/@fontsource/gowun-batang/files/gowun-batang-latin-700-normal.woff2","weight":700}],
        skin: {"palette":{"paper":"#f4ecdf","ink":"#2b1810","muted":"#8a7466","rule":"#d9c9b4","backdrop":"#f4ecdf"},"frame":"flat","titles":"plain"},
      },
      elements: {
        hero: {"template":"<section><header><h1>{{name}}</h1><p>{{sub}}</p></header><div><p>{{label}}</p><b>{{v | grouped:0}}<em>{{u}}</em></b><span>{{delta}}</span></div></section>","style":"section{height:100%;box-sizing:border-box;padding:48px 48px 44px;display:flex;flex-direction:column;justify-content:space-between;background:#2b1810;color:#f4ecdf}h1{margin:0;font:700 46px/1.15 \"Gowun Batang Latin\",\"Gowun Batang\",serif}header p{margin:10px 0 0;font-size:20px;color:#c9a98f}div p{margin:0 0 14px;font-size:22px;color:#c9a98f}b{display:block;font:700 212px/.8 \"Barlow Condensed\",sans-serif;letter-spacing:-.03em}em{font:700 34px/1 \"Gowun Batang Latin\",\"Gowun Batang\",serif;letter-spacing:0;margin-left:14px;color:#c9a98f}span{display:inline-block;margin-top:32px;padding:9px 18px;background:#e5793f;color:#2b1810;font-size:22px;font-weight:700}","props":{"name":"string","sub":"string","label":"string","v":"number","u":"string","delta":"string"}},
        figures: {"template":"<dl>{{#rows}}<div><dt>{{label}}</dt><dd>{{value}}<em>{{unit}}</em></dd><span class=\"{{dir}}\">{{delta}}</span></div>{{/rows}}</dl>","style":"dl{height:100%;margin:0;display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:36px;color:#2b1810}div{border-top:3px solid #2b1810;padding-top:16px;display:flex;flex-direction:column}dt{font-size:20px;color:#8a7466}dd{margin:10px 0 0;font:700 84px/.9 \"Barlow Condensed\",sans-serif;letter-spacing:-.01em}em{font-style:normal;font-size:26px;font-weight:500;color:#8a7466;margin-left:6px}span{font-size:19px;font-weight:700;margin-top:8px}.up{color:#3f7a3a}.down{color:#b5471f}","props":{"rows":"list"}},
        week: {"template":"<section><h2>{{title}}</h2><div>{{#rows}}<p class=\"{{hot}}\"><b>{{value}}</b><i style=\"height:calc(1% * {{pct}})\"></i><span>{{day}}</span></p>{{/rows}}</div></section>","style":"section{height:100%;display:flex;flex-direction:column;color:#2b1810}h2{margin:0 0 18px;font:700 26px/1.2 \"Gowun Batang Latin\",\"Gowun Batang\",serif}div{flex:1;min-height:0;display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:12px}p{margin:0;height:100%;display:grid;grid-template-rows:34px 1fr 34px;text-align:center}b{font:700 28px/1 \"Barlow Condensed\",sans-serif}i{align-self:end;background:#dcc7ab}span{font-size:20px;color:#8a7466;align-self:end}.hot i{background:#b5471f}.hot b{color:#b5471f}","props":{"title":"string","rows":"list"}},
        ranks: {"template":"<section><h2>{{title}}</h2><ol>{{#rows}}<li><i>{{n}}</i><b>{{name}}</b><span>{{by}}</span><em>{{value}}</em></li>{{/rows}}</ol></section>","style":"section{height:100%;display:flex;flex-direction:column;color:#2b1810}h2{margin:0 0 14px;font:700 26px/1.2 \"Gowun Batang Latin\",\"Gowun Batang\",serif}ol{flex:1;margin:0;padding:0;list-style:none;display:grid;grid-auto-rows:1fr}li{display:grid;grid-template-columns:44px auto 1fr auto;gap:0 14px;align-items:center;border-top:1px solid #cdb99f}i{font:700 34px/1 \"Barlow Condensed\",sans-serif;color:#b5471f}b{font-size:23px;font-weight:700}span{font-size:18px;color:#8a7466}em{font:700 36px/1 \"Barlow Condensed\",sans-serif}","props":{"title":"string","rows":"list"}},
      },
      data: {
        now: {"from":"s","path":"/now","fields":{"name":{},"sub":{},"label":{},"v":{},"u":{},"delta":{}}},
        figs: {"from":"s","path":"/figs","fields":{"value":{}}},
        week: {"from":"s","path":"/week","fields":{"value":{}}},
        best: {"from":"s","path":"/best","fields":{"value":{}}},
      },
      parts: {
        hero: {"as":"element","element":"hero","of":"now","bind":{"name":"name","sub":"sub","label":"label","v":"v","u":"u","delta":"delta"}},
        figs: {"as":"element","element":"figures","of":"figs","bind":{"rows":"value"}},
        week: {"as":"element","element":"week","of":"week","bind":{"rows":"value"},"props":{"title":"요일마다 팔린 책"}},
        best: {"as":"element","element":"ranks","of":"best","bind":{"rows":"value"},"props":{"title":"이번 주에 가장 많이"}},
      },
      layout: {
        kind: "canvas",
        size: [1600,900],
        place: {"hero":[0,0,620,900],"figs":[676,48,876,176],"week":[676,280,410,572],"best":[1130,280,422,572]},
      },
    },
  },
  field: {
    suits: "a place seen from above: ground, paths, water and trees drawn, its zones on them — for sites, farms, parks",
    moves: "The ground is one drawing over the full height, edge to edge. Zones stand on it as thick large cards that fill it, a foot in the colour of their state; one in trouble is filled whole. Everything else — the figure, the list, the charts — stands straight on one deep panel, light on dark, never in a white box.",
    board: {
      board: {
        accent: "#ffe08a",
        theme: "dark",
        fonts: [{"family":"Barlow Condensed","src":"https://cdn.jsdelivr.net/npm/@fontsource/barlow-condensed/files/barlow-condensed-latin-500-normal.woff2","weight":500},{"family":"Barlow Condensed","src":"https://cdn.jsdelivr.net/npm/@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2","weight":700},{"family":"Do Hyeon","src":"https://cdn.jsdelivr.net/npm/@fontsource/do-hyeon/files/do-hyeon-korean-400-normal.woff2","weight":400}],
        skin: {"palette":{"paper":"#0f4a36","ink":"#fffdf5","muted":"#a9d3bb","rule":"#2f6a54","backdrop":"#0f4a36"},"frame":"flat"},
      },
      statuses: {
        busy: {"tone":"info","label":"먹이 시간"},
        calm: {"tone":"ok","label":"한가함"},
        rest: {"tone":"off","label":"쉬는 중"},
        full: {"tone":"alarm","label":"붐빔"},
      },
      elements: {
        ground: {"template":"<svg viewBox=\"0 0 1040 900\" preserveAspectRatio=\"none\"><rect width=\"1040\" height=\"900\" fill=\"#bfe0a8\"/><path d=\"M-20 640C160 560 210 470 420 470S760 560 1060 420\" fill=\"none\" stroke=\"#f6edcf\" stroke-width=\"74\"/><path d=\"M470 940C450 760 480 600 470 470S560 230 600 -20\" fill=\"none\" stroke=\"#f6edcf\" stroke-width=\"58\"/><path d=\"M640 350c40-70 300-80 360-10s-40 90-170 84-220-20-190-74z\" fill=\"#8fd0e6\"/><path d=\"M700 340c70-30 170-28 230 0\" fill=\"none\" stroke=\"#fff\" stroke-opacity=\".6\" stroke-width=\"6\" stroke-linecap=\"round\"/><g fill=\"#6fb36a\"><circle cx=\"570\" cy=\"330\" r=\"30\"/><circle cx=\"596\" cy=\"362\" r=\"20\"/><circle cx=\"700\" cy=\"560\" r=\"30\"/><circle cx=\"742\" cy=\"572\" r=\"20\"/><circle cx=\"1000\" cy=\"560\" r=\"26\"/><circle cx=\"560\" cy=\"800\" r=\"34\"/><circle cx=\"590\" cy=\"838\" r=\"22\"/><circle cx=\"500\" cy=\"60\" r=\"28\"/><circle cx=\"24\" cy=\"308\" r=\"26\"/></g></svg>","style":"svg{display:block;width:100%;height:100%}","props":{}},
        place: {"template":"<article class=\"{{st}}\"><h2>{{name}}</h2><b>{{n}}<em>명</em></b><p>{{w}}<span>{{note}}</span></p></article>","style":"article{--c:#1f8a5b;height:100%;box-sizing:border-box;padding:20px 24px 18px;display:flex;flex-direction:column;justify-content:space-between;background:#fffdf5;color:#12362a;border-radius:22px;border-bottom:12px solid var(--c)}h2{margin:0;font:400 38px/1 \"Do Hyeon\",sans-serif}b{font:700 116px/.85 \"Barlow Condensed\",sans-serif}em{font-style:normal;font-size:26px;margin-left:6px;color:#5c7a6c}p{margin:0;display:flex;justify-content:space-between;font-size:24px;font-weight:700;color:var(--c)}span{color:#12362a}.full{--c:#e0452b;background:#e0452b;color:#fff}.full p,.full span,.full em{color:#fff}.busy{--c:#a86400}.rest{--c:#6b8076}.rest b{color:#6b8076}","props":{"name":"string","w":"string","note":"string","st":"string","n":"number"}},
        side: {"template":"<aside><h1>{{name}}</h1><p>{{sub}}</p><div class=\"n\"><b>{{v | grouped:0}}</b><span>지금 안에 있는 사람</span></div><ul>{{#rows}}<li><time>{{t}}</time><b>{{what}}</b><span>{{where}}</span></li>{{/rows}}</ul></aside>","style":"aside{height:100%;box-sizing:border-box;padding:48px 44px;display:flex;flex-direction:column;background:#0f4a36;color:#fffdf5}h1{margin:0;font:400 54px/1 \"Do Hyeon\",sans-serif}p{margin:12px 0 0;font-size:20px;color:#a9d3bb}.n{margin:36px 0 30px}.n b{display:block;font:700 190px/.8 \"Barlow Condensed\",sans-serif;letter-spacing:-.03em;color:#ffe08a}.n span{display:block;margin-top:22px;font-size:22px;color:#a9d3bb}ul{height:216px;margin:0;padding:0;list-style:none;display:grid;grid-auto-rows:1fr}li{display:grid;grid-template-columns:86px 1fr auto;align-items:center;border-top:1px solid #ffffff3d;font-size:22px}time{font:700 34px/1 \"Barlow Condensed\",sans-serif;color:#ffe08a}li span{font-size:18px;color:#a9d3bb}","props":{"name":"string","sub":"string","v":"number","rows":"list"}},
      },
      data: {
        now: {"from":"s","path":"/now","fields":{"name":{},"sub":{},"v":{},"next":{}}},
        zones: {"from":"s","path":"/zones","list":"/value","key":"id","fields":{"name":{},"w":{},"note":{},"n":{},"st":{"state":{"busy":"busy","calm":"calm","rest":"rest","full":"full"}}}},
        hours: {"from":"s","path":"/hours","list":"/value","fields":{"h":{},"v":{"unit":"명"}}},
      },
      parts: {
        ground: {"as":"element","element":"ground"},
        zones: {"as":"element","element":"place","each":"zones","bind":{"name":"name","w":"w","note":"note","n":"n","st":"st.status"}},
        side: {"as":"element","element":"side","of":"now","bind":{"name":"name","sub":"sub","v":"v","rows":"next"}},
        hours: {"as":"chart.area","frame":"none","of":"hours","x":"h","y":"v","colors":["#ffe08a"],"smooth":true,"legend":false,"echarts":{"xAxis":{"axisLabel":{"fontSize":17}},"yAxis":{"show":false}}},
      },
      layout: {
        kind: "canvas",
        size: [1600,900],
        place: {"ground":[0,0,1040,900],"zones":{"cat":[48,48,380,236],"ape":[620,48,372,236],"bear":[48,330,380,236],"farm":[48,612,380,240],"bird":[620,612,372,240]},"side":[1040,0,560,900],"hours":[1068,664,504,188]},
      },
    },
  },
  crew: {
    suits: "people on duty and what waits for them: discs on one saturated ground — for teams, counters, support, dispatch",
    moves: "The whole ground is one strong colour, no cards on it. The one figure is 400 px tall; a person is a disc — white when free, dim when out, dashed when away, the alarm colour when in trouble — with their count as a badge. What waits is a white panel over the full height, the minutes left in very large figures and the first one filled.",
    board: {
      board: {
        accent: "#ff5a36",
        theme: "dark",
        fonts: [{"family":"Barlow Condensed","src":"https://cdn.jsdelivr.net/npm/@fontsource/barlow-condensed/files/barlow-condensed-latin-500-normal.woff2","weight":500},{"family":"Barlow Condensed","src":"https://cdn.jsdelivr.net/npm/@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2","weight":700}],
        skin: {"palette":{"paper":"#1f3fd1","ink":"#ffffff","muted":"#c3cdfb","rule":"#5a74e8","backdrop":"#1f3fd1"},"frame":"flat","titles":"plain"},
      },
      statuses: {
        ready: {"tone":"ok","label":"대기"},
        out: {"tone":"info","label":"순찰"},
        busy: {"tone":"alarm","label":"구조 중"},
        rest: {"tone":"off","label":"휴식"},
      },
      elements: {
        hero: {"template":"<section><h1>{{name}}</h1><p>{{sub}}</p><b>{{v}}</b><h2>{{label}}</h2></section>","style":"section{height:100%;display:flex;flex-direction:column;color:#fff}h1{margin:0;font-size:36px;line-height:1.1;font-weight:800;letter-spacing:-.02em}p{margin:8px 0 0;font-size:21px;color:#c3cdfb}b{margin-top:auto;font:700 400px/.74 \"Barlow Condensed\",sans-serif;letter-spacing:-.04em}h2{margin:34px 0 0;font-size:28px;font-weight:700}","props":{"name":"string","sub":"string","v":"string","label":"string"}},
        person: {"template":"<div class=\"{{st}}\"><i>{{a}}</i><b>{{name}}</b><span>{{w}}</span><em>{{n}}</em></div>","style":"div{height:100%;display:flex;flex-direction:column;align-items:center;position:relative;color:#fff;text-align:center}i{width:112px;height:112px;box-sizing:border-box;border-radius:50%;display:grid;place-items:center;font-style:normal;font-size:44px;font-weight:800;background:#fff;color:#1f3fd1}b{font-size:23px;margin-top:10px}span{font-size:18px;color:#c3cdfb;margin-top:2px}em{position:absolute;left:50%;margin-left:20px;top:0;min-width:42px;height:42px;box-sizing:border-box;border-radius:21px;display:grid;place-items:center;font:700 28px/1 \"Barlow Condensed\",sans-serif;background:#0d1f7a;color:#fff}.out i{background:#8fa3f7;color:#0d1f7a}.busy i{background:#ff5a36;color:#1a0a05}.rest i{background:none;border:3px dashed #8fa3f7;color:#c3cdfb}.rest em{display:none}","props":{"a":"string","name":"string","w":"string","st":"string","n":"number"}},
        waiting: {"template":"<section><h2>{{title}}</h2><ol>{{#rows}}<li class=\"{{st}}\"><b>{{m}}<small>분</small></b><strong>{{what}}</strong><span>{{where}}</span><i><s style=\"width:calc(1% * {{pct}})\"></s></i></li>{{/rows}}</ol></section>","style":"section{height:100%;box-sizing:border-box;padding:44px 40px 40px;display:flex;flex-direction:column;background:#fff;color:#0b1440}h2{margin:0 0 20px;font-size:26px;font-weight:800}ol{flex:1;margin:0;padding:0;list-style:none;display:grid;grid-auto-rows:1fr;gap:12px}li{display:grid;grid-template:1fr 1fr 10px/132px 1fr;column-gap:16px;padding:8px 0 0}b{grid-row:1/3;font:700 100px/.9 \"Barlow Condensed\",sans-serif;align-self:center;white-space:nowrap}small{font-size:26px;margin-left:4px}strong{font-size:26px;align-self:end}span{font-size:20px;color:#56608a;padding-top:4px}i{grid-column:1/3;background:#dfe4fb}s{display:block;height:100%;background:#1f3fd1}.hot{background:#ff5a36;padding:8px 20px 20px;color:#1a0a05}.hot span{color:#1a0a05}.hot i{background:#ffffff70}.hot s{background:#1a0a05}","props":{"title":"string","rows":"list"}},
        figures: {"template":"<dl>{{#rows}}<div><dd>{{value}}<em>{{unit}}</em></dd><dt>{{label}}</dt></div>{{/rows}}</dl>","style":"dl{height:100%;margin:0;display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:32px;color:#fff}div{border-top:3px solid #fff;padding-top:16px}dd{margin:0;font:700 88px/.9 \"Barlow Condensed\",sans-serif;white-space:nowrap}em{font-style:normal;font-size:28px;margin-left:6px}dt{margin-top:10px;font-size:20px;color:#c3cdfb}","props":{"rows":"list"}},
      },
      data: {
        now: {"from":"s","path":"/now","fields":{"name":{},"sub":{},"v":{},"label":{}}},
        crew: {"from":"s","path":"/crew","list":"/value","key":"id","fields":{"a":{},"name":{},"w":{},"n":{},"st":{"state":{"ready":"ready","out":"out","busy":"busy","rest":"rest"}}}},
        calls: {"from":"s","path":"/calls","fields":{"value":{}}},
        figs: {"from":"s","path":"/figs","fields":{"value":{}}},
      },
      parts: {
        hero: {"as":"element","element":"hero","of":"now","bind":{"name":"name","sub":"sub","v":"v","label":"label"}},
        crew: {"as":"element","element":"person","each":"crew","bind":{"a":"a","name":"name","w":"w","st":"st.status","n":"n"}},
        figs: {"as":"element","element":"figures","of":"figs","bind":{"rows":"value"}},
        calls: {"as":"element","element":"waiting","of":"calls","bind":{"rows":"value"},"props":{"title":"먼저 가야 할 곳"}},
      },
      layout: {
        kind: "canvas",
        size: [1600,900],
        place: {"hero":[48,44,400,560],"crew":{"flow":{"cell":[124,190],"columns":5,"gap":[12,80],"at":[472,144]}},"figs":[48,680,1092,172],"calls":[1180,0,420,900]},
      },
    },
  },
  cutout: {
    suits: "cut paper: full colours, round shapes, a friendly face — for children, events, shops",
    moves: "Each thing is a block of its own full colour with a large pale shape cut into it and white letters. No white cards and no outlines; what is happening now is the dark block. The blocks fill the page in even gaps; a count is drawn as that many things, no more.",
    board: {
      board: {
        accent: "#2f7de1",
        theme: "light",
        fonts: [{"family":"Jua","src":"https://cdn.jsdelivr.net/npm/@fontsource/jua/files/jua-korean-400-normal.woff2","weight":400},{"family":"Jua Latin","src":"https://cdn.jsdelivr.net/npm/@fontsource/jua/files/jua-latin-400-normal.woff2","weight":400}],
        skin: {"palette":{"paper":"#ffffff","ink":"#20243a","muted":"#5f647c","rule":"#20243a","backdrop":"#fff3d6"},"frame":"block","radius":28},
      },
      statuses: {
        play: {"tone":"ok","label":"놀 수 있어요"},
        soon: {"tone":"info","label":"곧 시작"},
        rest: {"tone":"off","label":"쉬는 시간"},
      },
      elements: {
        masthead: {"template":"<header><svg viewBox=\"0 0 120 120\"><circle cx=\"60\" cy=\"60\" r=\"34\" fill=\"#ffc531\"/><g stroke=\"#ff6a3d\" stroke-width=\"12\" stroke-linecap=\"round\"><path d=\"M60 8v8M60 104v8M8 60h8M104 60h8M23 23l6 6M91 91l6 6M23 97l6-6M91 29l6-6\"/></g></svg><h1>{{name}}</h1><p>{{sub}}</p><time>{{time}}</time></header>","style":"header{height:100%;display:flex;align-items:center;gap:22px;color:#20243a}svg{width:112px;height:112px}h1{margin:0;font:400 64px/1 \"Jua Latin\",\"Jua\",sans-serif}p{margin:0;flex:1;font:400 26px/1 \"Jua Latin\",\"Jua\",sans-serif;color:#5f647c;padding-top:18px}time{font:400 72px/1 \"Jua Latin\",\"Jua\",sans-serif;background:#20243a;color:#fff3d6;padding:16px 34px 12px;border-radius:999px}","props":{"name":"string","sub":"string","time":"string"}},
        room: {"template":"<article class=\"{{st}}\" style=\"--c:{{color}}\"><i></i><h2>{{name}}</h2><b>{{n}}<em>/ {{all}}</em></b><p>{{word}}</p><div><s style=\"width:calc(1% * {{pct}})\"></s></div></article>","style":"article{position:relative;height:100%;box-sizing:border-box;padding:28px 30px;overflow:hidden;display:grid;grid-template:auto 1fr auto/1fr auto;background:var(--c);color:#fff;border-radius:32px}i{position:absolute;right:-60px;top:-70px;width:240px;height:240px;border-radius:50%;background:#ffffff2e}h2{margin:0;grid-column:1/3;font:400 36px/1 \"Jua Latin\",\"Jua\",sans-serif}b{font:400 124px/1 \"Jua Latin\",\"Jua\",sans-serif;align-self:center}em{font-style:normal;font-size:40px;opacity:.85;margin-left:10px}p{margin:0;align-self:center;font:400 24px/1 \"Jua Latin\",\"Jua\",sans-serif;background:#fff;color:#20243a;padding:12px 18px 10px;border-radius:999px;position:relative}div{grid-column:1/3;height:16px;border-radius:8px;background:#0000002e}s{display:block;height:100%;border-radius:8px;background:#fff}.rest{background:#d9d2c0;color:#7c7665}.rest p{background:#20243a;color:#fff}","props":{"name":"string","color":"string","st":"string","word":"string","n":"number","all":"number","pct":"number"}},
        next: {"template":"<ol>{{#rows}}<li class=\"{{now}}\"><time>{{t}}</time><b>{{what}}</b></li>{{/rows}}</ol>","style":"ol{height:100%;margin:0;padding:0;list-style:none;display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:14px}li{border-radius:24px;background:#fff;color:#20243a;display:flex;flex-direction:column;justify-content:center;gap:8px;padding:0 26px}time{font:400 24px/1 \"Jua Latin\",\"Jua\",sans-serif;color:#5f647c}b{font:400 30px/1 \"Jua Latin\",\"Jua\",sans-serif}.now{background:#20243a;color:#fff}.now time{color:#ffc531}","props":{"rows":"list"}},
      },
      data: {
        now: {"from":"s","path":"/now","fields":{"name":{},"sub":{},"time":{}}},
        rooms: {"from":"s","path":"/rooms","list":"/value","key":"id","fields":{"name":{},"color":{},"n":{},"all":{},"pct":{},"st":{"state":{"play":"play","soon":"soon","rest":"rest"}}}},
        day: {"from":"s","path":"/day","fields":{"value":{}}},
      },
      parts: {
        mast: {"as":"element","element":"masthead","of":"now","bind":{"name":"name","sub":"sub","time":"time"}},
        rooms: {"as":"element","element":"room","each":"rooms","bind":{"name":"name","color":"color","st":"st.status","word":"st","n":"n","all":"all","pct":"pct"}},
        day: {"as":"element","element":"next","of":"day","bind":{"rows":"value"}},
      },
      layout: {
        kind: "canvas",
        size: [1600,900],
        place: {"mast":[48,32,1504,120],"rooms":{"flow":{"cell":[488,268],"columns":3,"gap":[20,20],"at":[48,176]}},"day":[48,756,1504,100]},
      },
    },
  },
};
