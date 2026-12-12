// EMBERFALL — card pool. Theme: lantern fire, flood water, tower shadow.
// fx keys: dmg, hits, block, draw, energy, burn, soak, expose, str, heal,
// regen, bramble, weakSelf, exhaust, retain. target: enemy | all | self.
(function () {
  'use strict';
  var EF = (window.EF = window.EF || {});

  function c(id, name, cost, type, rarity, target, text, fx, up) {
    return { id: id, name: name, cost: cost, type: type, rarity: rarity,
             target: target, text: text, fx: fx, up: up || null };
  }

  var CARDS = [
    // ---- starter ----
    c('spark', 'Lantern Spark', 1, 'Attack', 'starter', 'enemy',
      'Deal 6 damage.', { dmg: 6 },
      { text: 'Deal 9 damage.', fx: { dmg: 9 } }),
    c('guard', 'Oilcloth Guard', 1, 'Skill', 'starter', 'self',
      'Gain 5 Block.', { block: 5 },
      { text: 'Gain 8 Block.', fx: { block: 8 } }),
    c('flare', 'Signal Flare', 1, 'Attack', 'starter', 'enemy',
      'Deal 4 damage. Apply 2 Burn.', { dmg: 4, burn: 2 },
      { text: 'Deal 6 damage. Apply 3 Burn.', fx: { dmg: 6, burn: 3 } }),
    // ---- common attacks ----
    c('emberlash', 'Ember Lash', 1, 'Attack', 'common', 'enemy',
      'Deal 8 damage.', { dmg: 8 },
      { text: 'Deal 11 damage.', fx: { dmg: 11 } }),
    c('twinwick', 'Twin Wicks', 1, 'Attack', 'common', 'enemy',
      'Deal 4 damage twice.', { dmg: 4, hits: 2 },
      { text: 'Deal 6 damage twice.', fx: { dmg: 6, hits: 2 } }),
    c('douse', 'Douse', 1, 'Attack', 'common', 'enemy',
      'Deal 5 damage. Apply 2 Soaked.', { dmg: 5, soak: 2 },
      { text: 'Deal 8 damage. Apply 2 Soaked.', fx: { dmg: 8, soak: 2 } }),
    c('lanternswing', 'Lantern Swing', 2, 'Attack', 'common', 'enemy',
      'Deal 13 damage.', { dmg: 13 },
      { text: 'Deal 17 damage.', fx: { dmg: 17 } }),
    c('ashdart', 'Ash Dart', 0, 'Attack', 'common', 'enemy',
      'Deal 3 damage. Draw 1 card.', { dmg: 3, draw: 1 },
      { text: 'Deal 5 damage. Draw 1 card.', fx: { dmg: 5, draw: 1 } }),
    c('sweepflame', 'Sweeping Flame', 2, 'Attack', 'common', 'all',
      'Deal 8 damage to ALL enemies.', { dmg: 8 },
      { text: 'Deal 11 damage to ALL enemies.', fx: { dmg: 11 } }),
    c('brand', 'Brand of Cinders', 1, 'Attack', 'common', 'enemy',
      'Deal 6 damage. Apply 1 Exposed.', { dmg: 6, expose: 1 },
      { text: 'Deal 8 damage. Apply 2 Exposed.', fx: { dmg: 8, expose: 2 } }),
    c('kindling', 'Kindling Blow', 1, 'Attack', 'common', 'enemy',
      'Deal 5 damage. Gain 1 Energy.', { dmg: 5, energy: 1 },
      { text: 'Deal 8 damage. Gain 1 Energy.', fx: { dmg: 8, energy: 1 } }),
    // ---- common skills ----
    c('mistveil', 'Mist Veil', 1, 'Skill', 'common', 'self',
      'Gain 7 Block.', { block: 7 },
      { text: 'Gain 10 Block.', fx: { block: 10 } }),
    c('stoke', 'Stoke the Wick', 0, 'Skill', 'common', 'self',
      'Gain 1 Energy. Exhaust.', { energy: 1, exhaust: true },
      { cost: 0, text: 'Gain 2 Energy. Exhaust.', fx: { energy: 2, exhaust: true } }),
    c('deepbreath', 'Deep Breath', 1, 'Skill', 'common', 'self',
      'Draw 2 cards.', { draw: 2 },
      { text: 'Draw 3 cards.', fx: { draw: 3 } }),
    c('sootarmor', 'Soot Armor', 2, 'Skill', 'common', 'self',
      'Gain 13 Block.', { block: 13 },
      { text: 'Gain 17 Block.', fx: { block: 17 } }),
    c('warmhands', 'Warm Hands', 1, 'Skill', 'common', 'self',
      'Heal 4 HP. Exhaust.', { heal: 4, exhaust: true },
      { text: 'Heal 7 HP. Exhaust.', fx: { heal: 7, exhaust: true } }),
    c('sidestep', 'Floodwater Step', 1, 'Skill', 'common', 'self',
      'Gain 4 Block. Draw 1 card.', { block: 4, draw: 1 },
      { text: 'Gain 6 Block. Draw 1 card.', fx: { block: 6, draw: 1 } }),
    // ---- uncommon ----
    c('pyre', 'Pyre Offering', 2, 'Attack', 'uncommon', 'enemy',
      'Deal 10 damage. Apply 4 Burn.', { dmg: 10, burn: 4 },
      { text: 'Deal 13 damage. Apply 5 Burn.', fx: { dmg: 13, burn: 5 } }),
    c('riptide', 'Riptide Cut', 2, 'Attack', 'uncommon', 'all',
      'Deal 7 damage to ALL. Apply 1 Soaked to ALL.', { dmg: 7, soak: 1 },
      { text: 'Deal 10 damage to ALL. Apply 1 Soaked to ALL.', fx: { dmg: 10, soak: 1 } }),
    c('glassshard', 'Glass Shard', 1, 'Attack', 'uncommon', 'enemy',
      'Deal 4 damage 3 times.', { dmg: 4, hits: 3 },
      { text: 'Deal 5 damage 3 times.', fx: { dmg: 5, hits: 3 } }),
    c('nightoil', 'Night Oil', 1, 'Skill', 'uncommon', 'self',
      'Gain 2 Strength.', { str: 2 },
      { text: 'Gain 3 Strength.', fx: { str: 3 } }),
    c('thorncoat', 'Bramble Coat', 1, 'Skill', 'uncommon', 'self',
      'Gain 5 Block and 3 Bramble.', { block: 5, bramble: 3 },
      { text: 'Gain 8 Block and 4 Bramble.', fx: { block: 8, bramble: 4 } }),
    c('secondwind', 'Second Wind', 1, 'Skill', 'uncommon', 'self',
      'Gain 2 Regen. Draw 1 card.', { regen: 2, draw: 1 },
      { text: 'Gain 3 Regen. Draw 1 card.', fx: { regen: 3, draw: 1 } }),
    c('flashpowder', 'Flash Powder', 1, 'Skill', 'uncommon', 'all',
      'Apply 2 Soaked and 1 Exposed to ALL. Exhaust.',
      { soak: 2, expose: 1, exhaust: true },
      { text: 'Apply 3 Soaked and 2 Exposed to ALL. Exhaust.',
        fx: { soak: 3, expose: 2, exhaust: true } }),
    c('bellows', 'Bellows Heart', 1, 'Power', 'uncommon', 'self',
      'At the start of your turn, gain 1 Energy.', { power: 'bellows' },
      { cost: 0, text: 'At the start of your turn, gain 1 Energy.', fx: { power: 'bellows' } }),
    c('emberheart', 'Ember Heart', 1, 'Power', 'uncommon', 'self',
      'Whenever you play an Attack, gain 1 Block.', { power: 'emberheart' },
      { text: 'Whenever you play an Attack, gain 2 Block.', fx: { power: 'emberheart2' } }),
    c('tideledger', 'Tide Ledger', 2, 'Skill', 'uncommon', 'self',
      'Draw 3 cards. Gain 6 Block.', { draw: 3, block: 6 },
      { text: 'Draw 4 cards. Gain 8 Block.', fx: { draw: 4, block: 8 } }),
    c('drownbell', 'Drowning Bell', 2, 'Attack', 'uncommon', 'enemy',
      'Deal 9 damage. Apply 3 Soaked.', { dmg: 9, soak: 3 },
      { text: 'Deal 12 damage. Apply 4 Soaked.', fx: { dmg: 12, soak: 4 } }),
    // ---- rare ----
    c('inferno', 'Tower Inferno', 3, 'Attack', 'rare', 'all',
      'Deal 16 damage to ALL. Apply 3 Burn to ALL.', { dmg: 16, burn: 3 },
      { text: 'Deal 21 damage to ALL. Apply 4 Burn to ALL.', fx: { dmg: 21, burn: 4 } }),
    c('sunkenchoir', 'Sunken Choir', 2, 'Power', 'rare', 'self',
      'At the start of your turn, draw 1 extra card.', { power: 'choir' },
      { cost: 1, text: 'At the start of your turn, draw 1 extra card.', fx: { power: 'choir' } }),
    c('phoenixwick', 'Phoenix Wick', 2, 'Skill', 'rare', 'self',
      'Heal 12 HP. Gain 2 Strength. Exhaust.', { heal: 12, str: 2, exhaust: true },
      { text: 'Heal 16 HP. Gain 3 Strength. Exhaust.', fx: { heal: 16, str: 3, exhaust: true } }),
    c('glassstorm', 'Glass Storm', 2, 'Attack', 'rare', 'enemy',
      'Deal 3 damage 6 times.', { dmg: 3, hits: 6 },
      { text: 'Deal 4 damage 6 times.', fx: { dmg: 4, hits: 6 } }),
    c('lighthouse', 'Lighthouse Beam', 3, 'Attack', 'rare', 'enemy',
      'Deal 30 damage. Apply 2 Exposed.', { dmg: 30, expose: 2 },
      { text: 'Deal 38 damage. Apply 3 Exposed.', fx: { dmg: 38, expose: 3 } }),
    c('stillwater', 'Stillwater Stance', 2, 'Power', 'rare', 'self',
      'Gain 4 Block at the start of each turn.', { power: 'stillwater' },
      { text: 'Gain 6 Block at the start of each turn.', fx: { power: 'stillwater2' } }),
    c('lastlantern', 'The Last Lantern', 1, 'Power', 'rare', 'self',
      'Your Burn deals double damage.', { power: 'lastlantern' },
      { cost: 0, text: 'Your Burn deals double damage.', fx: { power: 'lastlantern' } }),
    c('floodgate', 'Floodgate', 2, 'Attack', 'rare', 'all',
      'Deal 12 damage to ALL. Gain 8 Block.', { dmg: 12, block: 8 },
      { text: 'Deal 16 damage to ALL. Gain 11 Block.', fx: { dmg: 16, block: 11 } }),
    c('cinderdance', 'Cinder Dance', 0, 'Attack', 'rare', 'enemy',
      'Deal 7 damage. Draw 1 card. Exhaust.', { dmg: 7, draw: 1, exhaust: true },
      { text: 'Deal 10 damage. Draw 2 cards. Exhaust.', fx: { dmg: 10, draw: 2, exhaust: true } }),
  ];

  var byId = {};
  CARDS.forEach(function (card) { byId[card.id] = card; });

  // A card instance in a deck: {id, up} — resolve to effective stats.
  function resolve(inst) {
    var base = byId[inst.id];
    if (!inst.up || !base.up) {
      return { id: base.id, name: base.name, cost: base.cost, type: base.type,
               rarity: base.rarity, target: base.target, text: base.text,
               fx: base.fx, up: false };
    }
    return { id: base.id, name: base.name + '+', cost: base.up.cost != null ? base.up.cost : base.cost,
             type: base.type, rarity: base.rarity, target: base.target,
             text: base.up.text, fx: base.up.fx, up: true };
  }

  EF.CARDS = CARDS;
  EF.cardById = byId;
  EF.resolveCard = resolve;
  EF.starterDeck = function () {
    return [
      { id: 'spark' }, { id: 'spark' }, { id: 'spark' }, { id: 'spark' },
      { id: 'guard' }, { id: 'guard' }, { id: 'guard' }, { id: 'guard' },
      { id: 'flare' }, { id: 'flare' },
    ];
  };
})();
