// game.js
// Screens and battle flow. This replaces the input()-driven loop in Encounter.py
// with buttons and taps.
'use strict';

/* ---------- game data ---------- */

const ROSTER = [
  { name: 'Sarah',   cls: Sorcerer },
  { name: 'Oliver',  cls: Wizard },
  { name: 'Zanna',   cls: Cleric },
  { name: 'Karl',    cls: Monk },
  { name: 'Noah',    cls: Fighter },
  { name: 'Sadie',   cls: Rogue },
  { name: 'Blake',   cls: Paladin },
  { name: 'Michael', cls: Fighter },
  { name: 'Rebekah', cls: Bard, sprite: 'Bard_Female' },
  { name: 'Alisa',   cls: Sorcerer },
  { name: 'Emma',    cls: Barbarian },
  { name: 'Jack',    cls: Bard, sprite: 'Bard_Male' },
];

// Story screens shown in order before each fight, one Continue tap each.
//   { image, caption } -> a splash picture with text under it
//   { text }           -> a text-only screen
const SPLASH_DIR = 'images/Splashscreens/';
const ENCOUNTERS = [
  { // after party select
    enemies: [[Goblin, 4]],
    before: [
      { image: SPLASH_DIR + 'OliverSplash.png', caption: "Those Goblins don't stand a chance" },
      { text: "The Fellowship sets forth on an epic journey. rumor has it that a treasure lies hidden at the top of Y mountain. But the journey is perilous, the mountain is known to be inhabited by nonviolent peaceable goblins, orcs, and trolls who only attack if provoked. as you begin your journey up the hill, suddenly, 4 goblins come walking down the hill laughing and singing a walking tune..." },
    ],
  },
  { // after the goblins
    enemies: [[Goblin, 3], [Orc, 2]],
    before: [
      { image: SPLASH_DIR + 'SplashScreen1.png', caption: 'Has anyone seen Karl?' },
      // a blank line (\n\n) starts a new paragraph
      { text: 'The Fellowship survives! and has slain 4 goblins! The group continues onward...' +
              '\n\nStars appear in the sky one by one as the sun sets behind the mountains...' +
              '\n\nsuddenly, you hear concerned voices calling out as if looking for someone. A group of orcs and goblins approach you. They ask you if you have seen 4 missing goblins. They seem worried.' },
    ],
  },
  { // after goblins + orcs
    enemies: [[Troll, 1]],
    before: [
      { image: SPLASH_DIR + 'SplashScreen2.png', caption: 'We beat them... but at what cost?' },
      { text: 'The Fellowship survives again! the orcs and goblins lay dead on the ground. well done!' +
              "\n\nit's dark now and you stop for the night." +
              '\n\nas morning comes you set off, when suddenly. the ground begins to shake...' +
              '\n\nthud. thud. thud.' },
    ],
  },
];
// after the troll, before the Victory screen
const ENDING = [
  { image: SPLASH_DIR + 'SplashScreen3.png', caption: "They're taking the Hobbits to Isengard #ThankYouForSavingMeSeatsAtEveryDevotional" },
];
const VICTORY = {
  image: SPLASH_DIR + 'VictoryScreen.png',
  caption: 'The treasure at the top was empty but maybe the real treasure is the friends we made along the way',
};

const PARTY_SIZE = 6;
const ENEMY_DELAY = 650;   // ms pause so enemy turns can be followed
const END_DELAY = 1800;
const HIT_FLASH_MS = 1000; // keep in step with the flash-yellow animation in style.css

const SPRITE_SIZE = { Goblin: 's-small', Troll: 's-big' };   // everything else is s-med

function spritePath(name) { return `images/Sprites/${name}.png`; }

/* ---------- state ---------- */

const game = {
  selected: [],      // roster indexes, in pick order
  party: [],
  enemies: [],
  encounter: 0,
  turnList: [],
  active: null,      // character whose turn it is
  mode: null,        // 'attack' | 'special' while waiting for a target tap
  picks: [],         // targets chosen so far (Fighter picks two)
  resolveTurn: null,
  battleId: 0,       // bumps every new battle so stale loops stop
  over: false,
  snapshot: null,    // party state at the start of the encounter, for Try Again
};

