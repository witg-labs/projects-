(function () {
  'use strict';

  var COLS = 24;
  var ROWS = 18;
  var VIEW_COLS = 12;
  var VIEW_ROWS = 9;
  var TILE = 64;
  var STEP_MS = 165;
  var CAST_MS = 650;
  var CHARGE_MED_MS = 300;
  var CHARGE_FAR_MS = 650;
  var CHARGE_MAX_MS = 900;
  var BITE_WINDOWS = {
    short: 1600,
    medium: 1350,
    far: 1000
  };
  var JOURNAL_STORAGE_KEY = 'witg-town-journal-v1';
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

  var journalPanelEl = document.getElementById('journal-panel');
  var journalListEl = document.getElementById('journal-list');
  var journalStatsEl = document.getElementById('journal-stats');
  var journalCloseBtn = document.getElementById('journal-close');
  var journalResetBtn = document.getElementById('journal-reset');
  var journalConfirmEl = document.getElementById('journal-confirm');
  var journalConfirmYesBtn = document.getElementById('journal-confirm-yes');
  var journalConfirmNoBtn = document.getElementById('journal-confirm-no');

  var stickEl = document.getElementById('town-stick');
  var knobEl = document.getElementById('town-knob');
  var btnA = document.getElementById('btn-a');
  var btnB = document.getElementById('btn-b');
  var btnJournal = document.getElementById('btn-journal');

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

  // Weighted fishing table (12 species + 3 junk)
  var FISH_TABLE = [
    { name: 'Minnow', weight: 22, counts: true, rare: false, minSize: 2, maxSize: 4, note: 'A lively little pond minnow.' },
    { name: 'Sunfish', weight: 16, counts: true, rare: false, minSize: 4, maxSize: 8, note: 'Orange belly catching the light.' },
    { name: 'Bluegill', weight: 16, counts: true, rare: false, minSize: 5, maxSize: 10, note: 'Bright fins flashing in the sun.' },
    { name: 'Crappie', weight: 10, counts: true, rare: false, minSize: 7, maxSize: 12, note: 'Speckled sides straight out of the brush.' },
    { name: 'Creek Catfish', weight: 10, counts: true, rare: false, minSize: 8, maxSize: 16, note: 'Whiskers twitching from the muddy bottom.' },
    { name: 'Rainbow Trout', weight: 8, counts: true, rare: false, minSize: 8, maxSize: 14, note: 'Cool-water flash with a rose stripe down the flank.' },
    { name: 'Yellow Perch', weight: 8, counts: true, rare: false, minSize: 6, maxSize: 11, note: 'Golden flanks marked with dark vertical bars.' },
    { name: 'Carp', weight: 6, counts: true, rare: false, minSize: 14, maxSize: 26, note: 'Heavy bronze scales churning the shallow water.' },
    { name: 'Largemouth Bass', weight: 6, counts: true, rare: false, minSize: 12, maxSize: 22, note: 'A solid fight on a light line.' },
    { name: 'Snapping Turtle', weight: 2, counts: true, rare: false, minSize: 10, maxSize: 16, shell: true, note: 'Ridged shell and a long glare before it slips back in.' },
    { name: 'Albino Catfish', weight: 1, counts: true, rare: true, minSize: 12, maxSize: 20, note: 'Rare catch! Pale whiskered shadow from the deep end.' },
    { name: 'Golden Koi', weight: 1, counts: true, rare: true, minSize: 14, maxSize: 24, note: 'Rare catch! Bright gold scales shimmering in the water.' },
    { name: 'Old Boot', weight: 6, counts: false, rare: false, note: 'Waterlogged leather. Does not count toward your catch total.' },
    { name: 'Rusty Can', weight: 4, counts: false, rare: false, note: 'Dented tin from the pond bed. Does not count toward your catch total.' },
    { name: 'Lost Lure', weight: 3, counts: false, rare: false, note: 'Someone snagged this on an earlier cast. Does not count toward your catch total.' }
  ];

  var SPECIES_LIST = FISH_TABLE.filter(function (item) {
    return item.counts;
  });

  /** Return the decoded illustration asset path for a fish or junk item. */
  function getFishIconSrc(name) {
    return 'assets/game/fish/' + name.toLowerCase().replace(/\s+/g, '_') + '_icon.png';
  }

  var COLE_HINTS = [
    {
      species: 'Golden Koi',
      line: 'Folks say a Golden Koi swims near dusk. Try casting around sunset if you want a real shot at one.'
    },
    {
      species: 'Albino Catfish',
      line: 'An Albino Catfish sticks to the bottom after dark. Come back at night and keep your line in the water.'
    },
    {
      species: 'Snapping Turtle',
      line: 'Snapping Turtles stay out past the shallows. Hold A to charge a far cast if you want to reach them.'
    },
    {
      species: 'Rainbow Trout',
      line: 'Rainbow Trout feed best right after sunup. Drop a line at dawn and you will see more of them.'
    }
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

  // --- Zone & Time of Day System ---
  function getTimePeriod(date) {
    var h = (date || new Date()).getHours();
    if (h >= 5 && h < 8) return 'Dawn';
    if (h >= 8 && h < 17) return 'Day';
    if (h >= 17 && h < 20) return 'Dusk';
    return 'Night';
  }

  function getZone(x, y) {
    if (y <= 6 && x <= 11) return 'Northwest Houses';
    if (y <= 6 && x >= 12) return 'Northeast Houses';
    if (y >= 11 && x <= 8) return 'Pondside';
    if (y >= 11 && x >= 9) return 'Archive Lab';
    return 'Town Square';
  }

  function formatZoneLabel(zoneName) {
    if (zoneName === 'Pondside') {
      return zoneName + ', ' + getTimePeriod();
    }
    return zoneName;
  }

  var currentZone = getZone(hero.tx, hero.ty);
  var visitedZones = {};
  visitedZones[currentZone] = true;
  var toastTimer = null;
  var zoneClockAccum = 0;

  function updateZoneChip() {
    if (!zoneChip) return;
    var label = formatZoneLabel(currentZone);
    if (zoneChip.textContent !== label) {
      zoneChip.textContent = label;
    }
  }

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
      updateZoneChip();
      if (!visitedZones[z]) {
        visitedZones[z] = true;
        showZoneToast(z);
      }
    }
  }
  updateZoneChip();

  // --- Fish Journal Storage & Panel ---
  var journal = {
    open: false,
    confirmReset: false
  };

  function createEmptyJournal() {
    return { totalCatches: 0, species: {} };
  }

  function loadJournalData() {
    try {
      if (!window.localStorage) return createEmptyJournal();
      var raw = window.localStorage.getItem(JOURNAL_STORAGE_KEY);
      if (!raw) return createEmptyJournal();
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return createEmptyJournal();
      var out = createEmptyJournal();
      if (typeof parsed.totalCatches === 'number' && isFinite(parsed.totalCatches) && parsed.totalCatches >= 0) {
        out.totalCatches = Math.floor(parsed.totalCatches);
      }
      if (parsed.species && typeof parsed.species === 'object') {
        SPECIES_LIST.forEach(function (sp) {
          var entry = parsed.species[sp.name];
          if (entry && typeof entry === 'object') {
            var c = typeof entry.count === 'number' && isFinite(entry.count) && entry.count > 0 ? Math.floor(entry.count) : 0;
            var b = typeof entry.bestSize === 'number' && isFinite(entry.bestSize) && entry.bestSize > 0 ? Math.round(entry.bestSize * 10) / 10 : 0;
            if (c > 0) {
              out.species[sp.name] = { count: c, bestSize: b };
            }
          }
        });
      }
      return out;
    } catch (_) {
      return createEmptyJournal();
    }
  }

  var journalData = loadJournalData();

  function saveJournalData() {
    try {
      if (!window.localStorage) return;
      window.localStorage.setItem(JOURNAL_STORAGE_KEY, JSON.stringify(journalData));
    } catch (_) {}
  }

  function formatFishSize(item, size) {
    return size.toFixed(1) + ' in.' + (item.shell ? ' (shell)' : '');
  }

  function recordJournalCatch(item, size) {
    var existing = journalData.species[item.name];
    var isNewSpecies = !existing || existing.count === 0;
    var isNewBest = !isNewSpecies && size > existing.bestSize;
    journalData.totalCatches += 1;
    if (isNewSpecies) {
      journalData.species[item.name] = { count: 1, bestSize: size };
    } else {
      existing.count += 1;
      if (size > existing.bestSize) {
        existing.bestSize = size;
      }
    }
    saveJournalData();
    if (journal.open) renderJournal();
    return { isNewSpecies: isNewSpecies, isNewBest: isNewBest };
  }

  function renderJournal() {
    if (!journalListEl || !journalStatsEl) return;
    journalListEl.innerHTML = '';
    var found = 0;
    SPECIES_LIST.forEach(function (sp) {
      var entry = journalData.species[sp.name];
      var discovered = entry && entry.count > 0;
      if (discovered) found += 1;

      var li = document.createElement('li');
      li.className = 'journal-row' + (discovered ? '' : ' undiscovered');

      var iconSlot = document.createElement('span');
      iconSlot.className = 'journal-icon-slot';
      if (discovered) {
        var img = document.createElement('img');
        img.className = 'journal-icon';
        img.src = getFishIconSrc(sp.name);
        img.alt = sp.name;
        iconSlot.appendChild(img);
      } else {
        iconSlot.setAttribute('aria-hidden', 'true');
      }

      var nameSpan = document.createElement('span');
      nameSpan.className = 'journal-name';
      nameSpan.textContent = discovered ? sp.name : '???';

      var metaSpan = document.createElement('span');
      metaSpan.className = 'journal-meta';
      metaSpan.textContent = discovered ? (formatFishSize(sp, entry.bestSize) + ' | ' + entry.count + 'x') : '-';

      li.appendChild(iconSlot);
      li.appendChild(nameSpan);
      li.appendChild(metaSpan);
      journalListEl.appendChild(li);
    });

    journalStatsEl.textContent = 'Total catches: ' + journalData.totalCatches + ' | Species: ' + found + '/' + SPECIES_LIST.length;
    if (journalConfirmEl) journalConfirmEl.hidden = !journal.confirmReset;
    if (journalResetBtn) journalResetBtn.hidden = journal.confirmReset;
  }

  function openJournal() {
    if (!journalPanelEl || fishing.state !== 'idle') return;
    if (dialog.open) closeDialog();
    clearPath();
    journal.open = true;
    journal.confirmReset = false;
    renderJournal();
    journalPanelEl.classList.add('open');
    if (btnJournal) btnJournal.classList.add('active');
  }

  function closeJournal() {
    if (!journal.open || !journalPanelEl) return;
    journal.open = false;
    journal.confirmReset = false;
    if (journalConfirmEl) journalConfirmEl.hidden = true;
    if (journalResetBtn) journalResetBtn.hidden = false;
    journalPanelEl.classList.remove('open');
    if (btnJournal) btnJournal.classList.remove('active');
  }

  function toggleJournal() {
    if (journal.open) closeJournal();
    else openJournal();
  }

  if (btnJournal) {
    btnJournal.addEventListener('click', function (e) {
      e.stopPropagation();
      btnJournal.blur();
      toggleJournal();
    });
  }
  if (journalCloseBtn) {
    journalCloseBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      journalCloseBtn.blur();
      closeJournal();
    });
  }
  if (journalResetBtn) {
    journalResetBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      journal.confirmReset = true;
      renderJournal();
    });
  }
  if (journalConfirmNoBtn) {
    journalConfirmNoBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      journal.confirmReset = false;
      renderJournal();
    });
  }
  if (journalConfirmYesBtn) {
    journalConfirmYesBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      journalData = createEmptyJournal();
      saveJournalData();
      journal.confirmReset = false;
      renderJournal();
    });
  }

  // --- Dialog State ---
  var dialogBodyEl = null;
  var dialogIconEl = null;
  if (dialogEl && dialogTextEl && dialogTextEl.parentNode === dialogEl) {
    dialogBodyEl = document.createElement('div');
    dialogBodyEl.className = 'rpg-dialog-body';
    dialogIconEl = document.createElement('img');
    dialogIconEl.className = 'rpg-dialog-icon';
    dialogIconEl.hidden = true;
    dialogIconEl.alt = '';
    dialogEl.insertBefore(dialogBodyEl, dialogTextEl);
    dialogBodyEl.appendChild(dialogIconEl);
    dialogBodyEl.appendChild(dialogTextEl);
  }

  var dialog = {
    open: false,
    speaker: '',
    lines: [],
    links: [],
    pageIndex: 0,
    charIndex: 0,
    typeAccum: 0
  };

  function openDialog(speaker, lines, links, options) {
    closeJournal();
    clearPath();
    dialog.open = true;
    dialog.speaker = speaker;
    dialog.lines = lines && lines.length ? lines : [''];
    dialog.links = links || [];
    dialog.pageIndex = 0;
    dialog.charIndex = 0;
    dialog.typeAccum = 0;

    if (dialogIconEl) {
      if (options && options.icon) {
        dialogIconEl.src = options.icon;
        dialogIconEl.alt = options.iconAlt || '';
        dialogIconEl.hidden = false;
      } else {
        dialogIconEl.hidden = true;
        dialogIconEl.removeAttribute('src');
        dialogIconEl.alt = '';
      }
    }

    speakerEl.textContent = speaker;
    renderDialogLinks();
    renderDialogText();
    dialogEl.classList.add('open');
  }

  function closeDialog() {
    if (!dialog.open) return;
    dialog.open = false;
    if (dialogIconEl) {
      dialogIconEl.hidden = true;
      dialogIconEl.removeAttribute('src');
      dialogIconEl.alt = '';
    }
    dialogEl.classList.remove('open');
  }

  function renderDialogLinks() {
    dialogLinksEl.innerHTML = '';
    dialog.links.forEach(function (lnk) {
      if (lnk.onClick) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'rpg-link' + (lnk.secondary ? ' secondary' : '');
        btn.textContent = lnk.label;
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          btn.blur();
          lnk.onClick();
        });
        dialogLinksEl.appendChild(btn);
        return;
      }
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
    dlgNextBtn.blur();
    advanceDialog();
  });

  dlgCloseBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    dlgCloseBtn.blur();
    closeDialog();
  });

  dialogEl.addEventListener('click', function (e) {
    if (e.target.closest('a') || e.target.closest('button')) return;
    advanceDialog();
  });

  // --- Fishing State ---
  var catchCount = 0;
  var hotStreak = 0;
  var lostLures = 0;
  var lureBonusNotified = false;
  var fishing = {
    state: 'idle', // 'idle' | 'charging' | 'casting' | 'waiting' | 'bite'
    elapsed: 0,
    chargeElapsed: 0,
    zone: 'short', // 'short' | 'medium' | 'far'
    biteWindow: BITE_WINDOWS.medium,
    waitDuration: 3000,
    waterX: 0,
    waterY: 0,
    chargeSource: null
  };

  function getCastZone(ms) {
    if (ms < CHARGE_MED_MS) return 'short';
    if (ms <= CHARGE_FAR_MS) return 'medium';
    return 'far';
  }

  function articleFor(name) {
    return /^[AEIOU]/i.test(name) ? 'an ' : 'a ';
  }

  function rollFishSize(item) {
    var raw = item.minSize + Math.random() * (item.maxSize - item.minSize);
    return Math.round(raw * 10) / 10;
  }

  function getEffectiveWeight(item, castZone, period) {
    var w = item.weight;
    if (item.rare) {
      if (castZone === 'short') w *= 0.6;
      else if (castZone === 'far') w *= 1.6;
      if (hotStreak >= 5) w *= 2;
      else if (hotStreak >= 3) w *= 1.5;
      if (lostLures >= 3) w *= 1.5;
    }
    if (castZone === 'far' && item.name === 'Snapping Turtle') {
      w *= 2;
    }
    if (period === 'Dawn' && item.name === 'Rainbow Trout') {
      w *= 2;
    } else if (period === 'Day' && (item.name === 'Sunfish' || item.name === 'Bluegill')) {
      w *= 1.3;
    } else if (period === 'Dusk') {
      if (item.name === 'Golden Koi') w *= 3;
      else if (item.name === 'Largemouth Bass') w *= 1.5;
    } else if (period === 'Night') {
      if (item.name === 'Creek Catfish') w *= 2;
      else if (item.name === 'Albino Catfish') w *= 3;
    }
    return w;
  }

  function rollFish(castZone, period) {
    var total = 0;
    var weights = [];
    for (var i = 0; i < FISH_TABLE.length; i++) {
      var w = getEffectiveWeight(FISH_TABLE[i], castZone, period);
      weights.push(w);
      total += w;
    }
    var r = Math.random() * total;
    for (var j = 0; j < FISH_TABLE.length; j++) {
      r -= weights[j];
      if (r <= 0) return FISH_TABLE[j];
    }
    return FISH_TABLE[0];
  }

  function startCharge(wx, wy, source) {
    clearPath();
    fishing.state = 'charging';
    fishing.elapsed = 0;
    fishing.chargeElapsed = 0;
    fishing.zone = 'short';
    fishing.waterX = wx;
    fishing.waterY = wy;
    fishing.chargeSource = source || null;
  }

  function releaseCharge() {
    if (fishing.state !== 'charging') return;
    var zone = getCastZone(fishing.chargeElapsed);
    fishing.chargeSource = null;
    startFishing(fishing.waterX, fishing.waterY, zone);
  }

  function startFishing(wx, wy, zone) {
    clearPath();
    var z = zone || 'short';
    fishing.state = 'casting';
    fishing.elapsed = 0;
    fishing.chargeElapsed = 0;
    fishing.zone = z;
    fishing.biteWindow = BITE_WINDOWS[z] || BITE_WINDOWS.medium;
    fishing.waitDuration = 2200 + Math.random() * 3800;
    fishing.waterX = wx;
    fishing.waterY = wy;
    fishing.chargeSource = null;
  }

  function cancelFishing() {
    fishing.state = 'idle';
    fishing.elapsed = 0;
    fishing.chargeElapsed = 0;
    fishing.chargeSource = null;
  }

  function handleFishingA() {
    if (fishing.state === 'waiting') {
      cancelFishing();
      hotStreak = 0;
      openDialog('Fishing', ['You reeled in before the bite and scared the fish off.']);
      return true;
    }
    if (fishing.state === 'bite') {
      var castZone = fishing.zone;
      var period = getTimePeriod();
      var item = rollFish(castZone, period);
      cancelFishing();
      if (item.counts) {
        catchCount += 1;
        hotStreak += 1;
        if (catchChip) catchChip.textContent = 'Catches: ' + catchCount;
        var size = rollFishSize(item);
        var record = recordJournalCatch(item, size);
        var lines = [
          'Caught ' + articleFor(item.name) + item.name + '! ' + formatFishSize(item, size) + ' ' + item.note + ' Session catches: ' + catchCount + '.'
        ];
        if (record.isNewSpecies) {
          lines.push('New species for the journal!');
        } else if (record.isNewBest) {
          lines.push('New best!');
        }
        if (hotStreak >= 3) {
          lines.push('Hot streak: ' + hotStreak);
        }
        openDialog('Catch!', [lines.join('\n')], null, {
          icon: getFishIconSrc(item.name),
          iconAlt: item.name
        });
      } else {
        var junkLines = [
          'You hauled up ' + articleFor(item.name) + item.name + '. ' + item.note + ' Session catches: ' + catchCount + '.'
        ];
        if (item.name === 'Lost Lure') {
          lostLures += 1;
          if (lostLures === 3 && !lureBonusNotified) {
            lureBonusNotified = true;
            junkLines.push('Three lures salvaged. Your tackle is working better now, and rare fish are more likely to bite.');
          }
        }
        openDialog('Catch!', [junkLines.join('\n')], null, {
          icon: getFishIconSrc(item.name),
          iconAlt: item.name
        });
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

  function getColeHintLine() {
    for (var i = 0; i < COLE_HINTS.length; i++) {
      var h = COLE_HINTS[i];
      var entry = journalData.species[h.species];
      if (!entry || entry.count === 0) {
        return h.line;
      }
    }
    return 'You have already landed the toughest catches in this pond. Check the journal to see what else is left.';
  }

  function openColeDialog(npc) {
    var lines = npc.lines.slice();
    lines.push(getColeHintLine());
    lines.push('Want to check your catches and best sizes? You can open your fish journal from here.');
    openDialog(npc.name, lines, [
      {
        label: 'Open Journal',
        onClick: function () {
          closeDialog();
          openJournal();
        }
      }
    ]);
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
      if (npc.id === 'cole') {
        openColeDialog(npc);
      } else {
        openDialog(npc.name, npc.lines);
      }
      return true;
    }
    if (info.kind === 'water') {
      startFishing(info.x, info.y, 'short');
      return true;
    }
    return false;
  }

  function pressA() {
    if (journal.open) return;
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
    if (journal.open) {
      closeJournal();
      return;
    }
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

  function handleCanvasTileSelect(gx, gy, pointerId) {
    if (dialog.open || journal.open || fishing.state !== 'idle') return;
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
        if (ground[gy][gx] === 'water' && pointerId !== undefined) {
          startCharge(gx, gy, { kind: 'canvas', pointerId: pointerId });
        } else {
          interactAt(gx, gy);
        }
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
      if ((code === 'Enter' || code === 'Space') && activeTag === 'BUTTON' && journal.open) return;
      if (isGameInView() || dialog.open || journal.open || fishing.state !== 'idle') {
        e.preventDefault();
        if (e.repeat) return;
        if (!dialog.open && !journal.open && !hero.moving && fishing.state === 'idle') {
          var v = DIR_VEC[hero.dir];
          var target = inspectTarget(hero.tx + v.dx, hero.ty + v.dy);
          if (target && target.kind === 'water') {
            startCharge(target.x, target.y, { kind: 'key', code: code });
            return;
          }
        }
        pressA();
      }
      return;
    }

    if (code === 'KeyX' || code === 'Escape' || code === 'Backspace') {
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;
      if (isGameInView() || dialog.open || journal.open || fishing.state !== 'idle') {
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
    if (fishing.state === 'charging' && fishing.chargeSource && fishing.chargeSource.kind === 'key' && fishing.chargeSource.code === e.code) {
      releaseCharge();
    }
  });

  window.addEventListener('blur', function () {
    heldDirs = [];
    stickDir = null;
    resetKnob();
    if (fishing.state === 'charging') {
      cancelFishing();
    }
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
    handleCanvasTileSelect(t.x, t.y, e.pointerId);
  });

  canvas.addEventListener('pointermove', function (e) {
    if (!canvasDragging || fishing.state === 'charging') return;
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
    if (fishing.state === 'charging' && fishing.chargeSource && fishing.chargeSource.kind === 'canvas' && fishing.chargeSource.pointerId === e.pointerId) {
      if (e.type === 'pointercancel') {
        cancelFishing();
      } else {
        releaseCharge();
      }
    }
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

  if (btnA) {
    btnA.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      btnA.classList.add('pressed');
      try { btnA.setPointerCapture(e.pointerId); } catch (_) {}
      if (!dialog.open && !journal.open && !hero.moving && fishing.state === 'idle') {
        var v = DIR_VEC[hero.dir];
        var target = inspectTarget(hero.tx + v.dx, hero.ty + v.dy);
        if (target && target.kind === 'water') {
          startCharge(target.x, target.y, { kind: 'btnA', pointerId: e.pointerId });
          return;
        }
      }
      pressA();
    });
    var releaseBtnA = function (e) {
      btnA.classList.remove('pressed');
      if (fishing.state === 'charging' && fishing.chargeSource && fishing.chargeSource.kind === 'btnA' && fishing.chargeSource.pointerId === e.pointerId) {
        if (e.type === 'pointercancel') cancelFishing();
        else releaseCharge();
      }
      try { btnA.releasePointerCapture(e.pointerId); } catch (_) {}
    };
    btnA.addEventListener('pointerup', releaseBtnA);
    btnA.addEventListener('pointercancel', releaseBtnA);
    btnA.addEventListener('pointerleave', function () {
      if (fishing.state !== 'charging') btnA.classList.remove('pressed');
    });
  }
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
    if (dialog.open || journal.open || hero.moving) {
      actionHint.classList.remove('show');
      return;
    }
    if (fishing.state === 'charging') {
      var zoneLabel = fishing.zone.charAt(0).toUpperCase() + fishing.zone.slice(1);
      actionHint.textContent = 'Cast: ' + zoneLabel + ' (Release to cast)';
      actionHint.classList.add('show');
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
    zoneClockAccum += dt;
    if (zoneClockAccum >= 1000) {
      zoneClockAccum = 0;
      if (currentZone === 'Pondside') updateZoneChip();
    }

    if (journal.open) {
      updateActionHint();
      return;
    }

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
      if (fishing.state === 'charging') {
        fishing.chargeElapsed = Math.min(CHARGE_MAX_MS, fishing.chargeElapsed + dt);
        fishing.zone = getCastZone(fishing.chargeElapsed);
        updateActionHint();
        return;
      }
      fishing.elapsed += dt;
      if (fishing.state === 'casting' && fishing.elapsed >= CAST_MS) {
        fishing.state = 'waiting';
        fishing.elapsed = 0;
      } else if (fishing.state === 'waiting' && fishing.elapsed >= fishing.waitDuration) {
        fishing.state = 'bite';
        fishing.elapsed = 0;
      } else if (fishing.state === 'bite' && fishing.elapsed >= fishing.biteWindow) {
        cancelFishing();
        hotStreak = 0;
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

    if (fishing.state === 'charging') {
      // Pull rod slightly back while charging
      var backX = handX + dirV.dx * 14 - dirV.dx * 8;
      var backY = handY + dirV.dy * 10 - 24;
      ctx.strokeStyle = '#6b4226';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(handX, handY);
      ctx.lineTo(backX, backY);
      ctx.stroke();

      // Small charge indicator above hero showing the three zones
      var headX = Math.round(hv.x * TILE - camPxX + TILE / 2);
      var headY = Math.round(hv.y * TILE - camPxY - 20);
      var boxW = 92;
      var boxH = 26;
      var bx0 = Math.max(8, Math.min(canvas.width - boxW - 8, headX - boxW / 2));
      var by0 = Math.max(8, headY - boxH - 4);

      ctx.fillStyle = '#0d0b09';
      ctx.fillRect(bx0, by0, boxW, boxH);
      ctx.strokeStyle = '#e6c65c';
      ctx.lineWidth = 2;
      ctx.strokeRect(bx0, by0, boxW, boxH);

      var pct = Math.min(1, fishing.chargeElapsed / CHARGE_MAX_MS);
      var barX = bx0 + 6;
      var barY = by0 + 15;
      var barW = boxW - 12;
      var barH = 6;
      ctx.fillStyle = '#25211c';
      ctx.fillRect(barX, barY, barW, barH);

      var fillColor = fishing.zone === 'far' ? '#f07143' : (fishing.zone === 'medium' ? '#e6c65c' : '#7ec8e3');
      ctx.fillStyle = fillColor;
      ctx.fillRect(barX, barY, Math.round(barW * pct), barH);

      // Zone dividers at 300ms and 650ms
      ctx.fillStyle = '#0d0b09';
      ctx.fillRect(barX + Math.round(barW * (CHARGE_MED_MS / CHARGE_MAX_MS)), barY, 1, barH);
      ctx.fillRect(barX + Math.round(barW * (CHARGE_FAR_MS / CHARGE_MAX_MS)), barY, 1, barH);

      var zText = fishing.zone === 'far' ? 'FAR' : (fishing.zone === 'medium' ? 'MED' : 'SHORT');
      ctx.fillStyle = fillColor;
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(zText, bx0 + boxW / 2, by0 + 8);
      return;
    }

    // Fishing rod
    ctx.strokeStyle = '#6b4226';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(handX, handY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();

    var zoneOffset = fishing.zone === 'far' ? 10 : (fishing.zone === 'short' ? -8 : 0);
    var waterCenterX = Math.round(fishing.waterX * TILE - camPxX + TILE / 2 + dirV.dx * zoneOffset);
    var waterCenterY = Math.round(fishing.waterY * TILE - camPxY + TILE / 2 + dirV.dy * zoneOffset);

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
