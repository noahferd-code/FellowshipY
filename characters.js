// characters.js
// JavaScript port of CharacterClass.py and Classes.py.
// The print() messages are the same ones the Python version wrote to the terminal;
// here they go to the on-screen game log instead.
'use strict';

/* ---------- helpers (Python's random module equivalents) ---------- */

function randint(a, b) {               // random.randint (inclusive on both ends)
  return a + Math.floor(Math.random() * (b - a + 1));
}

function choice(list) {                // random.choice
  return list[Math.floor(Math.random() * list.length)];
}

function shuffle(list) {               // random.shuffle (in place)
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

function modifier(score) {             // (score - 10) // 2  -- Python's // rounds down
  return Math.floor((score - 10) / 2);
}

// The game sets Log.handler so print() writes into the game log on screen.
const Log = { handler: msg => console.log(msg) };
// (kind is an optional style name for the log line, e.g. 'header')
function print(msg, kind) { Log.handler(String(msg), kind); }

// Shared "report other player health and change status if dead" block.
// (In Python this was copy-pasted into several methods.)
function reportHealth(other) {
  if (other.health > 0) {
    print(`${other.name} has ${other.health} health remaining`);
  } else {
    print(`${other.name} Has died, must it have ended this way?`);
    other.status = 'dead';
  }
}

/* ---------- CharacterClass.py ---------- */

class Character {
  constructor(name, scores) {
    this.name = name;
    this.health = scores.health;
    this.maxHealth = scores.health;    // new: needed to revive at half health
    this.stre = modifier(scores.str);
    this.dex = modifier(scores.dex);
    this.wis = modifier(scores.wis);
    this.cha = modifier(scores.cha);   // (charity)
    this.int = modifier(scores.int);
    this.ap = 1;
    this.sp = 2;
    this.maxSp = 2;
    this.status = 'neutral';
  }

  get className() { return this.constructor.className; }

  toString() { return `${this.name} the ${this.className}`; }

  isAlive() { return this.status !== 'dead'; }

  canAct() { return this.status !== 'dead' && this.status !== 'incapacitated'; }

  rollAttackDamage() {
    let damage = randint(1, 4) + this.stre;
    if (damage < 1) damage = 1;        // fix: original only fixed negatives, so 0 damage was possible
    return damage;
  }

  attack(other) {
    const damage = this.rollAttackDamage();
    other.health -= damage;
    print(`${this.name} attacked ${other.name} for ${damage} damage`);
    reportHealth(other);
  }
}

/* ---------- Classes.py: player classes ---------- */

// Each player class lists its stat ranges (the default arguments in the Python
// __init__). Fix: the Python defaults were rolled only once when the file loaded,
// so every character of the same class had identical stats. Now each character
// rolls its own.
function rollScores(ranges) {
  const scores = {};
  for (const [stat, range] of Object.entries(ranges)) {
    scores[stat] = Array.isArray(range) ? randint(range[0], range[1]) : range;
  }
  return scores;
}

const DEFAULT_RANGES = { health: [10, 15], str: [5, 15], dex: [0, 10], wis: [5, 20], cha: 20, int: [5, 20] };

class PlayerCharacter extends Character {
  constructor(name) {
    super(name, rollScores(new.target.statRanges));
  }
  // Every special checks SP first. Returns false when out of points so the
  // player can pick a different action instead of losing the turn.
  hasSp(outOfPointsMessage) {
    if (this.sp > 0) return true;
    print(outOfPointsMessage);
    return false;
  }
}

class Paladin extends PlayerCharacter {
  static className = 'Paladin';
  static sprite = 'Paladin';
  static statRanges = DEFAULT_RANGES;
  static specialName = 'Divine Smite';
  static specialTarget = 'enemy';

  // Special Ability (Divine_Smite)
  special(other) {
    if (!this.hasSp('not enough magic')) return false;
    const damage = Math.max(1, randint(1, 4) + (2 * this.wis));
    other.health -= damage;
    print(`${this.name} smote ${other.name} for ${damage} damage`);
    this.sp -= 1;
    reportHealth(other);               // fix: health used to be printed twice
    return true;
  }
}

class Cleric extends PlayerCharacter {
  static className = 'Cleric';
  static sprite = 'Cleric';
  static statRanges = DEFAULT_RANGES;
  static specialName = 'Heal';
  static specialTarget = 'ally';

  // Special Ability (Heal)
  special(other) {
    if (!this.hasSp('not enough first aid supplies')) return false;
    const roll = Math.max(1, randint(1, 4) + this.cha);
    const healing = Math.min(roll, other.maxHealth - other.health);  // fix: can't heal above max health
    other.health += healing;
    print(`${this.name} healed ${other.name} for ${healing} health`);
    print(`${other.name} now has ${other.health} health`);
    this.sp -= 1;
    return true;
  }
}

class Monk extends PlayerCharacter {
  static className = 'Monk';
  static sprite = 'Monk';
  static statRanges = { ...DEFAULT_RANGES, dex: [15, 20] };
  static specialName = 'Tackle';
  static specialTarget = 'enemy';

  // Special Ability (Tackle)
  special(other) {
    if (!this.hasSp('not enough stamina')) return false;
    if ((randint(0, 20) + other.stre) <= (randint(0, 20) + (this.stre * 2))) {
      other.status = 'incapacitated';
      print(`${this.name} tackled ${other.name}!!!`);
      print(`${other.name} can not move or attack!`);
      this.sp -= 1;
    } else {
      print(`${this.name} failed to tackle ${other.name}`);
    }
    return true;
  }
}

class Wizard extends PlayerCharacter {
  static className = 'Wizard';
  static sprite = 'Wizard';
  static statRanges = { health: [8, 12], str: [5, 10], dex: [0, 10], wis: [10, 20], cha: 20, int: [15, 20] };
  static specialName = 'Fireball';
  static specialTarget = 'allEnemies';

  // Special Ability
  special(others) {
    if (!this.hasSp('not enough magic points')) return false;
    const damage = Math.max(1, this.wis);   // fix: wisdom 0 or below used to do 0 or heal
    for (const other of others) other.health -= damage;
    print(`${this.name} hit everyone for ${damage} damage`);
    for (const other of others) reportHealth(other);  // fix: checks every enemy, not just the last
    this.sp -= 1;                                     // fix: never used up SP before
    return true;
  }
}

class Barbarian extends PlayerCharacter {
  static className = 'Barbarian';
  static sprite = 'Barbarian';
  static statRanges = { ...DEFAULT_RANGES, str: [15, 20] };
  static specialName = 'Giant Axe';
  static specialTarget = 'enemy';

  // Special Ability
  special(other) {
    if (!this.hasSp('not enough rage')) return false;  // fix: used to print this every time
    const damage = Math.max(1, randint(1, 4) + (2 * this.stre));
    other.health -= damage;
    print(`${this.name} hit ${other.name} with a giant axe for ${damage} damage`);
    this.sp -= 1;
    reportHealth(other);
    return true;
  }
}

class Sorcerer extends PlayerCharacter {
  static className = 'Sorcerer';
  static sprite = 'Sorcerer';
  static statRanges = DEFAULT_RANGES;
  static specialName = 'Charity';
  static specialTarget = 'allEnemies';

  // Special Ability
  special(others) {
    if (!this.hasSp('not enough charity')) return false;  // fix: had no SP check
    for (const other of others) other.health += 1;
    print(`${this.name} had charity`);
    print('all opponents healed by 1');
    this.sp -= 1;
    return true;
  }
}

class Fighter extends PlayerCharacter {
  static className = 'Fighter';
  static sprite = 'Knight';
  static statRanges = { ...DEFAULT_RANGES, str: [10, 15], dex: [10, 15] };
  static specialName = 'Double Strike';
  static specialTarget = 'twoEnemies';

  // Special Ability -- two strikes; both hit the same enemy if only one is left
  special(targets) {
    if (!this.hasSp('not enough stamina')) return false;
    for (const other of targets) {
      if (!other.isAlive()) continue;  // first strike already finished it off
      const damage = Math.max(1, randint(1, 4) + this.stre);
      other.health -= damage;
      print(`${this.name} smote ${other.name} for ${damage} damage`);
      reportHealth(other);
    }
    this.sp -= 1;
    return true;
  }
}

class Rogue extends PlayerCharacter {
  static className = 'Rogue';
  static sprite = 'Rogue';
  static statRanges = DEFAULT_RANGES;
  static specialName = 'Sneak Attack';
  static specialTarget = 'enemy';

  constructor(name) {
    super(name);
    this.hidden = false;
  }

  // Special Ability
  special(other) {
    if (!this.hasSp('not enough rage')) return false;  // fix: used to print this every time
    const damage = Math.max(1, randint(1, 4) + (2 * this.stre));
    other.health -= damage;
    print(`${this.name} snuck attack ${other.name} for ${damage} damage`);
    this.sp -= 1;
    reportHealth(other);               // fix: never marked enemies as dead
    return true;
  }
}

class Bard extends PlayerCharacter {
  static className = 'Bard';
  static sprite = 'Bard_Male';
  static statRanges = DEFAULT_RANGES;
  static specialName = 'Play Music';
  static specialTarget = 'none';

  // Special Ability -- placeholder until the real effect is designed
  special() {
    print('all are inspired by the music');
    return true;
  }
}

/* ---------- Classes.py: enemy classes ---------- */

class Goblin extends Character {
  static className = 'Goblin';
  static sprite = 'Goblin';
  static names = ['Chuck', 'Cheddar', 'Charlie', 'Chico', 'Chandler', 'Churro', 'Chump', 'Charvik', 'Chucks brother', 'Choliver Chuntington'];

  constructor(name) {
    super(name, { health: randint(5, 10), str: randint(0, 10), dex: randint(0, 10), wis: randint(5, 20), cha: randint(0, 10), int: randint(0, 5) });
    this.isEnemy = true;
  }
}

// New: twice a goblin's health (10-20) and twice its damage.
class Orc extends Character {
  static className = 'Orc';
  static sprite = 'Orc';
  static names = ['Grog', 'Gristle', 'Grumbles', 'Gravel', 'Grubby', 'Gnash', 'Grimsby', 'Grunt'];

  constructor(name) {
    super(name, { health: randint(10, 20), str: randint(0, 10), dex: randint(0, 10), wis: randint(5, 20), cha: randint(0, 10), int: randint(0, 5) });
    this.isEnemy = true;
  }

  rollAttackDamage() { return super.rollAttackDamage() * 2; }
}

// New: 40 health, hits for 18-22 (doubled from the original 9-11).
class Troll extends Character {
  static className = 'Troll';
  static sprite = 'Troll';
  static names = ['Trevor'];

  constructor(name) {
    super(name, { health: 40, str: 20, dex: 5, wis: 5, cha: 5, int: 3 });
    this.isEnemy = true;
  }

  rollAttackDamage() { return randint(9, 11) * 2; }
}
