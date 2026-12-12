// EMBERFALL — bestiary of the drowned tower, relics and potions.
// Enemy move kinds: attack, defend, buff (Strength), debuff (Soaked/Exposed
// on the player), burn (Burn on player), summon, heal.
(function () {
  'use strict';
  var EF = (window.EF = window.EF || {});

  function e(id, name, glyph, hue, hp, tier, moves) {
    return { id: id, name: name, glyph: glyph, hue: hue, hp: hp, tier: tier, moves: moves };
  }
  function atk(dmg, hits) { return { kind: 'attack', dmg: dmg, hits: hits || 1 }; }
  function def(block) { return { kind: 'defend', block: block }; }
  function buff(str) { return { kind: 'buff', str: str }; }
  function deb(soak, expose) { return { kind: 'debuff', soak: soak || 0, expose: expose || 0 }; }

  var ENEMIES = [
    e('mirefrog', 'Mire Frog', '🐸', 130, 34, 1, [atk(6), atk(6), def(6), atk(9)]),
    e('reedimp', 'Reed Imp', '👺', 90, 28, 1, [atk(5, 2), deb(1, 0), atk(7)]),
    e('siltcrab', 'Silt Crab', '🦀', 20, 44, 1, [def(9), atk(8), atk(8), buff(1)]),
    e('lampmoth', 'Lamp Moth', '🦋', 45, 26, 1, [atk(4, 3), deb(0, 1), atk(8)]),
    e('boghound', 'Bog Hound', '🐺', 260, 40, 1, [atk(10), atk(6, 2), atk(10)]),
    e('drownedacolyte', 'Drowned Acolyte', '🧟', 190, 46, 2, [atk(9), deb(2, 0), atk(12), def(8)]),
    e('glassjelly', 'Glass Jelly', '🪼', 200, 38, 2, [atk(7, 2), buff(2), atk(11)]),
    e('rustsentinel', 'Rust Sentinel', '🤖', 30, 62, 2, [def(12), atk(13), atk(13), buff(2)]),
    e('emberbat', 'Ember Bat', '🦇', 0, 30, 2, [atk(6, 2), atk(6, 2), deb(1, 1)]),
    e('tidewraith', 'Tide Wraith', '👻', 220, 52, 2, [deb(2, 1), atk(14), atk(8, 2), def(10)]),
    e('choirhusk', 'Choir Husk', '💀', 280, 58, 3, [atk(12), atk(12), buff(3), atk(8, 3)]),
    e('floodknight', 'Flood Knight', '♞', 210, 78, 3, [def(14), atk(16), atk(10, 2), buff(2)]),
    e('ashserpent', 'Ash Serpent', '🐍', 15, 66, 3, [atk(11, 2), deb(2, 0), atk(17)]),
    // elites
    e('bellkeeper', 'The Bell Keeper', '🔔', 40, 105, 'elite',
      [atk(14), deb(2, 1), atk(9, 3), buff(3), atk(18)]),
    e('mirrormatriarch', 'Mirror Matriarch', '🪞', 300, 95, 'elite',
      [def(16), atk(15), atk(7, 3), deb(0, 2), atk(19)]),
    e('embercolossus', 'Ember Colossus', '🌋', 10, 125, 'elite',
      [buff(2), atk(17), atk(17), def(15), atk(12, 2)]),
    // boss — ends the run, one way or the other
    e('drownedlighthouse', 'The Drowned Lighthouse', '🗼', 230, 240, 'boss',
      [atk(16), deb(2, 1), atk(10, 3), buff(3), def(20), atk(24), atk(12, 2)]),
  ];
  var byId = {};
  ENEMIES.forEach(function (en) { byId[en.id] = en; });

  var RELICS = [
    { id: 'brasskey', name: 'Brass Stair Key', glyph: '🗝️', text: 'Start each combat with 6 Block.' },
    { id: 'oillamp', name: 'Everfull Oil Lamp', glyph: '🪔', text: 'Gain 1 extra Energy on turn 1.' },
    { id: 'siltboots', name: 'Silt Boots', glyph: '🥾', text: 'Heal 3 HP after each combat.' },
    { id: 'emberbead', name: 'Ember Bead', glyph: '🔴', text: 'Your Attacks deal +1 damage.' },
    { id: 'tidecoin', name: 'Tide Coin', glyph: '🪙', text: 'Gain 25% more Gold.' },
    { id: 'glassheart', name: 'Glass Heart', glyph: '🫀', text: 'Raise Max HP by 12.' },
    { id: 'wicktrimmer', name: 'Wick Trimmer', glyph: '✂️', text: 'Draw 1 extra card on turn 1.' },
    { id: 'saltward', name: 'Salt Ward', glyph: '🧂', text: 'Start each combat with 2 Bramble.' },
    { id: 'deeppocket', name: 'Deep Pocket', glyph: '🎒', text: 'Carry 1 extra potion.' },
    { id: 'stormlens', name: 'Storm Lens', glyph: '🔮', text: 'Enemies start combat with 1 Exposed.' },
  ];

  var POTIONS = [
    { id: 'emberdraught', name: 'Ember Draught', glyph: '🧪', text: 'Deal 14 damage to an enemy.', target: 'enemy', fx: { dmg: 14 } },
    { id: 'mistflask', name: 'Mist Flask', glyph: '⚗️', text: 'Gain 12 Block.', target: 'self', fx: { block: 12 } },
    { id: 'swifttea', name: 'Swift Tea', glyph: '🍵', text: 'Gain 2 Energy.', target: 'self', fx: { energy: 2 } },
    { id: 'heartsalve', name: 'Heart Salve', glyph: '🩹', text: 'Heal 10 HP.', target: 'self', fx: { heal: 10 } },
    { id: 'furyoil', name: 'Fury Oil', glyph: '🛢️', text: 'Gain 2 Strength.', target: 'self', fx: { str: 2 } },
  ];

  EF.ENEMIES = ENEMIES;
  EF.enemyById = byId;
  EF.RELICS = RELICS;
  EF.POTIONS = POTIONS;
})();
