// EMBERFALL — game engine: run state, branching map, turn-based combat,
// rewards, shop, rest sites and events. Pure logic; ui.js renders it.
(function () {
  'use strict';
  var EF = (window.EF = window.EF || {});

  var FLOORS = 15; // floor 15 is the boss — the room that ends the run

  function actOf(floor) { return floor <= 5 ? 1 : floor <= 10 ? 2 : 3; }
  EF.actOf = actOf;
  EF.FLOORS = FLOORS;

  // ---------- map ----------
  // Rows of nodes; each node links to 1-2 nodes on the next row.
  function genMap(rng) {
    var rows = [];
    for (var f = 1; f <= FLOORS; f++) {
      var count = f === FLOORS ? 1 : f === 1 ? 3 : rng.int(2, 4);
      var row = [];
      for (var i = 0; i < count; i++) {
        var type = 'battle';
        if (f === FLOORS) type = 'boss';
        else if (f === 8 || f === 13) type = rng.chance(0.6) ? 'rest' : 'battle';
        else if (f > 1) {
          var roll = rng.next();
          if (roll < 0.14) type = 'elite';
          else if (roll < 0.26) type = 'event';
          else if (roll < 0.36) type = 'shop';
          else if (roll < 0.46) type = 'rest';
        }
        row.push({ floor: f, col: i, cols: count, type: type, next: [], done: false });
      }
      rows.push(row);
    }
    // guarantee at least one shop and one elite per act band
    [3, 9].forEach(function (f) { rows[f - 1][0].type = 'shop'; });
    [5, 11].forEach(function (f) { rows[f - 1][rows[f - 1].length - 1].type = 'elite'; });
    for (var r = 0; r < rows.length - 1; r++) {
      var below = rows[r + 1];
      rows[r].forEach(function (node) {
        var center = Math.round((node.col / Math.max(1, node.cols - 1)) * (below.length - 1));
        var links = [center];
        if (rng.chance(0.55)) {
          var alt = center + (rng.chance(0.5) ? 1 : -1);
          if (alt >= 0 && alt < below.length && links.indexOf(alt) < 0) links.push(alt);
        }
        node.next = links.sort();
      });
      // every node below must be reachable from somewhere
      below.forEach(function (node, idx) {
        var reachable = rows[r].some(function (n) { return n.next.indexOf(idx) >= 0; });
        if (!reachable) {
          var nearest = rows[r].reduce(function (best, n) {
            return Math.abs(n.col - idx) < Math.abs(best.col - idx) ? n : best;
          }, rows[r][0]);
          nearest.next.push(idx);
          nearest.next.sort();
        }
      });
    }
    return rows;
  }

  // ---------- run ----------
  function newRun(seedText) {
    var rng = new EF.Rng(seedText);
    var G = {
      seed: seedText,
      rng: rng,
      screen: 'map',
      floor: 0,
      current: null, // {floor, col}
      map: genMap(rng),
      hp: 85, maxHp: 85, gold: 99,
      deck: EF.starterDeck(),
      relics: [], potions: [{ id: 'emberdraught' }],
      potionSlots: 2,
      combat: null, reward: null, shop: null, event: null,
      stats: { kills: 0, cardsTaken: 0, goldEarned: 0, startedAt: Date.now(), turns: 0 },
      log: [],
      over: false, victory: false,
    };
    return G;
  }

  function hasRelic(G, id) { return G.relics.some(function (r) { return r.id === id; }); }
  EF.hasRelic = hasRelic;

  function reachable(G) {
    if (!G.current) return G.map[0].map(function (n) { return { floor: 1, col: n.col }; });
    var node = G.map[G.current.floor - 1][G.current.col];
    return node.next.map(function (col) { return { floor: G.current.floor + 1, col: col }; });
  }
  EF.reachable = reachable;

  // ---------- combat setup ----------
  function enemyGroup(G, type) {
    var floor = G.floor;
    var tier = floor <= 5 ? 1 : floor <= 10 ? 2 : 3;
    function pool(t) { return EF.ENEMIES.filter(function (e) { return e.tier === t; }); }
    if (type === 'boss') return ['drownedlighthouse'];
    if (type === 'elite') return [G.rng.pick(pool('elite')).id];
    var count = floor === 1 ? 1 : G.rng.int(1, 3);
    if (floor <= 5) count = Math.min(count, 2);
    if (count === 3 && G.rng.chance(0.45)) count = 2;
    var group = [];
    for (var i = 0; i < count; i++) {
      var t = G.rng.chance(0.75) ? tier : Math.max(1, tier - 1);
      group.push(G.rng.pick(pool(t)).id);
    }
    return group;
  }

  function makeEnemy(G, id) {
    var base = EF.enemyById[id];
    var scale = 0.85 + (G.floor - 1) * 0.04;
    var hp = base.tier === 'boss' ? 235 : Math.round(base.hp * scale * (0.95 + G.rng.next() * 0.1));
    return {
      id: id, name: base.name, glyph: base.glyph, hue: base.hue,
      hp: hp, maxHp: hp, block: 0, str: 0,
      burn: 0, soak: 0, expose: 0, regen: 0, bramble: 0,
      moves: base.moves, moveIdx: G.rng.int(0, base.moves.length - 1),
      intent: null, dead: false, tier: base.tier,
    };
  }

  function rollIntent(G, en) {
    var move = en.moves[en.moveIdx % en.moves.length];
    // copy with slightly softened damage so the intent badge is always honest
    en.intent = move.kind === 'attack'
      ? { kind: 'attack', dmg: Math.max(1, Math.round(move.dmg * 0.85)), hits: move.hits }
      : move;
    en.moveIdx++;
  }

  function startCombat(G, type) {
    var ids = enemyGroup(G, type);
    var C = {
      type: type, turn: 0, energy: 0, maxEnergy: 3,
      drawPile: G.rng.shuffle(G.deck.map(function (d) { return { id: d.id, up: !!d.up }; })),
      hand: [], discard: [], exhaust: [],
      enemies: ids.map(function (id) { return makeEnemy(G, id); }),
      block: 0, str: 0, soak: 0, expose: 0, burn: 0, regen: 0, bramble: 0,
      powers: {}, cardsPlayed: 0, selected: -1, potionSelected: -1,
      fx: [], // floating combat text for the UI: {target, text, cls}
    };
    G.combat = C;
    if (hasRelic(G, 'brasskey')) C.block += 6;
    if (hasRelic(G, 'saltward')) C.bramble += 2;
    if (hasRelic(G, 'stormlens')) C.enemies.forEach(function (e) { e.expose += 1; });
    C.enemies.forEach(function (e) { rollIntent(G, e); });
    G.screen = 'combat';
    startPlayerTurn(G, true);
    return C;
  }

  function drawCards(G, n) {
    var C = G.combat;
    for (var i = 0; i < n; i++) {
      if (C.hand.length >= 10) return;
      if (C.drawPile.length === 0) {
        if (C.discard.length === 0) return;
        C.drawPile = G.rng.shuffle(C.discard);
        C.discard = [];
      }
      C.hand.push(C.drawPile.pop());
    }
  }

  function startPlayerTurn(G, first) {
    var C = G.combat;
    C.turn++;
    G.stats.turns++;
    C.block = 0;
    if (C.powers.stillwater) C.block += 4;
    if (C.powers.stillwater2) C.block += 6;
    if (C.regen > 0) { heal(G, C.regen); }
    if (C.burn > 0) { damagePlayer(G, C.burn, true); C.burn = Math.max(0, C.burn - 1); }
    C.energy = C.maxEnergy;
    if (C.powers.bellows) C.energy += 1;
    if (first && hasRelic(G, 'oillamp')) C.energy += 1;
    var draw = 5 + (C.powers.choir ? 1 : 0) + (first && hasRelic(G, 'wicktrimmer') ? 1 : 0);
    drawCards(G, draw);
    C.selected = -1; C.potionSelected = -1;
  }

  function heal(G, n) { G.hp = Math.min(G.maxHp, G.hp + n); }

  // damage to an enemy, honoring Exposed (+50%) and Block
  function damageEnemy(G, en, raw, isBurn) {
    if (en.dead) return 0;
    var dmg = raw;
    if (!isBurn && en.expose > 0) dmg = Math.floor(dmg * 1.5);
    var blocked = Math.min(en.block, dmg);
    en.block -= blocked;
    dmg -= blocked;
    en.hp -= dmg;
    G.combat.fx.push({ target: en, text: dmg > 0 ? '-' + dmg : 'Blocked', cls: isBurn ? 'burn' : 'dmg' });
    if (en.hp <= 0) {
      en.hp = 0; en.dead = true;
      G.stats.kills++;
      G.combat.fx.push({ target: en, text: 'SLAIN', cls: 'slain' });
    }
    return dmg;
  }

  function damagePlayer(G, raw, ignoreBlock) {
    var C = G.combat;
    var dmg = raw;
    if (!ignoreBlock && C.expose > 0) dmg = Math.floor(dmg * 1.5);
    if (!ignoreBlock) {
      var blocked = Math.min(C.block, dmg);
      C.block -= blocked;
      dmg -= blocked;
    }
    G.hp -= dmg;
    C.fx.push({ target: 'player', text: dmg > 0 ? '-' + dmg : 'Blocked', cls: 'hurt' });
    if (G.hp <= 0) { G.hp = 0; G.over = true; G.victory = false; G.screen = 'defeat'; }
    return dmg;
  }

  function applyFxToEnemy(G, en, fx) {
    if (fx.burn) en.burn += fx.burn;
    if (fx.soak) en.soak += fx.soak;
    if (fx.expose) en.expose += fx.expose;
  }

  function applySelfFx(G, fx) {
    var C = G.combat;
    if (fx.block) C.block += fx.block;
    if (fx.draw) drawCards(G, fx.draw);
    if (fx.energy) C.energy += fx.energy;
    if (fx.str) C.str += fx.str;
    if (fx.heal) heal(G, fx.heal);
    if (fx.regen) C.regen += fx.regen;
    if (fx.bramble) C.bramble += fx.bramble;
    if (fx.power) C.powers[fx.power] = true;
  }

  function cardPlayable(G, inst) {
    var card = EF.resolveCard(inst);
    return G.combat.energy >= card.cost;
  }

  // Play hand[handIdx]; targetIdx = enemy index for targeted cards.
  function playCard(G, handIdx, targetIdx) {
    var C = G.combat;
    var inst = C.hand[handIdx];
    if (!inst) return false;
    var card = EF.resolveCard(inst);
    if (C.energy < card.cost) return false;
    var targets = [];
    if (card.target === 'enemy') {
      var en = C.enemies[targetIdx];
      if (!en || en.dead) return false;
      targets = [en];
    } else if (card.target === 'all') {
      targets = C.enemies.filter(function (e) { return !e.dead; });
    }
    C.energy -= card.cost;
    C.hand.splice(handIdx, 1);
    C.cardsPlayed++;
    var fx = card.fx;
    targets.forEach(function (en) {
      if (fx.dmg) {
        var hits = fx.hits || 1;
        for (var h = 0; h < hits; h++) {
          var raw = fx.dmg + C.str + (hasRelic(G, 'emberbead') ? 1 : 0);
          if (C.soak > 0) raw = Math.floor(raw * 0.75);
          damageEnemy(G, en, Math.max(0, raw), false);
          if (en.dead) break;
        }
      }
      applyFxToEnemy(G, en, fx);
    });
    applySelfFx(G, fx);
    if (card.type === 'Attack' && C.powers.emberheart) C.block += 1;
    if (card.type === 'Attack' && C.powers.emberheart2) C.block += 2;
    if (card.type === 'Power' || fx.exhaust) C.exhaust.push(inst);
    else C.discard.push(inst);
    C.selected = -1;
    checkCombatEnd(G);
    return true;
  }

  function usePotion(G, potionIdx, targetIdx) {
    var C = G.combat;
    var pot = G.potions[potionIdx];
    if (!pot || !C) return false;
    var def = EF.POTIONS.filter(function (p) { return p.id === pot.id; })[0];
    if (def.target === 'enemy') {
      var en = C.enemies[targetIdx];
      if (!en || en.dead) return false;
      if (def.fx.dmg) damageEnemy(G, en, def.fx.dmg, false);
    } else {
      applySelfFx(G, def.fx);
    }
    G.potions.splice(potionIdx, 1);
    C.potionSelected = -1;
    checkCombatEnd(G);
    return true;
  }

  function enemyAct(G, en) {
    var C = G.combat;
    var move = en.intent;
    if (en.regen > 0) en.hp = Math.min(en.maxHp, en.hp + en.regen);
    if (!move) return;
    if (move.kind === 'attack') {
      var hits = move.hits || 1;
      for (var h = 0; h < hits; h++) {
        var raw = move.dmg + en.str;
        if (en.soak > 0) raw = Math.floor(raw * 0.75);
        var dealt = damagePlayer(G, Math.max(0, raw), false);
        if (C.bramble > 0 && dealt >= 0) damageEnemy(G, en, C.bramble, false);
        if (G.over || en.dead) return;
      }
    } else if (move.kind === 'defend') {
      en.block += move.block;
      C.fx.push({ target: en, text: '+' + move.block + ' Block', cls: 'block' });
    } else if (move.kind === 'buff') {
      en.str += move.str;
      C.fx.push({ target: en, text: '+' + move.str + ' Strength', cls: 'buff' });
    } else if (move.kind === 'debuff') {
      if (move.soak) C.soak += move.soak;
      if (move.expose) C.expose += move.expose;
      C.fx.push({ target: 'player', text: 'Weakened!', cls: 'debuff' });
    }
  }

  function endTurn(G) {
    var C = G.combat;
    if (!C || G.over) return;
    // discard hand
    C.discard = C.discard.concat(C.hand);
    C.hand = [];
    C.selected = -1; C.potionSelected = -1;
    // enemies burn, then act
    C.enemies.forEach(function (en) {
      if (en.dead) return;
      if (en.burn > 0) {
        var burnDmg = en.burn * (C.powers.lastlantern ? 2 : 1);
        damageEnemy(G, en, burnDmg, true);
        en.burn = Math.max(0, en.burn - 1);
      }
    });
    if (checkCombatEnd(G)) return;
    C.enemies.forEach(function (en) {
      if (!en.dead && !G.over) enemyAct(G, en);
    });
    if (G.over) return;
    if (checkCombatEnd(G)) return;
    // statuses tick down
    C.enemies.forEach(function (en) {
      en.block = 0;
      en.soak = Math.max(0, en.soak - 1);
      en.expose = Math.max(0, en.expose - 1);
      if (!en.dead) rollIntent(G, en);
    });
    C.soak = Math.max(0, C.soak - 1);
    C.expose = Math.max(0, C.expose - 1);
    startPlayerTurn(G, false);
  }

  function checkCombatEnd(G) {
    var C = G.combat;
    if (!C) return false;
    if (C.enemies.every(function (e) { return e.dead; })) {
      winCombat(G);
      return true;
    }
    return false;
  }

  function randomCardChoices(G, n) {
    var pool = EF.CARDS.filter(function (card) { return card.rarity !== 'starter'; });
    var choices = [];
    var guard = 0;
    while (choices.length < n && guard++ < 200) {
      var roll = G.rng.next();
      var rarity = roll < 0.58 ? 'common' : roll < 0.88 ? 'uncommon' : 'rare';
      var sub = pool.filter(function (card) { return card.rarity === rarity; });
      var pick = G.rng.pick(sub);
      if (!choices.some(function (ch) { return ch.id === pick.id; })) {
        choices.push({ id: pick.id, up: false });
      }
    }
    return choices;
  }

  function gainGold(G, base) {
    var amount = Math.round(base * (hasRelic(G, 'tidecoin') ? 1.25 : 1));
    G.gold += amount;
    G.stats.goldEarned += amount;
    return amount;
  }

  function randomRelic(G) {
    var left = EF.RELICS.filter(function (r) { return !hasRelic(G, r.id); });
    return left.length ? G.rng.pick(left) : null;
  }
  function gainRelic(G, relic) {
    if (!relic) return;
    G.relics.push(relic);
    if (relic.id === 'glassheart') { G.maxHp += 12; heal(G, 12); }
    if (relic.id === 'deeppocket') G.potionSlots += 1;
  }

  function winCombat(G) {
    var type = G.combat.type;
    heal(G, 5); // the lantern's warmth knits small wounds after a fight
    if (hasRelic(G, 'siltboots')) heal(G, 3);
    if (type === 'boss') {
      G.over = true; G.victory = true; G.screen = 'victory';
      return;
    }
    var gold = gainGold(G, type === 'elite' ? G.rng.int(38, 55) : G.rng.int(14, 28));
    var reward = {
      gold: gold,
      cards: randomCardChoices(G, 3),
      relic: type === 'elite' ? randomRelic(G) : (G.rng.chance(0.12) ? randomRelic(G) : null),
      potion: G.rng.chance(0.4) && G.potions.length < G.potionSlots
        ? G.rng.pick(EF.POTIONS) : null,
      taken: false,
    };
    G.reward = reward;
    G.screen = 'reward';
  }

  // ---------- node entry ----------
  var EVENTS = [
    { id: 'shrine', title: 'A Shrine of Dry Matches', glyph: '🕯️',
      text: 'Hundreds of matches, each lit once and drowned. One still feels warm.',
      choices: [
        { label: 'Strike the warm match (heal 12 HP)', apply: function (G) { heal(G, 12); return 'The flame holds. You feel steadier. +12 HP.'; } },
        { label: 'Pocket the matches (+45 Gold)', apply: function (G) { gainGold(G, 45); return 'Collectors pay well for dry things down here. +45 Gold.'; } },
      ] },
    { id: 'floodedvault', title: 'The Flooded Vault', glyph: '🏦',
      text: 'A vault door hangs open. Something glints below the black water.',
      choices: [
        { label: 'Dive for it (lose 8 HP, gain a relic)', apply: function (G) { G.hp = Math.max(1, G.hp - 8); var r = randomRelic(G); gainRelic(G, r); return r ? 'You surface clutching the ' + r.name + '.' : 'Only silt and old coins. +30 Gold.'; } },
        { label: 'Walk away dry', apply: function () { return 'Some doors are open for a reason.'; } },
      ] },
    { id: 'bell', title: 'A Bell With No Tower', glyph: '🔔',
      text: 'It rings once when you look away. Your lantern flame bends toward it.',
      choices: [
        { label: 'Ring it back (upgrade a random card)', apply: function (G) { var up = G.deck.filter(function (d) { return !d.up; }); if (up.length) { var d = G.rng.pick(up); d.up = true; return EF.cardById[d.id].name + ' was upgraded.'; } return 'Nothing left to sharpen.'; } },
        { label: 'Cover your ears (+30 Gold)', apply: function (G) { gainGold(G, 30); return 'The echo fades. Someone left coins as an offering. +30 Gold.'; } },
      ] },
    { id: 'gardener', title: 'The Sunken Gardener', glyph: '🌿',
      text: 'She tends reeds that grow through the floor. "Trade you," she says.',
      choices: [
        { label: 'Trade 40 Gold for a rare card', apply: function (G) { if (G.gold < 40) return 'You cannot afford her price.'; G.gold -= 40; var rare = G.rng.pick(EF.CARDS.filter(function (card) { return card.rarity === 'rare'; })); G.deck.push({ id: rare.id }); G.stats.cardsTaken++; return rare.name + ' joins your deck.'; } },
        { label: 'Help her prune (heal 8 HP)', apply: function (G) { heal(G, 8); return 'She presses a warm poultice into your hand. +8 HP.'; } },
      ] },
  ];

  function enterNode(G, floor, col) {
    var node = G.map[floor - 1][col];
    G.current = { floor: floor, col: col };
    G.floor = floor;
    node.done = true;
    if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
      startCombat(G, node.type);
    } else if (node.type === 'shop') {
      G.shop = {
        cards: randomCardChoices(G, 4).map(function (inst) {
          var rarity = EF.cardById[inst.id].rarity;
          return { inst: inst, price: rarity === 'rare' ? 150 : rarity === 'uncommon' ? 95 : 55, sold: false };
        }),
        relic: randomRelic(G), relicPrice: 160, relicSold: false,
        potion: G.rng.pick(EF.POTIONS), potionPrice: 45, potionSold: false,
        removePrice: 75, removed: false,
      };
      G.screen = 'shop';
    } else if (node.type === 'rest') {
      G.screen = 'rest';
    } else if (node.type === 'event') {
      var ev = G.rng.pick(EVENTS);
      G.event = { def: ev, result: null };
      G.screen = 'event';
    }
    return node;
  }

  EF.newRun = newRun;
  EF.enterNode = enterNode;
  EF.playCard = playCard;
  EF.usePotion = usePotion;
  EF.endTurn = endTurn;
  EF.cardPlayable = cardPlayable;
  EF.randomCardChoices = randomCardChoices;
  EF.randomRelic = randomRelic;
  EF.gainRelic = gainRelic;
  EF.gainGold = gainGold;
  EF.heal = heal;
  EF.startCombat = startCombat;
})();
