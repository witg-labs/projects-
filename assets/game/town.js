(function () {
  'use strict';

  var COLS = 24;
  var ROWS = 18;
  var VIEW_COLS = 12;
  var VIEW_ROWS = 9;
  var TILE = 64;
  var STEP_MS = 165;
  var CAST_MS = 650;
  var BITE_MS = 1350;
  var DEAD_ZONE = 0.20;

  var canvas = document.getElementById('town-canvas');
  if (!canvas) return;
  var ctx = canvas.getContext('2d');
  if (!ctx) return;

  var zoneChip = document.getElementById('zone-chip');
  var catchChip = document.getElementById('catch-chip');
  var actionHint = document.getElementById('action-hint');
  var zoneToast = document.getElementById('zone-toast');

  var dialogEl = document.getElementById('rpg-dialog');
  var speakerEl = document.getElementById('rpg-speaker');
  var pageEl = document.getElementById('rpg-page');
  var dialogTextEl = document.getElementById('rpg-text');
  var dialogLinksEl = document.getElementById('rpg-links');
  var dlgNextBtn = document.getElementById('rpg-next');
  var dlgCloseBtn = document.getElementById('rpg-close');

  var stickEl = document.getElementById('town-stick');
  var knobEl = document.getElementById('town-knob');
  var btnA = document.getElementById('btn-a');
  var btnB = document.getElementById('btn-b');

  // --- Load Sprites ---
  var ASSET_NAMES = [
    'grass', 'grass_tufts', 'path_straight', 'path_corner', 'flowers',
    'water', 'shoreline', 'fence', 'mailbox', 'signpost',
    'tree_round', 'tree_apple', 'house', 'house_wide', 'lab',
    'hero_sheet', 'npcs_sheet'
  ];
  var sprites = {};
  var loadedCount = 0;

  ASSET_NAMES.forEach(function (name) {
    var img = new Image();
    img.onload = function () {
      loadedCount += 1;
    };
    img.src = 'assets/game/' + name + '.png';
    sprites[name] = img;
  });

  // --- World Data ---
  var BUILDINGS = [
    {
      id: 'genotype_scout',
      name: 'Genotype Scout',
      sprite: 'house',
      x: 3, y: 2, w: 3, h: 2,
      doorX: 3, doorY: 3,
      signX: 5, signY: 4,
      url: 'https://scout.writteninthegenome.blog',
      desc: 'Free, privacy-first analysis for your raw DNA file, running 100% in your browser.'
    },
    {
      id: 'haplotype_scout',
      name: 'Haplotype Scout',
      sprite: 'house_wide',
      x: 16, y: 2, w: 3, h: 2,
      doorX: 16, doorY: 3,
      signX: 18, signY: 4,
      url: 'https://haplotype.writteninthegenome.blog',
      desc: 'Maternal and paternal haplogroup analysis for raw DNA files, right in your browser.'
    },
    {
      id: 'superkit',
      name: 'DNA SuperKit Builder',
      sprite: 'house_wide',
      x: 3, y: 7, w: 3, h: 2,
      doorX: 3, doorY: 8,
      signX: 5, signY: 9,
      url: 'https://merge.writteninthegenome.blog',
      desc: 'Combine raw DNA files from multiple testing companies into one merged superkit.'
    },
    {
      id: 'phaser',
      name: 'Chromosome Phaser Studio',
      sprite: 'house',
      x: 10, y: 7, w: 3, h: 2,
      doorX: 10, doorY: 8,
      signX: 12, signY: 9,
      url: 'https://phaser.writteninthegenome.blog',
      desc: 'Separate your raw DNA file into maternal and paternal copies for segment matching.'
    },
    {
      id: 'ged_scout',
      name: 'GED Scout',
      sprite: 'house_wide',
      x: 17, y: 7, w: 3, h: 2,
      doorX: 17, doorY: 8,
      signX: 19, signY: 9,
      url: 'https://projects.writteninthegenome.blog',
      desc: 'A companion genealogy tool in development. It has no public deployment of its own yet.'
    },
    {
      id: 'archive_lab',
      name: 'Archive Lab: Family Archive',
      sprite: 'lab',
      x: 11, y: 12, w: 5, h: 2,
      doorX: 13, doorY: 13,
      signX: 15, signY: 14,
      url: 'https://familyarchive.writteninthegenome.blog',
      blogUrl: 'https://writteninthegenome.blog',
      desc: 'The Tidewater Creole Family Archive and evidence-first genealogy research lab.'
    }
  ];

  var MAILBOX = {
    x: 6, y: 3,
    speaker: 'Mailbox',
    lines: [
      'Written In The Genome Newsletter: dispatches from Jequan Davis on African American genealogy, DNA methods, and new browser tools.',
      'Use the Subscribe link below to read and subscribe on the blog.'
    ],
    links: [
      { label: 'Subscribe', url: 'https://writteninthegenome.blog', secondary: false }
    ]
  };

  var NPCS = [
    {
      id: 'mara',
      name: 'Elder Mara',
      row: 0,
      x: 9, y: 6,
      dir: 'down',
      lines: [
        'Welcome to the genome town. Every house along these paths holds a tool built by Jequan Davis.',
        'Jequan grew up in Delaware and now lives in Charlotte, working as a software engineer and bioinformatics developer.',
        'He runs Written In The Genome, exploring African American genealogy and family history through genomic analysis.'
      ]
    },
    {
      id: 'cole',
      name: 'Neighbor Cole',
      row: 1,
      x: 7, y: 12,
      dir: 'left',
      lines: [
        'Good day for the pond. Stand on the bank facing the water and press A to cast a line.',
        'Wait for the ! cue above your head, then press A before the fish slips away. Press B anytime to reel in early.',
        'Jequan put this pond here as a quiet spot between DNA builds. Even a developer from Delaware needs a break in Charlotte.'
      ]
    },
    {
      id: 'june',
      name: 'Neighbor June',
      row: 2,
      x: 14, y: 6,
      dir: 'down',
      lines: [
        'Jequan builds DNA ancestry tools that run right inside your browser, keeping your raw files on your own device.',
        'Step up to any sign or door and press A to inspect a project, or tap a building on the map to walk straight there.',
        'Be sure to visit the Archive Lab down south for his family archive and Written In The Genome blog.'
      ]
    },
    {
      id: 'pip',
      name: 'Kid Pip',
      row: 3,
      x: 18, y: 14,
      dir: 'left',
      lines: [
        'Did you spot the mailbox beside Genotype Scout? Press A on it if you want the Written In The Genome newsletter.',
        'Jequan uses genomic analysis and archival records together to trace family lines across generations.',
        'Folks say a rare Golden Koi swims in that pond, though I mostly watch people pull up minnows and old boots.'
      ]
    }
  ];

  // Weighted fishing table
  var FISH_TABLE = [
    { name: 'Minnow', weight: 32, counts: true, note: 'A lively little pond minnow.' },
    { name: 'Bluegill', weight: 28, counts: true, note: 'Bright fins flashing in the sun.' },
    { name: 'Creek Catfish', weight: 18, counts: true, note: 'Whiskers twitching from the muddy bottom.' },
    { name: 'Largemouth Bass', weight: 12, counts: true, note: 'A solid fight on a light line.' },
    { name: 'Old Boot', weight: 7, counts: false, note: 'Waterlogged leather. Does not count toward your catch total.' },
    { name: 'Golden Koi', weight: 3, counts: true, note: 'Rare catch! Bright gold scales shimmering in the afternoon light.' }
  ];

  // Build lookup grid
  // Ground types: 'grass', 'tuft', 'flowers', 'path', 'water'
  var ground = [];
  var blocked = [];
  var trees = [];
  var fences = [];
  var signs = [];
  var doorMap = {};
  var buildingFootprint = {};
  var signMap = {};
  var npcMap = {};

  function key(x, y) {
    return x + ',' + y;
  }

  for (var y = 0; y < ROWS; y++) {
    ground[y] = [];
    blocked[y] = [];
    for (var x = 0; x < COLS; x++) {
      // Deterministic tuft sprinkling
      var hash = (x * 37 + y * 17) % 11;
      ground[y][x] = hash < 3 ? 'tuft' : 'grass';
      blocked[y][x] = false;
    }
  }

  function addTree(x, y, apple) {
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return;
    trees.push({ x: x, y: y, sprite: apple ? 'tree_apple' : 'tree_round' });
    blocked[y][x] = true;
  }

  // Border trees
  for (var tx = 0; tx < COLS; tx++) {
    addTree(tx, 0, tx % 4 === 1);
    addTree(tx, ROWS - 1, tx % 5 === 2);
  }
  for (var ty = 1; ty < ROWS - 1; ty++) {
    addTree(0, ty, ty % 3 === 0);
    addTree(COLS - 1, ty, ty % 4 === 2);
  }

  // Extra interior grove & corner trees
  addTree(1, 1, false);
  addTree(22, 1, true);
  addTree(1, 16, true);
  addTree(22, 16, false);
  addTree(10, 2, false);
  addTree(13, 2, true);
  addTree(21, 12, false);
  addTree(21, 15, true);

  // Dirt paths
  function paintPath(x1, y1, x2, y2) {
    var sx = Math.min(x1, x2), ex = Math.max(x1, x2);
    var sy = Math.min(y1, y2), ey = Math.max(y1, y2);
    for (var py = sy; py <= ey; py++) {
      for (var px = sx; px <= ex; px++) {
        ground[py][px] = 'path';
      }
    }
  }

  // North main path & spurs
  paintPath(3, 5, 18, 5);
  paintPath(3, 4, 3, 5);
  paintPath(6, 4, 6, 5);
  paintPath(16, 4, 16, 5);

  // Central path & spurs
  paintPath(3, 10, 19, 10);
  paintPath(3, 9, 3, 10);
  paintPath(10, 9, 10, 10);
  paintPath(17, 9, 17, 10);

  // Vertical connectors
  paintPath(8, 5, 8, 15);
  paintPath(15, 5, 15, 10);

  // South path & pond / lab spurs
  paintPath(7, 14, 8, 14);
  paintPath(8, 15, 16, 15);
  paintPath(13, 14, 13, 15);

  // Pond in southwest (x: 2..5, y: 13..15)
  for (var wy = 13; wy <= 15; wy++) {
    for (var wx = 2; wx <= 5; wx++) {
      ground[wy][wx] = 'water';
      blocked[wy][wx] = true;
    }
  }

  // Flower patches (walkable)
  var flowerCoords = [
    [11, 3], [12, 3], [4, 4], [17, 4],
    [4, 9], [11, 9], [18, 9],
    [2, 11], [3, 11], [4, 11],
    [17, 13], [18, 13], [19, 13], [19, 14]
  ];
  flowerCoords.forEach(function (c) {
    ground[c[1]][c[0]] = 'flowers';
  });

  // Fences
  var fenceCoords = [
    [2, 4], [7, 4], [9, 4], [10, 4], [13, 4], [14, 4],
    [15, 4], [19, 4], [10, 14], [11, 14], [17, 12], [18, 12]
  ];
  fenceCoords.forEach(function (c) {
    fences.push({ x: c[0], y: c[1] });
    blocked[c[1]][c[0]] = true;
  });

  // Register Buildings, Doors, Signs
  BUILDINGS.forEach(function (b) {
    for (var by = b.y; by < b.y + b.h; by++) {
      for (var bx = b.x; bx < b.x + b.w; bx++) {
        blocked[by][bx] = true;
        buildingFootprint[key(bx, by)] = b;
      }
    }
    doorMap[key(b.doorX, b.doorY)] = b;
    var signObj = { x: b.signX, y: b.signY, building: b };
    signs.push(signObj);
    signMap[key(b.signX, b.signY)] = signObj;
    blocked[b.signY][b.signX] = true;
  });

  // Mailbox
  blocked[MAILBOX.y][MAILBOX.x] = true;

  // NPCs
  NPCS.forEach(function (npc) {
    blocked[npc.y][npc.x] = true;
    npcMap[key(npc.x, npc.y)] = npc;
  });

  // --- Hero & Camera State ---
  var DIR_VEC = {
    down: { dx: 0, dy: 1, row: 0 },
    up: { dx: 0, dy: -1, row: 1 },
    left: { dx: -1, dy: 0, row: 2 },
    right: { dx: 1, dy: 0, row: 3 }
  };

  var hero = {
    tx: 9,
    ty: 10,
    dir: 'down',
    moving: false,
    fromX: 9,
    fromY: 10,
    toX: 9,
    toY: 10,
    stepElapsed: 0,
    stepToggle: 0
  };

  // --- Zone System ---
  function getZone(x, y) {
    if (y <= 6 && x <= 11) return 'Northwest Houses';
    if (y <= 6 && x >= 12) return 'Northeast Houses';
    if (y >= 11 && x <= 8) return 'Pondside';
    if (y >= 11 && x >= 9) return 'Archive Lab';
    return 'Town Square';
  }

  var currentZone = getZone(hero.tx, hero.ty);
  var visitedZones = {};
  visitedZones[currentZone] = true;
  var toastTimer = null;

  function showZoneToast(name) {
    if (!zoneToast) return;
    zoneToast.textContent = name;
    zoneToast.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      zoneToast.classList.remove('show');
    }, 2400);
  }

  function updateZone(x, y) {
    var z = getZone(x, y);
    if (z !== currentZone) {
      currentZone = z;
      if (zoneChip) zoneChip.textContent = z;
      if (!visitedZones[z]) {
        visitedZones[z] = true;
        showZoneToast(z);
      }
    }
  }
  if (zoneChip) zoneChip.textContent = currentZone;

  // --- Dialog State ---
  var dialog = {
    open: false,
    speaker: '',
    lines: [],
    links: [],
    pageIndex: 0,
    charIndex: 0,
    typeAccum: 0
  };

  function openDialog(speaker, lines, links) {
    clearPath();
    dialog.open = true;
    dialog.speaker = speaker;
    dialog.lines = lines && lines.length ? lines : [''];
    dialog.links = links || [];
    dialog.pageIndex = 0;
    dialog.charIndex = 0;
    dialog.typeAccum = 0;

    speakerEl.textContent = speaker;
    renderDialogLinks();
    renderDialogText();
    dialogEl.classList.add('open');
  }

  function closeDialog() {
    if (!dialog.open) return;
    dialog.open = false;
    dialogEl.classList.remove('open');
  }

  function renderDialogLinks() {
    dialogLinksEl.innerHTML = '';
    dialog.links.forEach(function (lnk) {
      var a = document.createElement('a');
      a.className = 'rpg-link' + (lnk.secondary ? ' secondary' : '');
      a.href = lnk.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = lnk.label + ' ->';
      dialogLinksEl.appendChild(a);
    });
  }

  function renderDialogText() {
    var full = dialog.lines[dialog.pageIndex] || '';
    dialogTextEl.textContent = full.slice(0, dialog.charIndex);
    pageEl.textContent = (dialog.pageIndex + 1) + '/' + dialog.lines.length;
    var atEnd = dialog.pageIndex >= dialog.lines.length - 1 && dialog.charIndex >= full.length;
    dlgNextBtn.textContent = atEnd ? 'Done (A)' : 'Next (A)';
  }

  function advanceDialog() {
    if (!dialog.open) return;
    var full = dialog.lines[dialog.pageIndex] || '';
    if (dialog.charIndex < full.length) {
      dialog.charIndex = full.length;
      renderDialogText();
      return;
    }
    if (dialog.pageIndex < dialog.lines.length - 1) {
      dialog.pageIndex += 1;
      dialog.charIndex = 0;
      dialog.typeAccum = 0;
      renderDialogText();
      return;
    }
    closeDialog();
  }

  dlgNextBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    advanceDialog();
  });

  dlgCloseBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    closeDialog();
  });

  dialogEl.addEventListener('click', function (e) {
    if (e.target.closest('a') || e.target.closest('button')) return;
    advanceDialog();
  });

  // --- Fishing State ---
  var catchCount = 0;
  var fishing = {
    state: 'idle', // 'idle' | 'casting' | 'waiting' | 'bite'
    elapsed: 0,
    waitDuration: 3000,
    waterX: 0,
    waterY: 0
  };

  function rollFish() {
    var total = 0;
    for (var i = 0; i < FISH_TABLE.length; i++) total += FISH_TABLE[i].weight;
    var r = Math.random() * total;
    for (var j = 0; j < FISH_TABLE.length; j++) {
      r -= FISH_TABLE[j].weight;
      if (r <= 0) return FISH_TABLE[j];
    }
    return FISH_TABLE[0];
  }

  function startFishing(wx, wy) {
    clearPath();
    fishing.state = 'casting';
    fishing.elapsed = 0;
    fishing.waitDuration = 2200 + Math.random() * 3800;
    fishing.waterX = wx;
    fishing.waterY = wy;
  }

  function cancelFishing() {
    fishing.state = 'idle';
    fishing.elapsed = 0;
  }

  function handleFishingA() {
    if (fishing.state === 'waiting') {
      cancelFishing();
      openDialog('Fishing', ['You reeled in before the bite and scared the fish off.']);
      return true;
    }
    if (fishing.state === 'bite') {
      var item = rollFish();
      cancelFishing();
      if (item.counts) {
        catchCount += 1;
        if (catchChip) catchChip.textContent = 'Catches: ' + catchCount;
        openDialog('Catch!', [
          'You reeled in a ' + item.name + '! ' + item.note + ' Session catches: ' + catchCount + '.'
        ]);
      } else {
        openDialog('Catch!', [
          'You hauled up an ' + item.name + '. ' + item.note + ' Session catches: ' + catchCount + '.'
        ]);
      }
      return true;
    }
    return fishing.state !== 'idle';
  }

  // --- Interactions ---
  function isWalkable(x, y) {
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return false;
    return !blocked[y][x];
  }

  function getBuildingLinks(b) {
    var links = [{ label: 'Enter ' + b.name.split(':')[0], url: b.url, secondary: false }];
    if (b.blogUrl) {
      links.push({ label: 'Blog', url: b.blogUrl, secondary: true });
    }
    return links;
  }

  function openBuildingDialog(b, fromSign) {
    var lines = [b.desc];
    if (fromSign) {
      openDialog(b.name + ' Sign', lines, getBuildingLinks(b));
    } else {
      openDialog(b.name, lines, getBuildingLinks(b));
    }
  }

  function faceTile(tx, ty) {
    var dx = tx - hero.tx;
    var dy = ty - hero.ty;
    if (Math.abs(dx) >= Math.abs(dy)) {
      if (dx > 0) hero.dir = 'right';
      else if (dx < 0) hero.dir = 'left';
    } else {
      if (dy > 0) hero.dir = 'down';
      else if (dy < 0) hero.dir = 'up';
    }
  }

  function inspectTarget(tx, ty) {
    var k = key(tx, ty);
    if (doorMap[k]) {
      return { kind: 'door', label: 'Enter ' + doorMap[k].name.split(':')[0], target: doorMap[k] };
    }
    if (signMap[k]) {
      return { kind: 'sign', label: 'Read ' + signMap[k].building.name.split(':')[0] + ' Sign', target: signMap[k].building };
    }
    if (tx === MAILBOX.x && ty === MAILBOX.y) {
      return { kind: 'mailbox', label: 'Check Mailbox', target: MAILBOX };
    }
    if (npcMap[k]) {
      return { kind: 'npc', label: 'Talk to ' + npcMap[k].name, target: npcMap[k] };
    }
    if (tx >= 0 && ty >= 0 && tx < COLS && ty < ROWS && ground[ty][tx] === 'water') {
      return { kind: 'water', label: 'Cast Line', x: tx, y: ty };
    }
    return null;
  }

  function interactAt(tx, ty) {
    var info = inspectTarget(tx, ty);
    if (!info) return false;
    if (info.kind === 'door') {
      openBuildingDialog(info.target, false);
      return true;
    }
    if (info.kind === 'sign') {
      openBuildingDialog(info.target, true);
      return true;
    }
    if (info.kind === 'mailbox') {
      openDialog(MAILBOX.speaker, MAILBOX.lines, MAILBOX.links);
      return true;
    }
    if (info.kind === 'npc') {
      var npc = info.target;
      // Turn NPC toward hero (npcs_sheet has front/left/right)
      if (hero.tx < npc.x) npc.dir = 'left';
      else if (hero.tx > npc.x) npc.dir = 'right';
      else npc.dir = 'down';
      openDialog(npc.name, npc.lines);
      return true;
    }
    if (info.kind === 'water') {
      startFishing(info.x, info.y);
      return true;
    }
    return false;
  }

  function pressA() {
    if (dialog.open) {
      advanceDialog();
      return;
    }
    if (fishing.state !== 'idle') {
      handleFishingA();
      return;
    }
    if (hero.moving) return;
    var v = DIR_VEC[hero.dir];
    interactAt(hero.tx + v.dx, hero.ty + v.dy);
  }

  function pressB() {
    if (dialog.open) {
      closeDialog();
      return;
    }
    if (fishing.state !== 'idle') {
      cancelFishing();
      return;
    }
    clearPath();
  }

  // --- BFS Pathfinding ---
  var pathQueue = [];
  var pendingInteract = null;
  var pathGoal = null;

  function clearPath() {
    pathQueue = [];
    pendingInteract = null;
    pathGoal = null;
  }

  function findPath(sx, sy, goalCheck) {
    var queue = [[sx, sy]];
    var visited = {};
    var parent = {};
    var sk = key(sx, sy);
    visited[sk] = true;

    var dirs = [
      { dx: 0, dy: -1, dir: 'up' },
      { dx: 0, dy: 1, dir: 'down' },
      { dx: -1, dy: 0, dir: 'left' },
      { dx: 1, dy: 0, dir: 'right' }
    ];

    var head = 0;
    while (head < queue.length) {
      var cur = queue[head++];
      var cx = cur[0], cy = cur[1];
      if (goalCheck(cx, cy)) {
        var steps = [];
        var trace = key(cx, cy);
        while (trace !== sk) {
          var p = parent[trace];
          steps.push({ x: p.nx, y: p.ny, dir: p.dir });
          trace = p.prev;
        }
        steps.reverse();
        return { steps: steps, destX: cx, destY: cy };
      }
      for (var i = 0; i < dirs.length; i++) {
        var nx = cx + dirs[i].dx;
        var ny = cy + dirs[i].dy;
        var nk = key(nx, ny);
        if (!visited[nk] && isWalkable(nx, ny)) {
          visited[nk] = true;
          parent[nk] = { prev: key(cx, cy), nx: nx, ny: ny, dir: dirs[i].dir };
          queue.push([nx, ny]);
        }
      }
    }
    return null;
  }

  function handleCanvasTileSelect(gx, gy) {
    if (dialog.open || fishing.state !== 'idle') return;
    var startX = hero.moving ? hero.toX : hero.tx;
    var startY = hero.moving ? hero.toY : hero.ty;
    var k = key(gx, gy);

    // Check if user tapped a building or door -> walk to doorstep and interact
    var bldg = doorMap[k] || buildingFootprint[k];
    if (bldg) {
      var dx = bldg.doorX, dy = bldg.doorY + 1;
      if (!hero.moving && hero.tx === dx && hero.ty === dy) {
        hero.dir = 'up';
        interactAt(bldg.doorX, bldg.doorY);
        return;
      }
      var resB = findPath(startX, startY, function (x, y) { return x === dx && y === dy; });
      if (resB) {
        pathQueue = resB.steps;
        pathGoal = { x: dx, y: dy };
        pendingInteract = { x: bldg.doorX, y: bldg.doorY };
      }
      return;
    }

    // Check if user tapped an adjacent-interactable object (NPC, sign, mailbox, pond water)
    var interactable = npcMap[k] || signMap[k] || (gx === MAILBOX.x && gy === MAILBOX.y) || ground[gy][gx] === 'water';
    if (interactable) {
      var manhattan = Math.abs(hero.tx - gx) + Math.abs(hero.ty - gy);
      if (!hero.moving && manhattan === 1) {
        faceTile(gx, gy);
        interactAt(gx, gy);
        return;
      }
      var resI = findPath(startX, startY, function (x, y) {
        return Math.abs(x - gx) + Math.abs(y - gy) === 1;
      });
      if (resI) {
        pathQueue = resI.steps;
        pathGoal = { x: resI.destX, y: resI.destY };
        pendingInteract = { x: gx, y: gy };
      }
      return;
    }

    // Normal walkable tile
    if (isWalkable(gx, gy)) {
      if (startX === gx && startY === gy && !hero.moving) {
        clearPath();
        return;
      }
      var resW = findPath(startX, startY, function (x, y) { return x === gx && y === gy; });
      if (resW) {
        pathQueue = resW.steps;
        pathGoal = { x: gx, y: gy };
        pendingInteract = null;
      }
    }
  }

  // --- Input Handling (Keyboard, Canvas Tap/Drag, Analog Stick, A/B) ---
  var heldDirs = [];
  var stickDir = null;

  var KEY_DIR = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right'
  };

  function getActiveManualDir() {
    if (stickDir) return stickDir;
    if (heldDirs.length > 0) return heldDirs[heldDirs.length - 1];
    return null;
  }

  function isGameInView() {
    var rect = canvas.getBoundingClientRect();
    return rect.bottom > 40 && rect.top < window.innerHeight;
  }

  window.addEventListener('keydown', function (e) {
    var code = e.code;
    var activeTag = document.activeElement ? document.activeElement.tagName : '';

    if (KEY_DIR[code]) {
      if (code.indexOf('Arrow') === 0 && isGameInView()) {
        e.preventDefault();
      }
      var dir = KEY_DIR[code];
      if (heldDirs.indexOf(dir) === -1) heldDirs.push(dir);
      clearPath();
      return;
    }

    if (code === 'KeyZ' || code === 'Space' || code === 'Enter') {
      if (code === 'Enter' && activeTag === 'A') return;
      if (code === 'Space' && activeTag === 'A') return;
      if (isGameInView() || dialog.open || fishing.state !== 'idle') {
        e.preventDefault();
        pressA();
      }
      return;
    }

    if (code === 'KeyX' || code === 'Escape' || code === 'Backspace') {
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;
      if (isGameInView() || dialog.open || fishing.state !== 'idle') {
        e.preventDefault();
        pressB();
      }
    }
  });

  window.addEventListener('keyup', function (e) {
    var dir = KEY_DIR[e.code];
    if (dir) {
      heldDirs = heldDirs.filter(function (d) { return d !== dir; });
    }
  });

  window.addEventListener('blur', function () {
    heldDirs = [];
    stickDir = null;
    resetKnob();
  });

  // Canvas pointer tap / drag
  var canvasDragging = false;
  var lastCanvasTileKey = null;

  function clientToTile(clientX, clientY) {
    var rect = canvas.getBoundingClientRect();
    var cam = getCameraPos();
    var u = (clientX - rect.left) / rect.width;
    var v = (clientY - rect.top) / rect.height;
    var gx = Math.max(0, Math.min(COLS - 1, Math.floor(u * VIEW_COLS + cam.x)));
    var gy = Math.max(0, Math.min(ROWS - 1, Math.floor(v * VIEW_ROWS + cam.y)));
    return { x: gx, y: gy };
  }

  canvas.addEventListener('pointerdown', function (e) {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    canvasDragging = true;
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    var t = clientToTile(e.clientX, e.clientY);
    lastCanvasTileKey = key(t.x, t.y);
    handleCanvasTileSelect(t.x, t.y);
  });

  canvas.addEventListener('pointermove', function (e) {
    if (!canvasDragging) return;
    var t = clientToTile(e.clientX, e.clientY);
    var tk = key(t.x, t.y);
    if (tk !== lastCanvasTileKey) {
      lastCanvasTileKey = tk;
      handleCanvasTileSelect(t.x, t.y);
    }
  });

  function stopCanvasDrag(e) {
    if (!canvasDragging) return;
    canvasDragging = false;
    lastCanvasTileKey = null;
    try { canvas.releasePointerCapture(e.pointerId); } catch (_) {}
  }

  canvas.addEventListener('pointerup', stopCanvasDrag);
  canvas.addEventListener('pointercancel', stopCanvasDrag);

  // Analog stick (pointer capture, 20% dead zone, quantised 4-way)
  var stickPointerId = null;

  function resetKnob() {
    if (knobEl) knobEl.style.transform = 'translate(0px, 0px)';
    if (stickEl) stickEl.classList.remove('active');
  }

  function updateStickFromPointer(clientX, clientY) {
    var rect = stickEl.getBoundingClientRect();
    var cx = rect.left + rect.width / 2;
    var cy = rect.top + rect.height / 2;
    var maxR = rect.width * 0.34;
    var dx = clientX - cx;
    var dy = clientY - cy;
    var dist = Math.hypot(dx, dy);

    var clampedDist = Math.min(dist, maxR);
    var angle = Math.atan2(dy, dx);
    var kx = dist > 0 ? Math.cos(angle) * clampedDist : 0;
    var ky = dist > 0 ? Math.sin(angle) * clampedDist : 0;
    knobEl.style.transform = 'translate(' + kx.toFixed(1) + 'px, ' + ky.toFixed(1) + 'px)';

    if (dist / maxR < DEAD_ZONE) {
      stickDir = null;
      return;
    }

    if (Math.abs(dx) >= Math.abs(dy)) {
      stickDir = dx > 0 ? 'right' : 'left';
    } else {
      stickDir = dy > 0 ? 'down' : 'up';
    }
    clearPath();
  }

  if (stickEl) {
    stickEl.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      stickPointerId = e.pointerId;
      stickEl.classList.add('active');
      try { stickEl.setPointerCapture(e.pointerId); } catch (_) {}
      updateStickFromPointer(e.clientX, e.clientY);
    });

    stickEl.addEventListener('pointermove', function (e) {
      if (e.pointerId !== stickPointerId) return;
      e.preventDefault();
      updateStickFromPointer(e.clientX, e.clientY);
    });

    var releaseStick = function (e) {
      if (e.pointerId !== stickPointerId) return;
      stickPointerId = null;
      stickDir = null;
      resetKnob();
      try { stickEl.releasePointerCapture(e.pointerId); } catch (_) {}
    };

    stickEl.addEventListener('pointerup', releaseStick);
    stickEl.addEventListener('pointercancel', releaseStick);
  }

  function bindPadButton(btn, handler) {
    if (!btn) return;
    btn.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      btn.classList.add('pressed');
      handler();
    });
    var clear = function () { btn.classList.remove('pressed'); };
    btn.addEventListener('pointerup', clear);
    btn.addEventListener('pointercancel', clear);
    btn.addEventListener('pointerleave', clear);
  }

  bindPadButton(btnA, pressA);
  bindPadButton(btnB, pressB);

  // --- Movement & Step Simulation ---
  function startStep(dir) {
    hero.dir = dir;
    var v = DIR_VEC[dir];
    var nx = hero.tx + v.dx;
    var ny = hero.ty + v.dy;
    if (!isWalkable(nx, ny)) {
      return false;
    }
    hero.moving = true;
    hero.fromX = hero.tx;
    hero.fromY = hero.ty;
    hero.toX = nx;
    hero.toY = ny;
    hero.stepElapsed = 0;
    hero.stepToggle = (hero.stepToggle + 1) % 2;
    return true;
  }

  function updateActionHint() {
    if (!actionHint) return;
    if (dialog.open || hero.moving) {
      actionHint.classList.remove('show');
      return;
    }
    if (fishing.state === 'waiting') {
      actionHint.textContent = 'Wait for bite... (B: Cancel)';
      actionHint.classList.add('show');
      return;
    }
    if (fishing.state === 'bite') {
      actionHint.textContent = 'A: Reel in!';
      actionHint.classList.add('show');
      return;
    }
    if (fishing.state === 'casting') {
      actionHint.textContent = 'Casting...';
      actionHint.classList.add('show');
      return;
    }
    var v = DIR_VEC[hero.dir];
    var target = inspectTarget(hero.tx + v.dx, hero.ty + v.dy);
    if (target) {
      actionHint.textContent = 'A: ' + target.label;
      actionHint.classList.add('show');
    } else {
      actionHint.classList.remove('show');
    }
  }

  function update(dt) {
    // Dialog typewriter
    if (dialog.open) {
      var full = dialog.lines[dialog.pageIndex] || '';
      if (dialog.charIndex < full.length) {
        dialog.typeAccum += dt;
        var charsToAdd = Math.floor(dialog.typeAccum / 24);
        if (charsToAdd > 0) {
          dialog.typeAccum -= charsToAdd * 24;
          dialog.charIndex = Math.min(full.length, dialog.charIndex + charsToAdd);
          renderDialogText();
        }
      }
      updateActionHint();
      return;
    }

    // Fishing simulation
    if (fishing.state !== 'idle') {
      fishing.elapsed += dt;
      if (fishing.state === 'casting' && fishing.elapsed >= CAST_MS) {
        fishing.state = 'waiting';
        fishing.elapsed = 0;
      } else if (fishing.state === 'waiting' && fishing.elapsed >= fishing.waitDuration) {
        fishing.state = 'bite';
        fishing.elapsed = 0;
      } else if (fishing.state === 'bite' && fishing.elapsed >= BITE_MS) {
        cancelFishing();
        openDialog('Fishing', ['The fish got away!']);
      }
      updateActionHint();
      return;
    }

    // Hero step movement (165ms exact grid snap)
    if (hero.moving) {
      hero.stepElapsed += dt;
      if (hero.stepElapsed >= STEP_MS) {
        hero.tx = hero.toX;
        hero.ty = hero.toY;
        hero.fromX = hero.tx;
        hero.fromY = hero.ty;
        hero.moving = false;
        hero.stepElapsed = 0;
        updateZone(hero.tx, hero.ty);

        if (pathQueue.length === 0 && pendingInteract) {
          var target = pendingInteract;
          pendingInteract = null;
          pathGoal = null;
          faceTile(target.x, target.y);
          interactAt(target.x, target.y);
          updateActionHint();
          return;
        }
        if (pathQueue.length === 0) {
          pathGoal = null;
        }
      }
    }

    if (!hero.moving) {
      var manualDir = getActiveManualDir();
      if (manualDir) {
        clearPath();
        startStep(manualDir);
      } else if (pathQueue.length > 0) {
        var next = pathQueue.shift();
        if (!startStep(next.dir)) {
          clearPath();
        }
      }
    }

    updateActionHint();
  }

  // --- Camera ---
  function getHeroVisualPos() {
    if (!hero.moving) return { x: hero.tx, y: hero.ty };
    var t = Math.min(1, hero.stepElapsed / STEP_MS);
    return {
      x: hero.fromX + (hero.toX - hero.fromX) * t,
      y: hero.fromY + (hero.toY - hero.fromY) * t
    };
  }

  function getCameraPos() {
    var hv = getHeroVisualPos();
    var cx = Math.max(0, Math.min(COLS - VIEW_COLS, hv.x - (VIEW_COLS - 1) / 2));
    var cy = Math.max(0, Math.min(ROWS - VIEW_ROWS, hv.y - (VIEW_ROWS - 1) / 2));
    return { x: cx, y: cy };
  }

  // --- Rendering ---
  function drawRotatedTile(img, sx, sy, deg) {
    if (!img || !img.complete || !img.naturalWidth) return;
    if (!deg) {
      ctx.drawImage(img, sx, sy, TILE, TILE);
      return;
    }
    ctx.save();
    ctx.translate(sx + TILE / 2, sy + TILE / 2);
    ctx.rotate((deg * Math.PI) / 180);
    ctx.drawImage(img, -TILE / 2, -TILE / 2, TILE, TILE);
    ctx.restore();
  }

  function isPathAt(x, y) {
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return false;
    return ground[y][x] === 'path';
  }

  function drawPathTile(x, y, sx, sy) {
    drawRotatedTile(sprites.grass, sx, sy, 0);
    var n = isPathAt(x, y - 1);
    var e = isPathAt(x + 1, y);
    var s = isPathAt(x, y + 1);
    var w = isPathAt(x - 1, y);
    var count = (n ? 1 : 0) + (e ? 1 : 0) + (s ? 1 : 0) + (w ? 1 : 0);

    // L-corner tiles: path_corner connects W + S at 0deg
    if (count === 2 && !(n && s) && !(e && w)) {
      var angle = 0;
      if (w && s) angle = 0;
      else if (n && w) angle = 90;
      else if (n && e) angle = 180;
      else if (e && s) angle = 270;
      drawRotatedTile(sprites.path_corner, sx, sy, angle);
      return;
    }

    // Horizontal straight or E/W dead end
    if ((e || w) && !n && !s) {
      drawRotatedTile(sprites.path_straight, sx, sy, 90);
      return;
    }

    drawRotatedTile(sprites.path_straight, sx, sy, 0);
  }

  function isWaterAt(x, y) {
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return false;
    return ground[y][x] === 'water';
  }

  function drawWaterTile(x, y, sx, sy, now) {
    var n = isWaterAt(x, y - 1);
    var e = isWaterAt(x + 1, y);
    var s = isWaterAt(x, y + 1);
    var w = isWaterAt(x - 1, y);

    // Pond corner tiles use shoreline.png (land TL, water BR)
    if (!n && !w && e && s) {
      drawRotatedTile(sprites.grass, sx, sy, 0);
      drawRotatedTile(sprites.shoreline, sx, sy, 0);
    } else if (!n && !e && w && s) {
      drawRotatedTile(sprites.grass, sx, sy, 0);
      drawRotatedTile(sprites.shoreline, sx, sy, 90);
    } else if (!s && !e && w && n) {
      drawRotatedTile(sprites.grass, sx, sy, 0);
      drawRotatedTile(sprites.shoreline, sx, sy, 180);
    } else if (!s && !w && e && n) {
      drawRotatedTile(sprites.grass, sx, sy, 0);
      drawRotatedTile(sprites.shoreline, sx, sy, 270);
    } else {
      drawRotatedTile(sprites.water, sx, sy, 0);
      // Straight sandy edge borders where water meets grass
      ctx.fillStyle = '#c8aa74';
      if (!n) ctx.fillRect(sx, sy, TILE, 5);
      if (!s) ctx.fillRect(sx, sy + TILE - 5, TILE, 5);
      if (!w) ctx.fillRect(sx, sy, 5, TILE);
      if (!e) ctx.fillRect(sx + TILE - 5, sy, 5, TILE);
      ctx.fillStyle = 'rgba(232, 248, 255, 0.45)';
      if (!n) ctx.fillRect(sx, sy + 5, TILE, 2);
      if (!s) ctx.fillRect(sx, sy + TILE - 7, TILE, 2);
      if (!w) ctx.fillRect(sx + 5, sy, 2, TILE);
      if (!e) ctx.fillRect(sx + TILE - 7, sy, 2, TILE);
    }

    // Gentle water shimmer
    var wave = Math.sin(now * 0.0025 + x * 1.4 + y * 0.9);
    if (wave > 0.35) {
      ctx.fillStyle = 'rgba(220, 246, 255, 0.25)';
      ctx.fillRect(sx + 18 + ((x * 7) % 14), sy + 24 + ((y * 11) % 16), 14, 3);
    }
  }

  function render(now) {
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    var cam = getCameraPos();
    var camPxX = Math.round(cam.x * TILE);
    var camPxY = Math.round(cam.y * TILE);

    var minCol = Math.max(0, Math.floor(cam.x) - 1);
    var maxCol = Math.min(COLS - 1, Math.ceil(cam.x + VIEW_COLS) + 1);
    var minRow = Math.max(0, Math.floor(cam.y) - 1);
    var maxRow = Math.min(ROWS - 1, Math.ceil(cam.y + VIEW_ROWS) + 1);

    // 1. Ground Layer
    for (var y = minRow; y <= maxRow; y++) {
      for (var x = minCol; x <= maxCol; x++) {
        var sx = x * TILE - camPxX;
        var sy = y * TILE - camPxY;
        var g = ground[y][x];
        if (g === 'path') {
          drawPathTile(x, y, sx, sy);
        } else if (g === 'water') {
          drawWaterTile(x, y, sx, sy, now);
        } else if (g === 'flowers') {
          drawRotatedTile(sprites.flowers, sx, sy, 0);
        } else if (g === 'tuft') {
          drawRotatedTile(sprites.grass_tufts, sx, sy, 0);
        } else {
          drawRotatedTile(sprites.grass, sx, sy, 0);
        }
      }
    }

    // Path target reticle
    if (pathGoal && pathQueue.length > 0) {
      var gx = pathGoal.x * TILE - camPxX;
      var gy = pathGoal.y * TILE - camPxY;
      var pulse = 0.45 + 0.35 * Math.sin(now * 0.008);
      ctx.strokeStyle = 'rgba(230, 198, 92, ' + pulse.toFixed(2) + ')';
      ctx.lineWidth = 3;
      ctx.strokeRect(gx + 8, gy + 8, TILE - 16, TILE - 16);
    }

    // 2. Y-sorted Drawables
    var drawables = [];

    fences.forEach(function (f) {
      drawables.push({
        sortY: f.y + 0.85,
        draw: function () {
          var img = sprites.fence;
          if (!img || !img.complete) return;
          var fx = f.x * TILE - camPxX;
          var fy = f.y * TILE - camPxY + 26;
          ctx.drawImage(img, fx, fy, TILE, 32);
        }
      });
    });

    trees.forEach(function (t) {
      drawables.push({
        sortY: t.y + 0.95,
        draw: function () {
          var img = sprites[t.sprite];
          if (!img || !img.complete) return;
          var w = 68;
          var h = 78;
          var tx = t.x * TILE - camPxX + (TILE - w) / 2;
          var ty = (t.y + 1) * TILE - camPxY - h + 4;
          ctx.drawImage(img, tx, ty, w, h);
        }
      });
    });

    BUILDINGS.forEach(function (b) {
      drawables.push({
        sortY: b.y + b.h - 0.05,
        draw: function () {
          var img = sprites[b.sprite];
          if (!img || !img.complete) return;
          var w = b.w * TILE;
          var h = Math.round((img.naturalHeight / img.naturalWidth) * w);
          var bx = b.x * TILE - camPxX;
          var by = (b.y + b.h) * TILE - camPxY - h + 2;
          ctx.drawImage(img, bx, by, w, h);
        }
      });
    });

    signs.forEach(function (s) {
      drawables.push({
        sortY: s.y + 0.9,
        draw: function () {
          var img = sprites.signpost;
          if (!img || !img.complete) return;
          var w = 46;
          var h = 58;
          var sx = s.x * TILE - camPxX + (TILE - w) / 2;
          var sy = (s.y + 1) * TILE - camPxY - h - 2;
          ctx.drawImage(img, sx, sy, w, h);
        }
      });
    });

    drawables.push({
      sortY: MAILBOX.y + 0.9,
      draw: function () {
        var img = sprites.mailbox;
        if (!img || !img.complete) return;
        var w = 42;
        var h = 60;
        var mx = MAILBOX.x * TILE - camPxX + (TILE - w) / 2;
        var my = (MAILBOX.y + 1) * TILE - camPxY - h - 2;
        ctx.drawImage(img, mx, my, w, h);
      }
    });

    NPCS.forEach(function (npc) {
      drawables.push({
        sortY: npc.y + 0.92,
        draw: function () {
          var img = sprites.npcs_sheet;
          if (!img || !img.complete) return;
          var col = npc.dir === 'left' ? 1 : (npc.dir === 'right' ? 2 : 0);
          var cellW = 86, cellH = 133;
          var w = 44, h = 68;
          var nx = npc.x * TILE - camPxX + (TILE - w) / 2;
          var ny = (npc.y + 1) * TILE - camPxY - h - 4;
          ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
          ctx.beginPath();
          ctx.ellipse(nx + w / 2, (npc.y + 1) * TILE - camPxY - 7, 16, 6, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.drawImage(img, col * cellW, npc.row * cellH, cellW, cellH, nx, ny, w, h);
        }
      });
    });

    var hv = getHeroVisualPos();
    drawables.push({
      sortY: hv.y + 0.93,
      draw: function () {
        var img = sprites.hero_sheet;
        if (!img || !img.complete) return;
        var row = DIR_VEC[hero.dir].row;
        var col = 1;
        if (hero.moving) {
          var p = hero.stepElapsed / STEP_MS;
          if (p < 0.55) {
            col = hero.stepToggle === 0 ? 0 : 2;
          } else {
            col = 1;
          }
        }
        var cellW = 137, cellH = 233;
        var w = 42, h = 72;
        var hx = Math.round(hv.x * TILE - camPxX + (TILE - w) / 2);
        var hy = Math.round((hv.y + 1) * TILE - camPxY - h - 4);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
        ctx.beginPath();
        ctx.ellipse(hx + w / 2, Math.round((hv.y + 1) * TILE - camPxY - 7), 16, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.drawImage(img, col * cellW, row * cellH, cellW, cellH, hx, hy, w, h);
      }
    });

    drawables.sort(function (a, b) { return a.sortY - b.sortY; });
    for (var i = 0; i < drawables.length; i++) {
      drawables[i].draw();
    }

    // 3. Fishing Rod, Line, Bobber & "!" Bite Cue
    if (fishing.state !== 'idle') {
      drawFishingOverlay(camPxX, camPxY, hv, now);
    }
  }

  function drawFishingOverlay(camPxX, camPxY, hv, now) {
    var handX = Math.round(hv.x * TILE - camPxX + TILE / 2);
    var handY = Math.round(hv.y * TILE - camPxY + TILE * 0.45);
    var dirV = DIR_VEC[hero.dir];
    var tipX = handX + dirV.dx * 26;
    var tipY = handY + dirV.dy * 18 - 18;

    // Fishing rod
    ctx.strokeStyle = '#6b4226';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(handX, handY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();

    var waterCenterX = Math.round(fishing.waterX * TILE - camPxX + TILE / 2);
    var waterCenterY = Math.round(fishing.waterY * TILE - camPxY + TILE / 2);

    var bx = waterCenterX;
    var by = waterCenterY;

    if (fishing.state === 'casting') {
      var t = Math.min(1, fishing.elapsed / CAST_MS);
      bx = Math.round(tipX + (waterCenterX - tipX) * t);
      by = Math.round(tipY + (waterCenterY - tipY) * t - Math.sin(t * Math.PI) * 34);
    } else if (fishing.state === 'waiting') {
      by = waterCenterY + Math.round(Math.sin(now * 0.005) * 2.5);
      // Gentle ripple ring
      var r = 8 + ((now * 0.015) % 10);
      ctx.strokeStyle = 'rgba(235, 250, 255, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(waterCenterX, waterCenterY + 3, r, r * 0.48, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (fishing.state === 'bite') {
      bx = waterCenterX + Math.round(Math.sin(now * 0.05) * 3);
      by = waterCenterY + 4;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(waterCenterX, waterCenterY + 4, 14, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Fishing line
    ctx.strokeStyle = 'rgba(245, 245, 245, 0.88)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(bx, by);
    ctx.stroke();

    // Bobber
    ctx.fillStyle = '#d93829';
    ctx.fillRect(bx - 4, by - 5, 8, 5);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(bx - 4, by, 8, 4);
    ctx.strokeStyle = '#1b1815';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx - 4, by - 5, 8, 9);

    // "!" Bite Cue above hero
    if (fishing.state === 'bite') {
      var headX = Math.round(hv.x * TILE - camPxX + TILE / 2);
      var headY = Math.round(hv.y * TILE - camPxY - 22);
      ctx.fillStyle = '#0d0b09';
      ctx.fillRect(headX - 14, headY - 24, 28, 28);
      ctx.strokeStyle = '#e6c65c';
      ctx.lineWidth = 2;
      ctx.strokeRect(headX - 14, headY - 24, 28, 28);
      ctx.fillStyle = '#ffe169';
      ctx.font = 'bold 20px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', headX, headY - 9);
    }
  }

  // --- Main Loop ---
  var lastTime = performance.now();
  function loop(now) {
    var dt = Math.min(50, Math.max(0, now - lastTime));
    lastTime = now;
    update(dt);
    render(now);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
