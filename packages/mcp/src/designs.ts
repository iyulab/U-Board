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
        skin: {"display":"\"Barlow Condensed\", sans-serif","palette":{"paper":"#ffffff","ink":"#0a0a0a","muted":"#6d6d6d","rule":"#0a0a0a","backdrop":"#ffffff","idle":"#0a0a0a","watch":"#0a0a0a","off":"#ffffff","alarm":"#d8232a"},"frame":"flat","titles":"plain","looks":{"figure":"font-display font-bold leading-none"}},
      },
      statuses: {
        used: {"tone":"idle","label":"이용 중"},
        soon: {"tone":"alarm","label":"곧 반납"},
        held: {"tone":"watch","label":"예약","emphasis":"hatch"},
        free: {"tone":"off","label":"빈자리"},
      },
      elements: {
        masthead: {"template":"<header class=\"h-full flex items-center gap-5 border-b-[6px] border-ink text-ink\"><i class=\"size-11 bg-accent\"></i><h1 class=\"text-[44px] font-extrabold tracking-tight\">{{name}}</h1><p class=\"flex-1 text-[22px] text-muted\">{{sub}}</p><time class=\"figure text-7xl\">{{time}}</time></header>","props":{"name":"string","sub":"string","time":"string"}},
        hero: {"template":"<div class=\"h-full\"><b class=\"block font-display font-bold text-[380px] leading-[.78] tracking-tighter text-accent\">{{n}}</b><p class=\"mt-7 text-2xl font-bold text-ink\">전체 {{all}}석 가운데 지금 비어 있는 자리</p></div>","props":{"n":"number","all":"number"}},
        seat: {"template":"<div class=\"h-full px-3 py-2.5 flex flex-col justify-between bg-tone text-paper free:text-ink free:border-[3px] free:border-ink\"><b class=\"figure self-start text-[40px] held:bg-ink held:px-1.5\">{{n}}</b><span class=\"figure text-[22px]\">{{who}}</span></div>","props":{"n":"string","who":"string"}},
        figures: {"template":"<dl class=\"h-full grid auto-rows-fr text-ink\">{{#rows}}<div class=\"flex items-center justify-between border-t-2 border-ink\"><dt class=\"text-[22px]\">{{label}}</dt><dd class=\"figure text-6xl\">{{value}}</dd></div>{{/rows}}</dl>","props":{"rows":"list"}},
        key: {"template":"<ul class=\"h-full flex gap-9 items-center text-xl font-bold text-ink\"><li class=\"flex items-center gap-3\"><i class=\"size-7 bg-used\"></i>이용 중</li><li class=\"flex items-center gap-3\"><i class=\"size-7 bg-soon\"></i>곧 반납</li><li class=\"flex items-center gap-3\"><i class=\"size-7 bg-held\"></i>예약</li><li class=\"flex items-center gap-3\"><i class=\"size-7 border-[3px] border-ink\"></i>빈자리</li></ul>","props":{}},
      },
      data: {
        now: {"from":"s","path":"/now","fields":{"name":{},"sub":{},"time":{},"free":{},"all":{}}},
        seats: {"from":"s","path":"/seats","list":"/value","key":"id","fields":{"n":{},"who":{},"st":{"state":{"used":"used","soon":"soon","held":"held","free":"free"}}}},
        figs: {"from":"s","path":"/figs","fields":{"value":{}}},
      },
      parts: {
        mast: {"as":"element","element":"masthead","of":"now","bind":{"name":"name","sub":"sub","time":"time"}},
        hero: {"as":"element","element":"hero","of":"now","bind":{"n":"free","all":"all"}},
        seats: {"as":"element","element":"seat","each":"seats","bind":{"n":"n","who":"who"}},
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
        skin: {"display":"\"Barlow Condensed\", sans-serif","palette":{"paper":"#0f1620","ink":"#eaf2fa","muted":"#8395a8","rule":"#223042","backdrop":"#070b11","ok":"#4be3a0","idle":"#5b6b7d","alarm":"#ff5a4f"},"frame":"flat","titles":"plain","radius":4,"looks":{"figure":"font-display font-medium leading-none","panel":"h-full flex flex-col justify-between rounded shadow-[inset_0_1px_0_#ffffff1f]"}},
      },
      statuses: {
        run: {"tone":"ok","label":"관측 중"},
        wait: {"tone":"idle","label":"준비"},
        bad: {"tone":"alarm","label":"정지"},
      },
      elements: {
        masthead: {"template":"<header class=\"h-full flex items-baseline gap-5 text-ink\"><h1 class=\"text-[34px] font-bold tracking-tight\">{{name}}</h1><p class=\"flex-1 text-xl text-muted\">{{sub}}</p><time class=\"figure text-7xl\">{{time}}</time></header>","props":{"name":"string","sub":"string","time":"string"}},
        hero: {"template":"<section class=\"panel px-9 py-8 bg-[radial-gradient(120%_140%_at_0_0,#17354a_0,#0f1c29_48%,#0c131c_100%)] text-ink\"><p class=\"text-2xl text-ink/70\">시상</p><b class=\"font-display font-medium text-[260px] leading-[.82] tracking-tight [text-shadow:0_0_60px_#5cc8ff66]\">{{v | fixed:1}}<em class=\"not-italic text-accent\">″</em></b><div class=\"grid grid-cols-[repeat(30,1fr)] gap-[5px] h-[30px]\">{{#cells}}<i class=\"{{^c}}bg-ink/10{{/c}}{{#c}}bg-accent shadow-[0_0_14px_#5cc8ff80]{{/c}}\"></i>{{/cells}}</div><footer class=\"flex justify-between text-lg text-muted\"><span>나쁨 3.0</span><span>오늘 밤 가장 좋음</span><span>0.8</span></footer></section>","props":{"v":"number","cells":"list"}},
        dome: {"template":"<article class=\"panel px-6 py-5 border-l-4 border-tone bg-gradient-to-b from-[#151f2c] to-[#0e151e] bad:from-[#4a1a1c] bad:to-[#231014] text-ink\"><h2 class=\"flex justify-between items-baseline text-xl font-medium text-ink/70\">{{name}}<em class=\"not-italic text-lg text-tone\">{{w}}</em></h2><p class=\"text-[28px] font-bold\">{{what}}</p><div class=\"h-1 bg-ink/10\"><i class=\"block h-full bg-tone\" style=\"width:calc(1% * {{p}})\"></i></div></article>","props":{"name":"string","w":"string","what":"string","p":"number"}},
        strip: {"template":"<dl class=\"h-full grid grid-flow-col auto-cols-fr text-ink\">{{#rows}}<div class=\"px-6 border-l border-rule flex flex-col justify-between\"><dt class=\"text-[19px] text-muted\">{{label}}</dt><dd class=\"figure text-[100px] whitespace-nowrap\">{{value}}<em class=\"ml-2 not-italic text-[26px] text-muted\">{{unit}}</em></dd></div>{{/rows}}</dl>","props":{"rows":"list"}},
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
        domes: {"as":"element","element":"dome","each":"domes","bind":{"name":"name","w":"w","what":"what","p":"p"}},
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
        skin: {"display":"\"Black Han Sans\", \"Barlow Condensed\", sans-serif","mono":"\"Barlow Condensed\", sans-serif","palette":{"paper":"#101114","ink":"#ffffff","muted":"#9a9ca3","rule":"#2c2e33","backdrop":"#ffc21a","now":"#101114","ok":"#ffffff","warn":"#ffc21a","alarm":"#ff5648"},"looks":{"figure":"font-mono font-bold leading-none","sign":"font-display leading-none"}},
      },
      statuses: {
        board: {"tone":"now","label":"승선 중"},
        ok: {"tone":"ok","label":"정시"},
        late: {"tone":"warn","label":"지연"},
        off: {"tone":"alarm","label":"결항"},
      },
      elements: {
        masthead: {"template":"<header class=\"h-full flex items-center gap-6 text-paper\"><svg class=\"size-[92px] fill-current\" viewBox=\"0 0 64 64\"><path d=\"M8 38h48l-8 16H16zM18 34V20h22l8 14zM28 18v-8h8v8z\"/></svg><h1 class=\"sign text-[76px]\">{{name}}</h1><p class=\"flex-1 self-end pb-5 text-[26px] font-bold\">{{sub}}</p><time class=\"font-mono font-bold text-[128px] leading-[.8] tracking-tight\">{{time}}</time></header>","props":{"name":"string","sub":"string","time":"string"}},
        sailing: {"template":"<div class=\"h-full px-7 grid grid-cols-[190px_330px_1fr_96px_250px] items-center bg-[linear-gradient(180deg,#1c1e22_50%,#121316_50%)] text-ink board:bg-none board:bg-ink board:text-paper off:text-muted\"><b class=\"figure text-[72px] text-accent board:text-paper off:text-muted off:line-through\">{{t}}</b><strong class=\"sign text-[52px] font-normal off:line-through\">{{to}}</strong><span class=\"text-[26px] text-muted board:text-paper\">{{ship}}</span><i class=\"figure size-[60px] grid place-items-center bg-accent text-paper text-5xl not-italic\">{{g}}</i><em class=\"sign text-right text-[38px] not-italic text-tone\">{{w}}</em></div>","props":{"t":"string","to":"string","ship":"string","g":"string","w":"string"}},
      },
      data: {
        now: {"from":"s","path":"/now","fields":{"name":{},"sub":{},"time":{}}},
        rows: {"from":"s","path":"/rows","list":"/value","key":"id","fields":{"t":{},"to":{},"ship":{},"g":{},"w":{},"st":{"state":{"board":"board","ok":"ok","late":"late","off":"off"}}}},
      },
      parts: {
        mast: {"as":"element","element":"masthead","of":"now","bind":{"name":"name","sub":"sub","time":"time"}},
        rows: {"as":"element","element":"sailing","each":"rows","bind":{"t":"t","to":"to","ship":"ship","g":"g","w":"w"}},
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
        skin: {"display":"\"Barlow Condensed\", sans-serif","palette":{"paper":"#ffffff","ink":"#14202b","muted":"#5d6a74","rule":"#14202b","backdrop":"#eef0ec","info":"#0f5fd6","warn":"#c25e00","idle":"#5f6d78"},"frame":"flat","looks":{"figure":"font-display font-bold leading-none"}},
      },
      statuses: {
        run: {"tone":"info","label":"가동"},
        warn: {"tone":"warn","label":"주의"},
        idle: {"tone":"idle","label":"대기"},
        flow: {"tone":"info","label":"흐름","emphasis":"blink"},
        still: {"tone":"idle","label":"멈춤","emphasis":"hatch"},
      },
      elements: {
        masthead: {"template":"<header class=\"h-full pb-3.5 flex items-end gap-5 border-b-[3px] border-ink text-ink\"><h1 class=\"text-[40px] leading-none font-extrabold tracking-tight\">{{name}}</h1><p class=\"flex-1 text-xl text-muted\">{{sub}}</p><time class=\"figure text-6xl\">{{time}}</time></header>","props":{"name":"string","sub":"string","time":"string"}},
        tank: {"template":"<figure class=\"h-full flex flex-col text-center text-ink\"><div class=\"relative flex-1 overflow-hidden border-4 border-ink rounded-t-[18px] rounded-b-[70px] bg-[repeating-linear-gradient(0deg,#14202b22_0_2px,#ffffff_2px_32px)]\"><i class=\"absolute inset-x-0 bottom-0 border-t-4 border-ink bg-tone\" style=\"height:calc(1% * {{lv}})\"></i><b class=\"figure absolute inset-x-0 bottom-10 text-[88px] text-paper\">{{lv}}<em class=\"not-italic text-[40px]\">%</em></b></div><h2 class=\"mt-4 text-2xl font-bold\">{{name}}</h2><p class=\"text-[22px] text-muted\"><strong class=\"figure text-[40px] text-ink\">{{v}}</strong> {{u}}</p></figure>","props":{"name":"string","v":"string","u":"string","lv":"number"}},
        block: {"template":"<section class=\"h-full grid grid-cols-[2.2fr_repeat(3,1fr)] border-[3px] border-ink bg-paper text-ink\"><div class=\"px-6 py-5 flex flex-col justify-between bg-accent text-paper\"><p class=\"text-xl\">{{label}}</p><p class=\"text-2xl\"><b class=\"figure text-[132px]\">{{v}}</b> {{u}}</p></div>{{#rows}}<div class=\"px-6 py-5 flex flex-col justify-between border-l-2 border-ink\"><p class=\"text-xl\">{{label}}</p><p class=\"text-2xl\"><b class=\"figure text-7xl\">{{value}}</b> {{unit}}</p></div>{{/rows}}</section>","props":{"label":"string","v":"string","u":"string","rows":"list"}},
        log: {"template":"<ol class=\"h-full grid auto-rows-fr text-ink\">{{#rows}}<li class=\"grid grid-cols-[72px_1fr_auto] items-center border-t-2 border-ink text-xl\"><time class=\"figure text-[28px]\">{{t}}</time><b class=\"warn:text-tone\">{{what}}</b><span class=\"text-lg text-muted\">{{where}}</span></li>{{/rows}}</ol>","props":{"rows":"list"}},
      },
      data: {
        now: {"from":"s","path":"/now","fields":{"name":{},"sub":{},"time":{},"label":{},"v":{},"u":{},"rows":{}}},
        tanks: {"from":"s","path":"/tanks","list":"/value","key":"id","fields":{"name":{},"v":{},"u":{},"lv":{},"st":{"state":{"run":"run","warn":"warn","idle":"idle"}}}},
        pipes: {"from":"s","path":"/pipes","list":"/value","key":"id","fields":{"v":{"unit":"L/min","state":["still",1,"flow"]}}},
        log: {"from":"s","path":"/log","fields":{"value":{"items":{"lv":{"state":{"warn":"warn"}}}}}},
      },
      parts: {
        mast: {"as":"element","element":"masthead","of":"now","bind":{"name":"name","sub":"sub","time":"time"}},
        tanks: {"as":"element","element":"tank","each":"tanks","bind":{"name":"name","v":"v","u":"u","lv":"lv"}},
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
        skin: {"display":"\"Barlow Condensed\", sans-serif","palette":{"paper":"#f4ecdf","ink":"#2b1810","muted":"#8a7466","rule":"#d9c9b4","backdrop":"#f4ecdf","ok":"#3f7a3a","alarm":"#b5471f"},"frame":"flat","titles":"plain","looks":{"figure":"font-display font-bold leading-none","name":"font-['Gowun_Batang_Latin','Gowun_Batang',serif] font-bold"}},
      },
      statuses: {
        up: {"tone":"ok","label":"늘어남"},
        down: {"tone":"alarm","label":"줄어듦"},
      },
      elements: {
        hero: {"template":"<section class=\"h-full p-12 flex flex-col justify-between bg-ink text-paper\"><header><h1 class=\"name text-[46px] leading-tight\">{{name}}</h1><p class=\"mt-2.5 text-xl text-paper/70\">{{sub}}</p></header><div><p class=\"mb-3.5 text-[22px] text-paper/70\">{{label}}</p><b class=\"block font-display font-bold text-[212px] leading-[.8] tracking-tight\">{{v | grouped:0}}<em class=\"name ml-3.5 not-italic text-[34px] tracking-normal text-paper/70\">{{u}}</em></b><span class=\"inline-block mt-8 px-4 py-2 bg-[#e5793f] text-ink text-[22px] font-bold\">{{delta}}</span></div></section>","props":{"name":"string","sub":"string","label":"string","v":"number","u":"string","delta":"string"}},
        figures: {"template":"<dl class=\"h-full grid grid-flow-col auto-cols-fr gap-9 text-ink\">{{#rows}}<div class=\"pt-4 flex flex-col border-t-[3px] border-ink\"><dt class=\"text-xl text-muted\">{{label}}</dt><dd class=\"figure mt-2.5 text-[84px]\">{{value}}<em class=\"ml-1.5 not-italic font-medium text-[26px] text-muted\">{{unit}}</em></dd><span class=\"mt-2 text-[19px] font-bold text-tone\">{{delta}}</span></div>{{/rows}}</dl>","props":{"rows":"list"}},
        week: {"template":"<section class=\"h-full flex flex-col text-ink\"><h2 class=\"name mb-4 text-[26px]\">{{title}}</h2><div class=\"flex-1 min-h-0 grid grid-flow-col auto-cols-fr gap-3\">{{#rows}}<p class=\"h-full grid grid-rows-[34px_1fr_34px] text-center\"><b class=\"figure text-[28px]{{#hot}} text-accent{{/hot}}\">{{value}}</b><i class=\"self-end {{#hot}}bg-accent{{/hot}}{{^hot}}bg-rule{{/hot}}\" style=\"height:calc(1% * {{pct}})\"></i><span class=\"self-end text-xl text-muted\">{{day}}</span></p>{{/rows}}</div></section>","props":{"title":"string","rows":"list"}},
        ranks: {"template":"<section class=\"h-full flex flex-col text-ink\"><h2 class=\"name mb-3.5 text-[26px]\">{{title}}</h2><ol class=\"flex-1 grid auto-rows-fr\">{{#rows}}<li class=\"grid grid-cols-[44px_auto_1fr_auto] gap-x-3.5 items-center border-t border-rule\"><i class=\"figure not-italic text-[34px] text-accent\">{{n}}</i><b class=\"text-[23px]\">{{name}}</b><span class=\"text-lg text-muted\">{{by}}</span><em class=\"figure not-italic text-4xl\">{{value}}</em></li>{{/rows}}</ol></section>","props":{"title":"string","rows":"list"}},
      },
      data: {
        now: {"from":"s","path":"/now","fields":{"name":{},"sub":{},"label":{},"v":{},"u":{},"delta":{}}},
        figs: {"from":"s","path":"/figs","fields":{"value":{"items":{"dir":{"state":"raw"}}}}},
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
        skin: {"display":"\"Do Hyeon\", sans-serif","mono":"\"Barlow Condensed\", sans-serif","palette":{"paper":"#0f4a36","ink":"#fffdf5","muted":"#a9d3bb","rule":"#2f6a54","backdrop":"#0f4a36","ok":"#1f8a5b","info":"#a86400","off":"#6b8076","alarm":"#e0452b"},"frame":"flat","looks":{"figure":"font-mono font-bold leading-none"}},
      },
      statuses: {
        busy: {"tone":"info","label":"먹이 시간"},
        calm: {"tone":"ok","label":"한가함"},
        rest: {"tone":"off","label":"쉬는 중"},
        full: {"tone":"alarm","label":"붐빔"},
      },
      elements: {
        ground: {"template":"<svg viewBox=\"0 0 1040 900\" preserveAspectRatio=\"none\"><rect width=\"1040\" height=\"900\" fill=\"#bfe0a8\"/><path d=\"M-20 640C160 560 210 470 420 470S760 560 1060 420\" fill=\"none\" stroke=\"#f6edcf\" stroke-width=\"74\"/><path d=\"M470 940C450 760 480 600 470 470S560 230 600 -20\" fill=\"none\" stroke=\"#f6edcf\" stroke-width=\"58\"/><path d=\"M640 350c40-70 300-80 360-10s-40 90-170 84-220-20-190-74z\" fill=\"#8fd0e6\"/><path d=\"M700 340c70-30 170-28 230 0\" fill=\"none\" stroke=\"#fff\" stroke-opacity=\".6\" stroke-width=\"6\" stroke-linecap=\"round\"/><g fill=\"#6fb36a\"><circle cx=\"570\" cy=\"330\" r=\"30\"/><circle cx=\"596\" cy=\"362\" r=\"20\"/><circle cx=\"700\" cy=\"560\" r=\"30\"/><circle cx=\"742\" cy=\"572\" r=\"20\"/><circle cx=\"1000\" cy=\"560\" r=\"26\"/><circle cx=\"560\" cy=\"800\" r=\"34\"/><circle cx=\"590\" cy=\"838\" r=\"22\"/><circle cx=\"500\" cy=\"60\" r=\"28\"/><circle cx=\"24\" cy=\"308\" r=\"26\"/></g></svg>","style":"svg{display:block;width:100%;height:100%}","props":{}},
        place: {"template":"<article class=\"h-full px-6 py-5 flex flex-col justify-between rounded-[22px] border-b-[12px] border-tone bg-ink text-paper full:bg-tone full:text-ink\"><h2 class=\"font-display text-[38px] leading-none\">{{name}}</h2><b class=\"figure text-[116px] rest:text-tone\">{{n}}<em class=\"ml-1.5 not-italic text-[26px] opacity-70\">명</em></b><p class=\"flex justify-between text-2xl font-bold text-tone full:text-ink\">{{w}}<span class=\"text-paper full:text-ink\">{{note}}</span></p></article>","props":{"name":"string","w":"string","note":"string","n":"number"}},
        side: {"template":"<aside class=\"h-full px-11 py-12 flex flex-col bg-paper text-ink\"><h1 class=\"font-display text-[54px] leading-none\">{{name}}</h1><p class=\"mt-3 text-xl text-muted\">{{sub}}</p><b class=\"block mt-9 font-mono font-bold text-[190px] leading-[.8] tracking-tight text-accent\">{{v | grouped:0}}</b><p class=\"mt-5 mb-7 text-[22px] text-muted\">지금 안에 있는 사람</p><ul class=\"h-[216px] grid auto-rows-fr\">{{#rows}}<li class=\"grid grid-cols-[86px_1fr_auto] items-center border-t border-ink/25 text-[22px]\"><time class=\"figure text-[34px] text-accent\">{{t}}</time><b>{{what}}</b><span class=\"text-lg text-muted\">{{where}}</span></li>{{/rows}}</ul></aside>","props":{"name":"string","sub":"string","v":"number","rows":"list"}},
      },
      data: {
        now: {"from":"s","path":"/now","fields":{"name":{},"sub":{},"v":{},"next":{}}},
        zones: {"from":"s","path":"/zones","list":"/value","key":"id","fields":{"name":{},"w":{},"note":{},"n":{},"st":{"state":{"busy":"busy","calm":"calm","rest":"rest","full":"full"}}}},
        hours: {"from":"s","path":"/hours","list":"/value","fields":{"h":{},"v":{"unit":"명"}}},
      },
      parts: {
        ground: {"as":"element","element":"ground"},
        zones: {"as":"element","element":"place","each":"zones","bind":{"name":"name","w":"w","note":"note","n":"n"}},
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
        skin: {"display":"\"Barlow Condensed\", sans-serif","palette":{"paper":"#1f3fd1","ink":"#ffffff","muted":"#c3cdfb","rule":"#5a74e8","backdrop":"#1f3fd1","ok":"#ffffff","info":"#8fa3f7","alarm":"#ff5a36"},"frame":"flat","titles":"plain","looks":{"figure":"font-display font-bold leading-none","navy":"text-[#0b1440]"}},
      },
      statuses: {
        ready: {"tone":"ok","label":"대기"},
        out: {"tone":"info","label":"순찰"},
        hot: {"tone":"alarm","label":"급함"},
        busy: {"tone":"alarm","label":"구조 중"},
        rest: {"tone":"off","label":"휴식"},
      },
      elements: {
        hero: {"template":"<section class=\"h-full flex flex-col text-ink\"><h1 class=\"text-4xl font-extrabold tracking-tight\">{{name}}</h1><p class=\"mt-2 text-[21px] text-muted\">{{sub}}</p><b class=\"mt-auto font-display font-bold text-[400px] leading-[.74] tracking-tighter\">{{v}}</b><h2 class=\"mt-8 text-[28px] font-bold\">{{label}}</h2></section>","props":{"name":"string","sub":"string","v":"string","label":"string"}},
        person: {"template":"<div class=\"relative h-full flex flex-col items-center text-center text-ink\"><i class=\"size-28 rounded-full grid place-items-center not-italic text-[44px] font-extrabold bg-tone navy rest:bg-transparent rest:text-muted rest:border-[3px] rest:border-dashed rest:border-info\">{{a}}</i><b class=\"mt-2.5 text-[23px]\">{{name}}</b><span class=\"text-lg text-muted\">{{w}}</span><em class=\"figure absolute top-0 left-1/2 ml-5 min-w-[42px] h-[42px] rounded-full grid place-items-center not-italic text-[28px] bg-[#0d1f7a] rest:hidden\">{{n}}</em></div>","props":{"a":"string","name":"string","w":"string","n":"number"}},
        waiting: {"template":"<section class=\"h-full px-10 py-11 flex flex-col bg-white navy\"><h2 class=\"mb-5 text-[26px] font-extrabold\">{{title}}</h2><ol class=\"flex-1 grid auto-rows-fr gap-3\">{{#rows}}<li class=\"pt-2 grid grid-cols-[132px_1fr] grid-rows-[1fr_1fr_10px] gap-x-4 hot:bg-tone hot:px-5 hot:pb-5\"><b class=\"figure row-span-2 self-center text-[100px] whitespace-nowrap\">{{m}}<small class=\"ml-1 text-[26px]\">분</small></b><strong class=\"self-end text-[26px]\">{{what}}</strong><span class=\"pt-1 text-xl opacity-70\">{{where}}</span><i class=\"col-span-2 bg-[#0b1440]/15\"><s class=\"block h-full bg-paper hot:bg-[#0b1440]\" style=\"width:calc(1% * {{pct}})\"></s></i></li>{{/rows}}</ol></section>","props":{"title":"string","rows":"list"}},
        figures: {"template":"<dl class=\"h-full grid grid-flow-col auto-cols-fr gap-8 text-ink\">{{#rows}}<div class=\"pt-4 border-t-[3px] border-ink\"><dd class=\"figure text-[88px] whitespace-nowrap\">{{value}}<em class=\"ml-1.5 not-italic text-[28px]\">{{unit}}</em></dd><dt class=\"mt-2.5 text-xl text-muted\">{{label}}</dt></div>{{/rows}}</dl>","props":{"rows":"list"}},
      },
      data: {
        now: {"from":"s","path":"/now","fields":{"name":{},"sub":{},"v":{},"label":{}}},
        crew: {"from":"s","path":"/crew","list":"/value","key":"id","fields":{"a":{},"name":{},"w":{},"n":{},"st":{"state":{"ready":"ready","out":"out","busy":"busy","rest":"rest"}}}},
        calls: {"from":"s","path":"/calls","fields":{"value":{"items":{"st":{"state":{"hot":"hot"}}}}}},
        figs: {"from":"s","path":"/figs","fields":{"value":{}}},
      },
      parts: {
        hero: {"as":"element","element":"hero","of":"now","bind":{"name":"name","sub":"sub","v":"v","label":"label"}},
        crew: {"as":"element","element":"person","each":"crew","bind":{"a":"a","name":"name","w":"w","n":"n"}},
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
        skin: {"font":"\"Jua Latin\", \"Jua\", sans-serif","palette":{"paper":"#ffffff","ink":"#20243a","muted":"#5f647c","rule":"#20243a","backdrop":"#fff3d6"},"frame":"block","radius":28},
      },
      statuses: {
        play: {"tone":"ok","label":"놀 수 있어요"},
        soon: {"tone":"info","label":"곧 시작"},
        rest: {"tone":"off","label":"쉬는 시간"},
      },
      elements: {
        masthead: {"template":"<header class=\"h-full flex items-center gap-[22px] text-ink\"><svg class=\"size-28\" viewBox=\"0 0 120 120\"><circle cx=\"60\" cy=\"60\" r=\"34\" fill=\"#ffc531\"/><g stroke=\"#ff6a3d\" stroke-width=\"12\" stroke-linecap=\"round\"><path d=\"M60 8v8M60 104v8M8 60h8M104 60h8M23 23l6 6M91 91l6 6M23 97l6-6M91 29l6-6\"/></g></svg><h1 class=\"text-[64px] leading-none\">{{name}}</h1><p class=\"flex-1 pt-4 text-[26px] text-muted\">{{sub}}</p><time class=\"px-8 pt-4 pb-3 rounded-full bg-ink text-[#fff3d6] text-[72px] leading-none\">{{time}}</time></header>","props":{"name":"string","sub":"string","time":"string"}},
        room: {"template":"<article class=\"relative h-full px-[30px] py-7 overflow-hidden flex flex-col justify-between rounded-[32px] bg-[var(--c)] text-paper rest:bg-[#d9d2c0] rest:text-[#7c7665]\" style=\"--c:{{color}}\"><i class=\"absolute -right-[60px] -top-[70px] size-60 rounded-full bg-paper/20\"></i><h2 class=\"text-4xl leading-none\">{{name}}</h2><p class=\"relative flex items-center justify-between\"><b class=\"font-normal text-[124px] leading-none\">{{n}}<em class=\"ml-2.5 not-italic text-[40px] opacity-85\">/ {{all}}</em></b><span class=\"px-4 py-2.5 rounded-full bg-paper text-ink text-2xl leading-none rest:bg-ink rest:text-paper\">{{word}}</span></p><div class=\"h-4 rounded-full bg-black/20\"><s class=\"block h-full rounded-full bg-paper\" style=\"width:calc(1% * {{pct}})\"></s></div></article>","props":{"name":"string","color":"string","word":"string","n":"number","all":"number","pct":"number"}},
        next: {"template":"<ol class=\"h-full grid grid-flow-col auto-cols-fr gap-3.5\">{{#rows}}<li class=\"px-6 flex flex-col justify-center gap-2 rounded-3xl leading-none {{#now}}bg-ink text-paper{{/now}}{{^now}}bg-paper text-ink{{/now}}\"><time class=\"text-2xl {{#now}}text-[#ffc531]{{/now}}{{^now}}text-muted{{/now}}\">{{t}}</time><b class=\"font-normal text-3xl\">{{what}}</b></li>{{/rows}}</ol>","props":{"rows":"list"}},
      },
      data: {
        now: {"from":"s","path":"/now","fields":{"name":{},"sub":{},"time":{}}},
        rooms: {"from":"s","path":"/rooms","list":"/value","key":"id","fields":{"name":{},"color":{},"n":{},"all":{},"pct":{},"st":{"state":{"play":"play","soon":"soon","rest":"rest"}}}},
        day: {"from":"s","path":"/day","fields":{"value":{}}},
      },
      parts: {
        mast: {"as":"element","element":"masthead","of":"now","bind":{"name":"name","sub":"sub","time":"time"}},
        rooms: {"as":"element","element":"room","each":"rooms","bind":{"name":"name","color":"color","word":"st","n":"n","all":"all","pct":"pct"}},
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