const app = document.getElementById('app');
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---------- title ---------- */

function showTitle() {
  game.battleId++;
  game.selected = [];
  Sound.startMusic();   // plays through the title and party select screens
  // The title art already has the game's name; the Start button sits on top of
  // the "PRESS START" words at the bottom of the picture.
  app.innerHTML = `
    <section class="screen title">
      <div class="title-art">
        <img src="${SPLASH_DIR}Start%20screen.jpg" alt="The Fellowship of the Y">
        <button class="btn big" data-act="start">Start</button>
      </div>
    </section>`;
}

/* ---------- party select ---------- */

function showPartySelect() {
  const n = game.selected.length;
  const cards = ROSTER.map((r, i) => {
    const order = game.selected.indexOf(i);
    const picked = order !== -1;
    return `
      <button class="card ${picked ? 'picked' : ''}" data-act="pick" data-i="${i}">
        ${picked ? `<span class="order">${order + 1}</span>` : ''}
        <img class="px" src="${spritePath(r.sprite || r.cls.sprite)}" alt="">
        <span class="name">${r.name}</span>
        <span class="cls">${r.cls.className}</span>
      </button>`;
  }).join('');

  app.innerHTML = `
    <section class="screen select">
      <h2>Choose your party</h2>
      <p class="count ${n === PARTY_SIZE ? 'full' : ''}">${n} / ${PARTY_SIZE} chosen</p>
      <div class="roster">${cards}</div>
      <button class="btn big" data-act="confirm" ${n === PARTY_SIZE ? '' : 'disabled'}>Begin Quest</button>
    </section>`;
}

function togglePick(i) {
  const at = game.selected.indexOf(i);
  if (at !== -1) game.selected.splice(at, 1);
  else if (game.selected.length < PARTY_SIZE) game.selected.push(i);
  const scroll = app.querySelector('.roster')?.scrollTop || 0;
  showPartySelect();
  app.querySelector('.roster').scrollTop = scroll;
}

function confirmParty() {
  game.party = game.selected.map(i => {
    const r = ROSTER[i];
    const c = new r.cls(r.name);
    c.sprite = r.sprite || r.cls.sprite;
    return c;
  });
  game.snapshot = null;
  Sound.stopMusic();    // party chosen: the title music ends here
  showSplash(0);
}

/* ---------- splash ---------- */

function showSplash(index) {
  game.battleId++;
  game.encounter = index;

  // Between encounters: fallen party members come back at half health.
  if (index > 0) {
    for (const p of game.party) {
      if (!p.isAlive()) {
        p.health = Math.max(1, Math.floor(p.maxHealth / 2));
        p.status = 'neutral';
        p.mourned = false;
      }
    }
  }

  playStory(ENCOUNTERS[index].before, () => startEncounter(index, false));
}

// After the troll: the ending screens, then Victory.
function showFinalSplash() {
  game.battleId++;
  playStory(ENDING, showVictory);
}

// Shows a list of story screens one at a time, then calls done().
function playStory(screens, done) {
  game.story = { screens: screens || [], step: 0, done };
  drawStoryScreen();
}

function drawStoryScreen() {
  const { screens, step, done } = game.story;
  if (step >= screens.length) { done(); return; }
  const s = screens[step];

  const body = s.image
    ? `<img src="${s.image}" alt="">
       ${s.caption ? `<p class="caption">${wrapHashtags(s.caption)}</p>` : ''}`
    : `<div class="story-text">${s.text.split(/\n\s*\n/).map(par => `<p>${par}</p>`).join('')}</div>`;

  app.innerHTML = `
    <section class="screen splash ${s.image ? '' : 'text-only'}">
      ${body}
      <button class="btn big" data-act="continue">Continue</button>
    </section>`;
}

