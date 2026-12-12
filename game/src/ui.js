// EMBERFALL — rendering, input, screenshot scenes and the autopilot self-test.
(function () {
  'use strict';
  var EF = (window.EF = window.EF || {});
  var stage = document.getElementById('stage');
  var G = null;
  var overlayMode = null; // 'deck' | 'help' | 'upgrade' | 'remove' | 'draw' | 'discard'
  var overlayCb = null;

  var NODE_ICONS = { battle: '⚔️', elite: '👹', rest: '🏕️', shop: '🛒', event: '❓', boss: '🗼' };
  var NODE_NAMES = { battle: 'Battle', elite: 'Elite', rest: 'Rest Site', shop: 'Shop', event: 'Mystery', boss: 'THE BOSS' };
  var CARD_ART = {
    Attack: '🔥', Skill: '🌊', Power: '🏮',
  };
  var ART_BY_ID = {
    spark: '🕯️', guard: '🧥', flare: '🎆', emberlash: '🔥', twinwick: '🕯️',
    douse: '💧', lanternswing: '🏮', ashdart: '🌫️', sweepflame: '🌋', brand: '♨️',
    kindling: '🪵', mistveil: '🌫️', stoke: '💨', deepbreath: '🌬️', sootarmor: '🛡️',
    warmhands: '🤲', sidestep: '🌊', pyre: '🔥', riptide: '🌀', glassshard: '🔪',
    nightoil: '🛢️', thorncoat: '🌵', secondwind: '🍃', flashpowder: '✨',
    bellows: '🫁', emberheart: '❤️‍🔥', tideledger: '📖', drownbell: '🔔',
    inferno: '🌋', sunkenchoir: '🎵', phoenixwick: '🦅', glassstorm: '💎',
    lighthouse: '🗼', stillwater: '🧘', lastlantern: '🏮', floodgate: '🌊',
    cinderdance: '💃',
  };

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  }
  function actName(floor) {
    return ['I — The Flooded Stairs', 'II — The Choir Galleries', 'III — The Drowned Crown'][EF.actOf(floor) - 1];
  }
  function fmtTime(ms) {
    var s = Math.floor(ms / 1000);
    return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
  }

  function embers() {
    var html = '';
    for (var i = 0; i < 26; i++) {
      var left = (i * 37.7) % 100;
      var size = 3 + (i % 4) * 2;
      var dur = 7 + (i % 7);
      var delay = -(i * 0.83 % 9);
      html += '<div class="ember" style="left:' + left + '%;width:' + size + 'px;height:' + size +
        'px;animation-duration:' + dur + 's;animation-delay:' + delay + 's"></div>';
    }
    return html;
  }

  function topbar() {
    if (!G) return '';
    var relics = G.relics.map(function (r) {
      return '<span class="relic-chip" title="' + esc(r.name + ' — ' + r.text) + '">' + r.glyph + '</span>';
    }).join('');
    var potions = G.potions.map(function (p, i) {
      var def = EF.POTIONS.filter(function (x) { return x.id === p.id; })[0];
      var armed = G.combat && G.combat.potionSelected === i;
      return '<span class="potion-chip' + (armed ? ' armed' : '') + '" data-act="potion" data-i="' + i +
        '" title="' + esc(def.name + ' — ' + def.text) + '">' + def.glyph + '</span>';
    }).join('');
    return '<div id="topbar">' +
      '<span class="brand">🏮 EMBERFALL</span>' +
      '<span class="stat">❤️ <b>' + G.hp + '/' + G.maxHp + '</b></span>' +
      '<span class="stat">🪙 <b>' + G.gold + '</b> Gold</span>' +
      '<span class="stat">🗼 Floor <b>' + Math.max(1, G.floor) + '/' + EF.FLOORS + '</b></span>' +
      '<span class="stat">Act ' + ['I','II','III'][EF.actOf(Math.max(1, G.floor)) - 1] + '</span>' +
      relics + potions +
      '<span class="spacer"></span>' +
      '<span class="stat" title="Run seed">Seed <b>' + esc(G.seed) + '</b></span>' +
      '<button class="bar-btn" data-act="deck">🃏 Deck (' + G.deck.length + ')</button>' +
      '<button class="bar-btn" data-act="mute">' + (EF.sfx.isMuted() ? '🔇' : '🔊') + '</button>' +
      '</div>';
  }

  function cardHtml(inst, attrs) {
    var card = EF.resolveCard(inst);
    var cls = 'card ' + card.type.toLowerCase() + (card.rarity === 'rare' ? ' rare' : '');
    return '<div class="' + cls + '" ' + (attrs || '') + '>' +
      '<div class="cost">' + card.cost + '</div>' +
      '<div class="cname">' + esc(card.name) + '</div>' +
      '<div class="art">' + (ART_BY_ID[card.id] || CARD_ART[card.type]) + '</div>' +
      '<div class="ctype">' + card.type + '</div>' +
      '<div class="ctext">' + esc(card.text) + '</div>' +
      '<div class="rarity">' + card.rarity + '</div></div>';
  }

  function statusChips(o, isPlayer) {
    var chips = '';
    if (o.block > 0) chips += '<span class="status block">🛡️ Block ' + o.block + '</span>';
    if (o.str > 0) chips += '<span class="status good">💪 Strength ' + o.str + '</span>';
    if (o.burn > 0) chips += '<span class="status burn">🔥 Burn ' + o.burn + '</span>';
    if (o.soak > 0) chips += '<span class="status bad">💧 Soaked ' + o.soak + '</span>';
    if (o.expose > 0) chips += '<span class="status bad">🎯 Exposed ' + o.expose + '</span>';
    if (o.regen > 0) chips += '<span class="status good">🌿 Regen ' + o.regen + '</span>';
    if (o.bramble > 0) chips += '<span class="status good">🌵 Bramble ' + o.bramble + '</span>';
    if (isPlayer && G.combat) {
      Object.keys(G.combat.powers).forEach(function (p) {
        chips += '<span class="status good">🏮 ' + p + '</span>';
      });
    }
    return '<div class="status-row">' + chips + '</div>';
  }

  function intentText(en) {
    var m = en.intent;
    if (!m) return '';
    if (m.kind === 'attack') {
      var dmg = m.dmg + en.str;
      if (en.soak > 0) dmg = Math.floor(dmg * 0.75);
      return { text: '⚔️ Intent: Attack ' + dmg + (m.hits > 1 ? ' ×' + m.hits : ''), calm: false };
    }
    if (m.kind === 'defend') return { text: '🛡️ Intent: Defend +' + m.block, calm: true };
    if (m.kind === 'buff') return { text: '💪 Intent: Strength +' + m.str, calm: true };
    if (m.kind === 'debuff') return { text: '💧 Intent: Soak / Expose you', calm: true };
    return { text: '❓ Intent: Unknown', calm: true };
  }

  function renderCombat() {
    var C = G.combat;
    var targeted = C.selected >= 0 || C.potionSelected >= 0;
    var html = '<div id="turn-banner">— TURN ' + C.turn + ' · ' +
      (C.type === 'boss' ? 'THE DROWNED LIGHTHOUSE' : C.type === 'elite' ? 'ELITE ENCOUNTER' : 'BATTLE') + ' —</div>';
    html += '<div id="battlefield"><div class="floor-line"></div>';
    // player
    html += '<div class="combatant" style="left:6%">' +
      '<div class="intent calm">🏮 Lantern Keeper</div><br>' +
      '<span class="figure">🧙</span>' +
      '<div class="name">You, the Keeper</div>' +
      '<div class="hpbar player"><div class="fill" style="width:' + (100 * G.hp / G.maxHp) + '%"></div>' +
      '<div class="hptext">❤️ ' + G.hp + ' / ' + G.maxHp + '</div></div>' +
      statusChips(C, true) + '</div>';
    // enemies
    var n = C.enemies.length;
    C.enemies.forEach(function (en, i) {
      var left = n === 1 ? 62 : n === 2 ? 48 + i * 27 : 40 + i * 21;
      var intent = intentText(en);
      html += '<div class="combatant enemy' + (en.dead ? ' dead' : '') +
        (targeted && !en.dead ? ' targetable' : '') + '" style="left:' + left + '%" data-act="enemy" data-i="' + i + '">' +
        (en.dead ? '<div class="intent calm">💀 Slain</div>' :
          '<div class="intent' + (intent.calm ? ' calm' : '') + '">' + intent.text + '</div>') + '<br>' +
        '<span class="figure" style="filter:drop-shadow(0 0 26px hsla(' + en.hue + ',85%,60%,.55))">' + en.glyph + '</span>' +
        '<div class="name">' + esc(en.name) + '</div>' +
        '<div class="hpbar"><div class="fill" style="width:' + (100 * en.hp / en.maxHp) + '%"></div>' +
        '<div class="hptext">❤️ ' + en.hp + ' / ' + en.maxHp + '</div></div>' +
        statusChips(en, false) + '</div>';
    });
    html += '</div>';
    // hint
    var hint = '';
    if (C.selected >= 0) hint = '🎯 Choose a target — click an enemy (Esc to cancel)';
    else if (C.potionSelected >= 0) hint = '🎯 Choose a target for the potion (Esc to cancel)';
    if (hint) html += '<div id="hint">' + hint + '</div>';
    // hand zone
    html += '<div id="hand-zone">';
    html += '<div id="energy-orb"><div class="num">' + C.energy + '/' + C.maxEnergy + '</div><div class="lbl">ENERGY</div></div>';
    html += '<div class="pile" id="draw-pile" data-act="pile" data-pile="draw"><div class="count">' + C.drawPile.length +
      '</div><div class="lbl">Draw Pile</div></div>';
    html += '<div class="pile" id="exhaust-pile" data-act="pile" data-pile="exhaust"><div class="count">' + C.exhaust.length +
      '</div><div class="lbl">Exhaust</div></div>';
    html += '<div class="pile" id="discard-pile" data-act="pile" data-pile="discard"><div class="count">' + C.discard.length +
      '</div><div class="lbl">Discard</div></div>';
    html += '<button id="end-turn" data-act="endturn">End Turn ⏭️</button>';
    html += '<div id="hand">';
    C.hand.forEach(function (inst, i) {
      var card = EF.resolveCard(inst);
      var playable = C.energy >= card.cost;
      var attrs = 'data-act="card" data-i="' + i + '" style="transform:rotate(' +
        ((i - (C.hand.length - 1) / 2) * 2.2) + 'deg)"';
      var h = cardHtml(inst, attrs);
      if (!playable) h = h.replace('class="card', 'class="card unplayable');
      if (C.selected === i) h = h.replace('class="card', 'class="card selected');
      html += h;
    });
    html += '</div></div>';
    return html;
  }

  function renderMap() {
    var open = EF.reachable(G);
    function isOpen(f, c) { return open.some(function (o) { return o.floor === f && o.col === c; }); }
    var W = 880, H = 700;
    function pos(node) {
      var x = (node.col + 1) / (node.cols + 1) * W;
      var y = H - 44 - (node.floor - 1) / (EF.FLOORS - 1) * (H - 96);
      return { x: x, y: y };
    }
    var lines = '';
    G.map.forEach(function (row) {
      row.forEach(function (node) {
        var a = pos(node);
        node.next.forEach(function (col) {
          var b = pos(G.map[node.floor][col]);
          var hot = G.current && G.current.floor === node.floor && G.current.col === node.col;
          lines += '<line x1="' + a.x + '" y1="' + a.y + '" x2="' + b.x + '" y2="' + b.y +
            '" stroke="' + (hot ? '#ffb35c' : 'rgba(150,190,210,.4)') + '" stroke-width="' + (hot ? 3.5 : 2) +
            '" stroke-dasharray="6 6"/>';
        });
      });
    });
    var nodes = '';
    G.map.forEach(function (row) {
      row.forEach(function (node) {
        var p = pos(node);
        var cls = 'map-node' + (node.type === 'boss' ? ' boss' : '') +
          (node.done ? ' done' : '') +
          (G.current && G.current.floor === node.floor && G.current.col === node.col ? ' current' : '') +
          (isOpen(node.floor, node.col) ? ' open' : '');
        nodes += '<div class="' + cls + '" style="left:' + (100 * p.x / W) + '%;top:' + (100 * p.y / H) +
          '%" data-act="node" data-f="' + node.floor + '" data-c="' + node.col + '" title="Floor ' +
          node.floor + ' — ' + NODE_NAMES[node.type] + '">' + NODE_ICONS[node.type] + '</div>';
      });
    });
    var legend = Object.keys(NODE_NAMES).map(function (t) {
      return '<div class="legend-row"><span class="legend-ico">' + NODE_ICONS[t] + '</span>' + NODE_NAMES[t] + '</div>';
    }).join('');
    return '<div class="screen"><div id="map-wrap">' +
      '<div id="map-side"><h2>🗺️ The Descent</h2>' +
      '<p>Act ' + actName(Math.max(1, G.floor + 1)) + '.<br>Choose a glowing room. ' +
      'Every path ends at the Drowned Lighthouse on floor ' + EF.FLOORS + ' — kill it, or the tower keeps your light.</p>' +
      legend +
      '<p style="margin-top:16px">❤️ HP carries between rooms.<br>Death is permanent. Choose well, Keeper.</p></div>' +
      '<div id="map-area"><svg width="100%" height="100%" viewBox="0 0 ' + W + ' ' + H +
      '" preserveAspectRatio="none" style="position:absolute;inset:0">' + lines + '</svg>' + nodes + '</div>' +
      '</div></div>';
  }

  function renderReward() {
    var R = G.reward;
    var loot = '<span class="loot">🪙 +' + R.gold + ' Gold</span>';
    if (R.relic) loot += '<span class="loot">' + R.relic.glyph + ' Relic: <b>' + esc(R.relic.name) + '</b> — ' + esc(R.relic.text) + '</span>';
    if (R.potion) loot += '<span class="loot">' + R.potion.glyph + ' Potion: <b>' + esc(R.potion.name) + '</b></span>';
    var cards = R.cards.map(function (inst, i) {
      return cardHtml(inst, 'data-act="reward-card" data-i="' + i + '"');
    }).join('');
    return '<div class="screen center-screen"><h2>🏆 Victory!</h2>' +
      '<div class="loot-row">' + loot + '</div>' +
      '<div class="sub">Add one card to your deck — or skip to keep it lean.</div>' +
      '<div class="choice-row">' + cards + '</div>' +
      '<button class="ghost-btn" data-act="reward-skip">Skip card →</button></div>';
  }

  function renderShop() {
    var S = G.shop;
    var cards = S.cards.map(function (item, i) {
      var afford = G.gold >= item.price;
      return '<div class="' + (item.sold || !afford ? 'sold' : '') + '">' +
        cardHtml(item.inst, 'data-act="shop-card" data-i="' + i + '"') +
        '<div class="price">🪙 ' + item.price + (item.sold ? ' · SOLD' : '') + '</div></div>';
    }).join('');
    var extras = '';
    if (S.relic) {
      extras += '<span class="loot' + (S.relicSold || G.gold < S.relicPrice ? ' sold' : '') +
        '" data-act="shop-relic" style="cursor:pointer">' + S.relic.glyph + ' <b>' + esc(S.relic.name) +
        '</b> — ' + esc(S.relic.text) + ' · 🪙 ' + S.relicPrice + '</span>';
    }
    extras += '<span class="loot' + (S.potionSold || G.gold < S.potionPrice ? ' sold' : '') +
      '" data-act="shop-potion" style="cursor:pointer">' + S.potion.glyph + ' <b>' + esc(S.potion.name) +
      '</b> — ' + esc(S.potion.text) + ' · 🪙 ' + S.potionPrice + '</span>';
    extras += '<span class="loot' + (S.removed || G.gold < S.removePrice ? ' sold' : '') +
      '" data-act="shop-remove" style="cursor:pointer">🗑️ Remove a card from your deck · 🪙 ' + S.removePrice + '</span>';
    return '<div class="screen center-screen"><h2>🛒 The Drowned Peddler</h2>' +
      '<div class="sub">"Dry goods, Keeper. Nothing here has ever been wet. Probably."</div>' +
      '<div class="choice-row">' + cards + '</div>' +
      '<div class="loot-row">' + extras + '</div>' +
      '<button class="big-btn" data-act="leave">Leave Shop →</button></div>';
  }

  function renderRest() {
    var healAmt = Math.floor(G.maxHp * 0.3);
    return '<div class="screen center-screen"><h2>🏕️ Rest Site</h2>' +
      '<div class="sub">A dry ledge above the floodline. Your lantern steadies. ' +
      'Rest to recover, or spend the quiet sharpening a card.</div>' +
      '<div class="choice-row">' +
      '<button class="big-btn" data-act="rest-heal">😴 Rest — heal ' + healAmt + ' HP</button>' +
      '<button class="ghost-btn" data-act="rest-upgrade" style="font-size:20px;padding:14px 34px">🔨 Upgrade a card</button>' +
      '</div></div>';
  }

  function renderEvent() {
    var E = G.event;
    if (E.result) {
      return '<div class="screen center-screen"><h2>' + E.def.glyph + ' ' + esc(E.def.title) + '</h2>' +
        '<div class="sub">' + esc(E.result) + '</div>' +
        '<button class="big-btn" data-act="leave">Continue →</button></div>';
    }
    var choices = E.def.choices.map(function (ch, i) {
      return '<button class="ghost-btn" data-act="event-choice" data-i="' + i + '">' + esc(ch.label) + '</button>';
    }).join('');
    return '<div class="screen center-screen"><h2>' + E.def.glyph + ' ' + esc(E.def.title) + '</h2>' +
      '<div class="sub">' + esc(E.def.text) + '</div>' +
      '<div style="display:flex;flex-direction:column;gap:14px">' + choices + '</div></div>';
  }

  function renderEnd(victory) {
    var mins = fmtTime(Date.now() - G.stats.startedAt);
    return '<div class="screen center-screen">' +
      '<div style="font-size:96px">' + (victory ? '🏮' : '🌊') + '</div>' +
      '<h2>' + (victory ? 'THE LIGHT RETURNS' : 'THE TOWER KEEPS YOUR LIGHT') + '</h2>' +
      '<div class="sub">' + (victory
        ? 'The Drowned Lighthouse cracks, and dawn pours down the stairs. The descent is over — this time.'
        : 'Your lantern sinks below the black water on floor ' + G.floor + '. The tower waits for the next Keeper.') + '</div>' +
      '<div class="stats-grid">' +
      '<span>Floors descended</span><b>' + G.floor + ' / ' + EF.FLOORS + '</b>' +
      '<span>Enemies slain</span><b>' + G.stats.kills + '</b>' +
      '<span>Cards collected</span><b>' + G.deck.length + ' in deck</b>' +
      '<span>Gold earned</span><b>' + G.stats.goldEarned + '</b>' +
      '<span>Turns taken</span><b>' + G.stats.turns + '</b>' +
      '<span>Run time</span><b>' + mins + '</b>' +
      '<span>Seed</span><b>' + esc(G.seed) + '</b></div>' +
      '<button class="big-btn" data-act="again">🔁 New Descent</button></div>';
  }

  function renderTitle() {
    return '<div class="screen" id="title-screen">' +
      '<div class="lantern">🏮</div>' +
      '<h1>EMBERFALL</h1><h2>THE LANTERN DESCENT</h2>' +
      '<p>A roguelike deckbuilder. Carry the last lantern down 15 floors of a drowned tower: ' +
      'draft fire, water and shadow cards, read every enemy\'s intent, spend your Energy wisely — ' +
      'and face the Drowned Lighthouse, the room that ends the run.</p>' +
      '<button class="big-btn" data-act="start">▶ Start the Descent</button>' +
      '<button class="ghost-btn" data-act="help">📖 How to Play</button>' +
      '<p style="font-size:14.5px;color:#9db8c6">Mouse: click a card, then a target · Keys 1–9 play cards · E / Space end turn · D deck · M map · Esc close</p>' +
      '</div>';
  }

  function overlayHtml() {
    if (!overlayMode) return '<div id="overlay"></div>';
    var title = '', body = '';
    if (overlayMode === 'help') {
      title = '📖 How to Play';
      body = '<div class="help">' +
        '<p><b>Goal.</b> Descend 15 floors of branching rooms and destroy the Drowned Lighthouse. HP persists between rooms; death ends the run.</p>' +
        '<p><b>Combat.</b> Each turn you draw 5 cards and gain 3 Energy. Click a card — Attacks ask for a target, Skills and Powers resolve at once. The badge above each enemy is its <b>Intent</b>: exactly what it will do when you end your turn.</p>' +
        '<p><b>Status.</b> 🔥 Burn ticks damage each turn. 💧 Soaked cuts attack damage by 25%. 🎯 Exposed makes the victim take 50% more. 🛡️ Block absorbs damage and fades each turn. 💪 Strength adds damage to every hit. 🌵 Bramble reflects damage.</p>' +
        '<p><b>Deckbuilding.</b> After each victory pick 1 of 3 cards (or skip). Elites drop relics. Shops sell cards, relics, potions and card removal. Rest sites heal or upgrade. Events are a gamble.</p>' +
        '<p><b>Keys.</b> 1–9 select/play a card in hand · E or Space end turn · D view deck · M view map · Esc close / cancel.</p></div>';
    } else {
      var list = G.deck, pickable = false;
      if (overlayMode === 'deck') title = '🃏 Your Deck (' + G.deck.length + ' cards)';
      if (overlayMode === 'upgrade') { title = '🔨 Choose a card to upgrade'; pickable = true; }
      if (overlayMode === 'remove') { title = '🗑️ Choose a card to remove'; pickable = true; }
      if (overlayMode === 'draw') { title = '🂠 Draw Pile (' + G.combat.drawPile.length + ')'; list = G.combat.drawPile; }
      if (overlayMode === 'discard') { title = '♻️ Discard Pile (' + G.combat.discard.length + ')'; list = G.combat.discard; }
      if (overlayMode === 'exhaust') { title = '🔥 Exhaust Pile (' + G.combat.exhaust.length + ')'; list = G.combat.exhaust; }
      var sorted = list.map(function (inst, i) { return { inst: inst, i: i }; })
        .sort(function (a, b) { return EF.resolveCard(a.inst).name.localeCompare(EF.resolveCard(b.inst).name); });
      body = '<div class="deck-grid">' + sorted.map(function (entry) {
        var h = cardHtml(entry.inst, pickable ? 'data-act="overlay-pick" data-i="' + entry.i + '"' : '');
        if (pickable) h = h.replace('class="card', 'class="card pickable');
        return h;
      }).join('') + '</div>';
      if (!list.length) body = '<div class="help" style="text-align:center">Empty.</div>';
    }
    return '<div id="overlay" class="open"><h2>' + title + '</h2>' + body +
      '<div class="close-row"><button class="big-btn" data-act="overlay-close">Close (Esc)</button></div></div>';
  }

  function render() {
    var html = embers();
    if (!G) {
      html += renderTitle();
    } else {
      html += topbar();
      if (G.screen === 'combat') html += renderCombat();
      else if (G.screen === 'map') html += renderMap();
      else if (G.screen === 'reward') html += renderReward();
      else if (G.screen === 'shop') html += renderShop();
      else if (G.screen === 'rest') html += renderRest();
      else if (G.screen === 'event') html += renderEvent();
      else if (G.screen === 'victory') html += renderEnd(true);
      else if (G.screen === 'defeat') html += renderEnd(false);
    }
    html += overlayHtml();
    stage.innerHTML = html;
    showFx();
  }

  // floating combat text + screen shake from engine events
  function showFx() {
    if (!G || !G.combat || !G.combat.fx.length) return;
    var fx = G.combat.fx.splice(0, G.combat.fx.length);
    var hurt = fx.some(function (f) { return f.target === 'player' && f.cls === 'hurt' && f.text[0] === '-'; });
    if (hurt) {
      stage.classList.remove('shake');
      void stage.offsetWidth;
      stage.classList.add('shake');
      EF.sfx.hurt();
    }
    fx.forEach(function (f, i) {
      var el = document.createElement('div');
      el.className = 'float-text';
      el.textContent = f.text;
      el.style.color = f.cls === 'dmg' ? '#ffd27a' : f.cls === 'burn' ? '#ff8a2a' :
        f.cls === 'hurt' ? '#ff6b6b' : f.cls === 'slain' ? '#ffe9a8' : '#a8dcff';
      var x = 16, y = 300;
      if (f.target !== 'player') {
        var idx = G.combat.enemies.indexOf(f.target);
        var n = G.combat.enemies.length;
        x = (n === 1 ? 62 : n === 2 ? 48 + idx * 27 : 40 + idx * 21) + 6;
        y = 250;
      }
      el.style.left = 'calc(' + x + '% + ' + (i % 3) * 26 + 'px)';
      el.style.top = (y - Math.floor(i / 3) * 30) + 'px';
      stage.appendChild(el);
      setTimeout(function () { el.remove(); }, 1200);
    });
  }

  function afterAction() {
    render();
    if (G && G.screen === 'victory') EF.sfx.win();
    if (G && G.screen === 'defeat') EF.sfx.lose();
    if (G && G.screen === 'reward') EF.sfx.coin();
  }

  function startRun(seed) {
    G = EF.newRun(seed || ('EMBER-' + Math.floor(Math.random() * 90000 + 10000)));
    EF.sfx.click();
    render();
  }

  function tryPlayCard(i) {
    var C = G.combat;
    var inst = C.hand[i];
    if (!inst) return;
    var card = EF.resolveCard(inst);
    if (C.energy < card.cost) { EF.sfx.click(); return; }
    if (card.target === 'enemy') {
      C.selected = C.selected === i ? -1 : i;
      C.potionSelected = -1;
      EF.sfx.card();
      render();
    } else {
      EF.playCard(G, i, -1);
      EF.sfx.card();
      afterAction();
    }
  }

  stage.addEventListener('click', function (ev) {
    EF.sfx.unlock();
    var el = ev.target.closest('[data-act]');
    if (!el) return;
    var act = el.getAttribute('data-act');
    var i = parseInt(el.getAttribute('data-i'), 10);
    if (act === 'start' || act === 'again') { startRun(); return; }
    if (act === 'help') { overlayMode = 'help'; render(); return; }
    if (act === 'overlay-close') { overlayMode = null; overlayCb = null; render(); return; }
    if (!G) return;
    if (act === 'mute') { EF.sfx.toggleMute(); render(); return; }
    if (act === 'deck') { overlayMode = 'deck'; render(); return; }
    if (act === 'overlay-pick') {
      var cb = overlayCb; overlayMode = null; overlayCb = null;
      if (cb) cb(i);
      afterAction(); return;
    }
    if (act === 'node') {
      var f = parseInt(el.getAttribute('data-f'), 10);
      var c = parseInt(el.getAttribute('data-c'), 10);
      var open = EF.reachable(G).some(function (o) { return o.floor === f && o.col === c; });
      if (!open) return;
      EF.sfx.click();
      EF.enterNode(G, f, c);
      afterAction(); return;
    }
    if (act === 'card') { tryPlayCard(i); return; }
    if (act === 'enemy') {
      var C = G.combat;
      if (C.selected >= 0) { EF.playCard(G, C.selected, i); EF.sfx.hit(); afterAction(); }
      else if (C.potionSelected >= 0) { EF.usePotion(G, C.potionSelected, i); EF.sfx.hit(); afterAction(); }
      return;
    }
    if (act === 'potion') {
      var C2 = G.combat;
      if (!C2 || G.screen !== 'combat') return;
      var def = EF.POTIONS.filter(function (p) { return p.id === G.potions[i].id; })[0];
      if (def.target === 'enemy') {
        C2.potionSelected = C2.potionSelected === i ? -1 : i;
        C2.selected = -1;
        render();
      } else { EF.usePotion(G, i, -1); EF.sfx.card(); afterAction(); }
      return;
    }
    if (act === 'endturn') { EF.endTurn(G); EF.sfx.click(); afterAction(); return; }
    if (act === 'pile') { overlayMode = el.getAttribute('data-pile'); render(); return; }
    if (act === 'reward-card') {
      G.deck.push(G.reward.cards[i]);
      G.stats.cardsTaken++;
      finishReward(); return;
    }
    if (act === 'reward-skip') { finishReward(); return; }
    if (act === 'leave') { G.screen = 'map'; EF.sfx.click(); render(); return; }
    if (act === 'shop-card') {
      var item = G.shop.cards[i];
      if (!item.sold && G.gold >= item.price) {
        G.gold -= item.price; item.sold = true;
        G.deck.push(item.inst); G.stats.cardsTaken++;
        EF.sfx.coin(); render();
      }
      return;
    }
    if (act === 'shop-relic') {
      if (!G.shop.relicSold && G.gold >= G.shop.relicPrice) {
        G.gold -= G.shop.relicPrice; G.shop.relicSold = true;
        EF.gainRelic(G, G.shop.relic); EF.sfx.coin(); render();
      }
      return;
    }
    if (act === 'shop-potion') {
      if (!G.shop.potionSold && G.gold >= G.shop.potionPrice && G.potions.length < G.potionSlots) {
        G.gold -= G.shop.potionPrice; G.shop.potionSold = true;
        G.potions.push({ id: G.shop.potion.id }); EF.sfx.coin(); render();
      }
      return;
    }
    if (act === 'shop-remove') {
      if (!G.shop.removed && G.gold >= G.shop.removePrice) {
        overlayMode = 'remove';
        overlayCb = function (idx) {
          G.gold -= G.shop.removePrice; G.shop.removed = true;
          G.deck.splice(idx, 1);
        };
        render();
      }
      return;
    }
    if (act === 'rest-heal') {
      EF.heal(G, Math.floor(G.maxHp * 0.3));
      G.screen = 'map'; EF.sfx.coin(); render(); return;
    }
    if (act === 'rest-upgrade') {
      overlayMode = 'upgrade';
      overlayCb = function (idx) { G.deck[idx].up = true; G.screen = 'map'; };
      render(); return;
    }
    if (act === 'event-choice') {
      G.event.result = G.event.def.choices[i].apply(G);
      if (G.hp <= 0) { G.hp = 0; G.over = true; G.screen = 'defeat'; }
      EF.sfx.click(); afterAction(); return;
    }
  });

  function finishReward() {
    var R = G.reward;
    if (R.relic) EF.gainRelic(G, R.relic);
    if (R.potion && G.potions.length < G.potionSlots) G.potions.push({ id: R.potion.id });
    G.reward = null;
    G.combat = null;
    G.screen = 'map';
    EF.sfx.coin();
    render();
  }

  document.addEventListener('keydown', function (ev) {
    EF.sfx.unlock();
    if (ev.key === 'Escape') {
      if (overlayMode) { overlayMode = null; overlayCb = null; render(); }
      else if (G && G.combat) { G.combat.selected = -1; G.combat.potionSelected = -1; render(); }
      return;
    }
    if (!G) {
      if (ev.key === 'Enter' || ev.key === ' ') startRun();
      return;
    }
    var k = ev.key.toLowerCase();
    if (k === 'd') { overlayMode = overlayMode === 'deck' ? null : 'deck'; render(); return; }
    if (k === 'm' && G.screen !== 'combat') { G.screen = 'map'; render(); return; }
    if (G.screen !== 'combat') return;
    if (k === 'e' || ev.key === ' ') { ev.preventDefault(); EF.endTurn(G); afterAction(); return; }
    var num = parseInt(ev.key, 10);
    if (num >= 1 && num <= 9) tryPlayCard(num - 1);
  });

  // ---------- deterministic screenshot scenes (real game state) ----------
  function shotScene(name) {
    G = EF.newRun('EMBERFALL-DEMO');
    if (name === 'map') {
      // walk a few floors so the map shows progress + open choices
      G.current = { floor: 4, col: 0 };
      G.floor = 4;
      G.map.forEach(function (row) {
        row.forEach(function (node) { if (node.floor < 4) node.done = true; });
      });
      G.map[3][0].done = true;
      G.hp = 58; G.gold = 164;
      G.deck.push({ id: 'pyre' }, { id: 'mistveil', up: true }, { id: 'nightoil' });
      G.relics.push(EF.RELICS[0], EF.RELICS[3]);
      G.screen = 'map';
    } else if (name === 'reward') {
      G.floor = 6; G.hp = 49; G.gold = 212;
      G.deck.push({ id: 'emberlash' }, { id: 'deepbreath' }, { id: 'thorncoat' });
      G.relics.push(EF.RELICS[1]);
      G.reward = {
        gold: 47,
        cards: [{ id: 'inferno' }, { id: 'glassshard' }, { id: 'bellows' }],
        relic: EF.RELICS[5],
        potion: EF.POTIONS[2],
        taken: false,
      };
      G.screen = 'reward';
    } else if (name === 'boss') {
      G.floor = 15; G.hp = 63; G.maxHp = 87; G.gold = 388;
      G.deck.push({ id: 'inferno' }, { id: 'lighthouse' }, { id: 'nightoil', up: true },
        { id: 'pyre' }, { id: 'sootarmor' }, { id: 'glassstorm' });
      G.relics.push(EF.RELICS[0], EF.RELICS[3], EF.RELICS[5], EF.RELICS[9]);
      G.potions = [{ id: 'mistflask' }, { id: 'furyoil' }];
      EF.enterNode(G, 15, 0);
      var C = G.combat;
      C.turn = 4; C.energy = 2; C.block = 9; C.str = 2;
      C.hand = [{ id: 'lighthouse' }, { id: 'pyre', up: true }, { id: 'guard', up: true },
        { id: 'glassstorm' }, { id: 'stoke' }];
      C.discard = [{ id: 'spark' }, { id: 'flare' }, { id: 'mistveil' }, { id: 'spark' }];
      C.exhaust = [{ id: 'warmhands' }];
      var boss = C.enemies[0];
      boss.hp = 158; boss.burn = 4; boss.expose = 1; boss.str = 3;
      boss.intent = { kind: 'attack', dmg: 10, hits: 3 };
    } else { // combat (cover)
      G.floor = 4; G.hp = 61; G.gold = 147;
      G.deck.push({ id: 'pyre' }, { id: 'twinwick' }, { id: 'mistveil' }, { id: 'brand' });
      G.relics.push(EF.RELICS[0], EF.RELICS[3]);
      G.potions = [{ id: 'emberdraught' }, { id: 'swifttea' }];
      G.current = { floor: 4, col: 0 };
      EF.startCombat(G, 'battle');
      var C2 = G.combat;
      // stage a rich mid-fight: two enemies, statuses, full hand
      C2.enemies = [EF.enemyById.drownedacolyte, EF.enemyById.glassjelly].map(function (base) {
        return {
          id: base.id, name: base.name, glyph: base.glyph, hue: base.hue,
          hp: base.hp, maxHp: base.hp, block: 0, str: 0, burn: 0, soak: 0,
          expose: 0, regen: 0, bramble: 0, moves: base.moves, moveIdx: 1,
          intent: base.moves[0], dead: false, tier: base.tier,
        };
      });
      C2.enemies[0].hp = 31; C2.enemies[0].burn = 3; C2.enemies[0].expose = 1;
      C2.enemies[0].intent = { kind: 'attack', dmg: 12, hits: 1 };
      C2.enemies[1].hp = 24; C2.enemies[1].block = 6; C2.enemies[1].str = 2;
      C2.enemies[1].intent = { kind: 'attack', dmg: 7, hits: 2 };
      C2.turn = 3; C2.energy = 2; C2.block = 8; C2.str = 1; C2.bramble = 2;
      C2.hand = [{ id: 'pyre' }, { id: 'twinwick', up: true }, { id: 'mistveil' },
        { id: 'brand' }, { id: 'deepbreath' }, { id: 'emberlash' }];
      C2.drawPile = C2.drawPile.slice(0, 6);
      C2.discard = [{ id: 'spark' }, { id: 'guard' }, { id: 'flare' }];
      C2.exhaust = [{ id: 'stoke' }];
    }
    render();
  }

  // ---------- autopilot self-test (?selftest=1) ----------
  function selftest() {
    var log = [];
    G = EF.newRun('SELFTEST-SEED');
    var guard = 0;
    while (!G.over && guard++ < 400) {
      if (G.screen === 'map') {
        var open = EF.reachable(G);
        var next = open[0];
        EF.enterNode(G, next.floor, next.col);
        log.push('floor ' + next.floor + ' ' + G.map[next.floor - 1][next.col].type);
      } else if (G.screen === 'combat') {
        var C = G.combat;
        var played = true;
        var inner = 0;
        while (played && G.screen === 'combat' && inner++ < 30) {
          played = false;
          for (var i = 0; i < C.hand.length; i++) {
            var card = EF.resolveCard(C.hand[i]);
            if (C.energy >= card.cost) {
              var target = C.enemies.findIndex(function (e) { return !e.dead; });
              if (EF.playCard(G, i, target)) { played = true; break; }
            }
          }
        }
        if (G.screen === 'combat') EF.endTurn(G);
      } else if (G.screen === 'reward') {
        G.deck.push(G.reward.cards[0]);
        if (G.reward.relic) EF.gainRelic(G, G.reward.relic);
        G.reward = null; G.combat = null; G.screen = 'map';
      } else if (G.screen === 'shop' || G.screen === 'rest' || G.screen === 'event') {
        if (G.screen === 'rest') EF.heal(G, Math.floor(G.maxHp * 0.3));
        if (G.screen === 'event') G.event.def.choices[0].apply(G);
        G.screen = 'map';
      } else {
        break;
      }
    }
    var result = {
      ok: true, over: G.over, victory: G.victory, floor: G.floor,
      hp: G.hp, kills: G.stats.kills, deck: G.deck.length,
      turns: G.stats.turns, steps: guard, log: log.slice(0, 20),
    };
    window.__selftest = result;
    document.title = 'SELFTEST ' + JSON.stringify(result);
    render();
  }

  var params = new URLSearchParams(window.location.search);
  if (params.get('shot')) shotScene(params.get('shot'));
  else if (params.get('selftest')) selftest();
  else render();

  EF._state = function () { return G; };
})();