// Long #HashTags don't fit on one phone line; let them wrap only between
// their words (before each capital letter) instead of mid-word.
function wrapHashtags(text) {
  return text.replace(/#\w+/g, tag => tag.replace(/(?!^)(?=[A-Z])/g, '<wbr>'));
}

function nextStoryScreen() {
  game.story.step++;
  drawStoryScreen();
}

/* ---------- battle ---------- */

function buildEnemies(index) {
  const enemies = [];
  for (const [Type, count] of ENCOUNTERS[index].enemies) {
    const names = shuffle([...Type.names]);   // no duplicate names in one fight
    for (let k = 0; k < count; k++) {
      const e = new Type(names[k % names.length]);
      e.sprite = Type.sprite;
      enemies.push(e);
    }
  }
  return enemies;
}

function startEncounter(index, retry) {
  const id = ++game.battleId;
  game.encounter = index;
  game.over = false;
  game.active = null;
  game.mode = null;
  game.picks = [];

  if (retry && game.snapshot) {
    game.party.forEach((p, i) => Object.assign(p, game.snapshot[i]));
  } else {
    for (const p of game.party) p.sp = p.maxSp;   // specials recharge for each new fight
    game.snapshot = game.party.map(p => ({ health: p.health, sp: p.sp, status: p.status, mourned: false }));
  }
  for (const p of game.party) p.shownHealth = p.health;

  game.enemies = buildEnemies(index);
  for (const e of game.enemies) e.shownHealth = e.health;

  game.turnList = shuffle([...game.party.filter(p => p.isAlive()), ...game.enemies]);

  app.innerHTML = `
    <section class="screen battle">
      <div class="enemies" id="enemies"></div>
      <div class="actions">
        <p class="prompt" id="prompt"></p>
        <div class="buttons">
          <button class="btn" id="btnAttack" data-act="action" data-kind="attack">Attack</button>
          <button class="btn" id="btnSpecial" data-act="action" data-kind="special">Special</button>
        </div>
      </div>
      <div class="party" id="party"></div>
      <div class="log" id="log"></div>
    </section>`;

  render();
  runBattle(id);
}

async function runBattle(id) {
  while (game.battleId === id && !checkEnd()) {
    // Characters that died or were tackled drop out of the turn order.
    game.turnList = game.turnList.filter(c => c.canAct());
    print('Beginning combat round .............................................', 'header');

    for (const c of [...game.turnList]) {
      if (game.battleId !== id || game.over) return;
      if (!c.canAct()) continue;
      await takeTurn(c, id);
      if (game.battleId !== id || checkEnd()) return;
    }
    print('..................................', 'sep');
    await sleep(300);
  }
}

async function takeTurn(c, id) {
  game.active = c;
  game.mode = null;
  game.picks = [];
  print(`It is ${c.name}'s Turn`);

  if (c.isEnemy) {
    render();
    await sleep(ENEMY_DELAY);
    if (game.battleId !== id) return;
    print(`${c.className.toUpperCase()}S TURN!`);
    c.attack(choice(game.party.filter(p => p.isAlive())));
    afterAction();
    await sleep(ENEMY_DELAY);
  } else {
    await new Promise(resolve => {
      game.resolveTurn = resolve;
      render();
    });
  }
}

function afterAction() {
  // "{character} will be remembered" -- printed once, right when someone falls.
  for (const c of [...game.party, ...game.enemies]) {
    if (c.status === 'dead' && !c.mourned) {
      c.mourned = true;
      print(`${c} will be remembered`, 'death');
    }
  }
  render();
}

function checkEnd() {
  if (game.over) return true;
  const enemiesLeft = game.enemies.some(e => e.isAlive());
  const partyLeft = game.party.some(p => p.isAlive());
  if (enemiesLeft && partyLeft) return false;
  endEncounter(!enemiesLeft);
  return true;
}

async function endEncounter(won) {
  const id = game.battleId;
  game.over = true;
  game.active = null;
  game.mode = null;
  print(won ? 'The fellowship is victorious!' : 'The fellowship has fallen', 'header');
  render();
  await sleep(END_DELAY);
  if (game.battleId !== id) return;

  if (!won) showDefeat();
  else if (game.encounter + 1 < ENCOUNTERS.length) showSplash(game.encounter + 1);
  else showFinalSplash();
}

/* ---------- player input ---------- */

function livingEnemies() { return game.enemies.filter(e => e.isAlive()); }

function isPlayerTurn() {
  return game.active && !game.active.isEnemy && !game.over && game.resolveTurn;
}

function chooseAction(kind) {
  if (!isPlayerTurn()) return;
  const c = game.active;
  game.picks = [];

  if (kind === 'attack') {
    game.mode = 'attack';
    render();
    return;
  }

  // Out of SP: the special prints its message and the player picks again.
  if (c.constructor.specialTarget !== 'none' && c.sp <= 0) {
    c.special(null);
    game.mode = null;
    render();
    return;
  }

  switch (c.constructor.specialTarget) {
    case 'none':
      finishTurn('special', null);
      break;
    case 'allEnemies':
      finishTurn('special', livingEnemies());
      break;
    case 'twoEnemies': {
      const left = livingEnemies();
      if (left.length === 1) finishTurn('special', [left[0], left[0]]);
      else { game.mode = 'special'; render(); }
      break;
    }
    default:   // 'enemy' or 'ally'
      game.mode = 'special';
      render();
  }
}

function targetSide() {
  if (game.mode === 'attack') return 'enemy';
  if (game.mode === 'special') return game.active.constructor.specialTarget === 'ally' ? 'party' : 'enemy';
  return null;
}

function tapUnit(side, i) {
  if (!isPlayerTurn() || !game.mode || side !== targetSide()) return;
  const unit = side === 'enemy' ? game.enemies[i] : game.party[i];
  if (!unit || !unit.isAlive()) return;

  if (game.mode === 'special' && game.active.constructor.specialTarget === 'twoEnemies') {
    const at = game.picks.indexOf(unit);
    if (at !== -1) game.picks.splice(at, 1);   // tap again to un-pick
    else game.picks.push(unit);
    if (game.picks.length < 2) { render(); return; }
    finishTurn('special', game.picks);
    return;
  }
  finishTurn(game.mode, unit);
}

function finishTurn(kind, target) {
  const c = game.active;
  const resolve = game.resolveTurn;
  game.resolveTurn = null;
  game.mode = null;

  if (Array.isArray(target)) {
    const names = c.constructor.specialTarget === 'allEnemies'
      ? 'all enemies'
      : target.map(String).join(' and ');
    print(`Target is ${names}`);
  } else if (target) {
    print(`Target is ${target}`);
  }

  if (kind === 'attack') c.attack(target);
  else {
    c.special(target);
    if (c instanceof Bard) Sound.bardSong();   // Jack or Rebekah played music
  }

  afterAction();
  resolve();
}

/* ---------- drawing the battle ---------- */

function unitHtml(u, side, i) {
  const classes = ['unit'];
  if (!u.isAlive()) classes.push('dead');
  if (u === game.active) classes.push('active');
  if (game.picks.includes(u)) classes.push('picked');
  else if (isPlayerTurn() && side === targetSide() && u.isAlive()) classes.push('targetable');
  const now = performance.now();
  if (u.health < u.shownHealth) { u.hitAt = now; game.someoneHit = true; }
  // The battle is redrawn as soon as the next turn starts, so pick the flash up
  // where it left off instead of losing it.
  const hitAge = now - (u.hitAt ?? -Infinity);
  const flashing = hitAge < HIT_FLASH_MS;
  if (flashing) classes.push('hit');
  if (u.health > u.shownHealth) classes.push('healed');
  u.shownHealth = u.health;

  const size = SPRITE_SIZE[u.sprite] || 's-med';
  const tag = u.status === 'incapacitated' ? 'stunned' : '';
  return `
    <button class="${classes.join(' ')}" data-act="target" data-side="${side}" data-i="${i}"${flashing ? ` style="--hit-age: -${Math.round(hitAge)}ms"` : ''}>
      <span class="spr"><img class="px ${size}" src="${spritePath(u.sprite)}" alt=""></span>
      <span class="uname">${u.name}</span>
      <span class="hp">HP ${Math.max(0, u.health)}</span>
      <span class="tag">${tag}</span>
    </button>`;
}

function render() {
  const enemiesEl = document.getElementById('enemies');
  if (!enemiesEl) return;
  game.someoneHit = false;
  enemiesEl.innerHTML = game.enemies.map((e, i) => unitHtml(e, 'enemy', i)).join('');
  document.getElementById('party').innerHTML = game.party.map((p, i) => unitHtml(p, 'party', i)).join('');
  if (game.someoneHit) Sound.blip();   // one blip per hit, even when Fireball hits everyone

  const prompt = document.getElementById('prompt');
  const btnA = document.getElementById('btnAttack');
  const btnS = document.getElementById('btnSpecial');
  const c = game.active;

  if (isPlayerTurn()) {
    const Cls = c.constructor;
    btnA.disabled = btnS.disabled = false;
    btnS.textContent = Cls.specialTarget === 'none' ? Cls.specialName : `${Cls.specialName} (${c.sp})`;
    btnA.classList.toggle('chosen', game.mode === 'attack');
    btnS.classList.toggle('chosen', game.mode === 'special');

    if (!game.mode) prompt.textContent = `${c}: choose an action`;
    else if (game.mode === 'attack') prompt.textContent = 'Tap an enemy to attack';
    else if (Cls.specialTarget === 'ally') prompt.textContent = 'Tap an ally to heal';
    else if (Cls.specialTarget === 'twoEnemies') prompt.textContent = `Tap two enemies (${game.picks.length}/2)`;
    else prompt.textContent = `Tap an enemy for ${Cls.specialName}`;
  } else {
    btnA.disabled = btnS.disabled = true;
    btnA.classList.remove('chosen');
    btnS.classList.remove('chosen');
    if (c && c.isEnemy) {
      btnS.textContent = 'Special';
      prompt.textContent = `${c} is attacking...`;
    } else {
      prompt.textContent = '';
    }
  }
}

// Every print() from characters.js and game.js lands here.
Log.handler = (msg, kind) => {
  const log = document.getElementById('log');
  if (!log) return;
  const line = document.createElement('div');
  if (kind) line.className = kind;
  else if (msg.includes('Has died')) line.className = 'death';
  line.textContent = msg;
  log.appendChild(line);
  while (log.childElementCount > 400) log.firstChild.remove();
  log.scrollTop = log.scrollHeight;
};

/* ---------- end screens ---------- */

function showVictory() {
  game.battleId++;
  Sound.startMusic();   // the theme returns for the ending
  app.innerHTML = `
    <section class="screen end win">
      <img class="victory-img" src="${VICTORY.image}" alt="">
      <h1>Victory!</h1>
      <p class="caption">${VICTORY.caption}</p>
      <div class="choices">
        <button class="btn big" data-act="title">Play Again</button>
      </div>
    </section>`;
}

function showDefeat() {
  game.battleId++;
  app.innerHTML = `
    <section class="screen end lose">
      <h1>The Fellowship<br>has fallen</h1>
      <div class="choices">
        <button class="btn big" data-act="retry">Try Again</button>
        <button class="btn big" data-act="title">Give Up</button>
      </div>
    </section>`;
}

/* ---------- taps ---------- */

const ACTIONS = {
  start: () => { Sound.blip(); showPartySelect(); },
  pick: el => togglePick(Number(el.dataset.i)),
  confirm: () => confirmParty(),
  continue: () => { Sound.blip(); nextStoryScreen(); },
  action: el => chooseAction(el.dataset.kind),
  target: el => tapUnit(el.dataset.side, Number(el.dataset.i)),
  retry: () => startEncounter(game.encounter, true),
  title: () => showTitle(),
};

app.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  ACTIONS[el.dataset.act](el);
});

showTitle();
