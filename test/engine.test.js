'use strict';

const assert = require('assert');
const Engine = require('../src/bingo-engine.js');

function makeWords(n) {
  return Array.from({ length: n }, (_, i) => `Word ${i + 1}`);
}

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`✓ ${name}`);
}

test('parseWordList handles multiline, trims, and deduplicates case-insensitively', () => {
  const parsed = Engine.parseWordList('  Café  \ncafé\nMúsica, baile\n\n  MÚSICA,   baile \nRegalo');
  assert.deepStrictEqual(parsed.words, ['Café', 'Música, baile', 'Regalo']);
  assert.strictEqual(parsed.duplicatesRemoved, 2);
  assert.strictEqual(parsed.totalRaw, 5);
});

test('parseWordList splits single-line comma/semicolon lists', () => {
  const parsed = Engine.parseWordList('Uno, Dos; Tres, dos , Cuatro');
  assert.deepStrictEqual(parsed.words, ['Uno', 'Dos', 'Tres', 'Cuatro']);
  assert.strictEqual(parsed.duplicatesRemoved, 1);
});

test('requiredWordCount respects grid size and odd-only free center', () => {
  assert.strictEqual(Engine.requiredWordCount(5, true), 24);
  assert.strictEqual(Engine.requiredWordCount(5, false), 25);
  assert.strictEqual(Engine.requiredWordCount(4, true), 16);
  assert.strictEqual(Engine.requiredWordCount(4, false), 16);
  assert.strictEqual(Engine.requiredWordCount(3, true), 8);
  assert.strictEqual(Engine.requiredWordCount(3, false), 9);
});

test('generateCards rejects insufficient unique words', () => {
  assert.throws(() => {
    Engine.generateCards({ words: makeWords(23), count: 5, gridSize: 5, freeCenter: true });
  }, /At least 24 unique words/);
});

test('generateCards produces unique 5x5 cards with free center and valid IDs', () => {
  const { cards, duplicateFallbackUsed } = Engine.generateCards({
    words: makeWords(30),
    count: 25,
    gridSize: 5,
    freeCenter: true,
    freeText: 'GRATIS',
    idPrefix: 'B'
  });
  assert.strictEqual(duplicateFallbackUsed, false);
  assert.strictEqual(cards.length, 25);
  assert.strictEqual(cards[0].id, 'B-001');
  assert.strictEqual(cards[24].id, 'B-025');

  const sigs = new Set(cards.map((c) => c.signature));
  assert.strictEqual(sigs.size, 25);

  cards.forEach((card) => {
    assert.strictEqual(card.cells.length, 25);
    assert.strictEqual(card.cells[12].isFree, true);
    assert.strictEqual(card.cells[12].text, 'GRATIS');
    const uniqueWordsOnCard = new Set(card.cells.filter((c) => !c.isFree).map((c) => c.normalized));
    assert.strictEqual(uniqueWordsOnCard.size, 24);
  });
});

test('generateCards produces 4x4 cards without free center even if freeCenter=true', () => {
  const { cards } = Engine.generateCards({
    words: makeWords(20),
    count: 5,
    gridSize: 4,
    freeCenter: true
  });
  cards.forEach((card) => {
    assert.strictEqual(card.freeCenter, false);
    assert.strictEqual(card.cells.some((c) => c.isFree), false);
    assert.strictEqual(card.cells.length, 16);
  });
});

test('validateCard detects line (diagonal with free center) and rejects diagonal in straight mode', () => {
  const { cards } = Engine.generateCards({
    words: makeWords(24),
    count: 1,
    gridSize: 5,
    freeCenter: true
  });
  const card = cards[0];
  // Main diagonal indices: 0, 6, 12 (free), 18, 24
  const diagWords = [0, 6, 18, 24].map((i) => card.cells[i].text);

  const lineVal = Engine.validateCard(card, diagWords, 'line');
  assert.strictEqual(lineVal.isBingo, true);
  assert.strictEqual(lineVal.completedGroups.length, 1);
  assert.strictEqual(lineVal.completedGroups[0].name, 'Main diagonal (↘)');
  assert.deepStrictEqual(lineVal.winningIndices, [0, 6, 12, 18, 24]);

  const straightVal = Engine.validateCard(card, diagWords, 'straight');
  assert.strictEqual(straightVal.isBingo, false);
  assert.strictEqual(straightVal.missingForClosest, 4);
});

test('scanAllCards separates winners and almost-winners accurately', () => {
  const { cards } = Engine.generateCards({
    words: makeWords(9),
    count: 6,
    gridSize: 3,
    freeCenter: true
  });
  const target = cards[0];
  // Call top row of card 0 (indices 0, 1, 2)
  const called = [0, 1, 2].map((i) => target.cells[i].text);
  const scan = Engine.scanAllCards(cards, called, 'line');
  assert.ok(scan.winners.some((w) => w.cardId === target.id));
  assert.strictEqual(scan.all.length, 6);
  scan.almostWinners.forEach((aw) => {
    assert.strictEqual(aw.isBingo, false);
    assert.strictEqual(aw.missingForClosest, 1);
  });
});

test('validateCard detects almost-bingo (1 word missing)', () => {
  const { cards } = Engine.generateCards({
    words: makeWords(24),
    count: 1,
    gridSize: 5,
    freeCenter: true
  });
  const card = cards[0];
  // First row: 0, 1, 2, 3, 4 -> call first 4 only
  const called = [0, 1, 2, 3].map((i) => card.cells[i].text);
  const val = Engine.validateCard(card, called, 'line');
  assert.strictEqual(val.isBingo, false);
  assert.strictEqual(val.missingForClosest, 1);
  assert.strictEqual(val.closestGroups[0].name, 'Row 1');
  assert.deepStrictEqual(val.closestGroups[0].missingWords, [card.cells[4].text]);
});

test('validateCard detects four-corners, x, frame, blackout, and custom patterns', () => {
  const { cards } = Engine.generateCards({
    words: makeWords(9),
    count: 1,
    gridSize: 3,
    freeCenter: true
  });
  const card = cards[0];
  // 3x3 indices:
  // 0 1 2
  // 3 4(F) 5
  // 6 7 8
  const corners = [0, 2, 6, 8].map((i) => card.cells[i].text);
  assert.strictEqual(Engine.validateCard(card, corners, 'four-corners').isBingo, true);
  assert.strictEqual(Engine.validateCard(card, corners, 'x').isBingo, true); // center 4 is free!
  assert.strictEqual(Engine.validateCard(card, corners, 'frame').isBingo, false);

  const frameWords = [0, 1, 2, 3, 5, 6, 7, 8].map((i) => card.cells[i].text);
  assert.strictEqual(Engine.validateCard(card, frameWords, 'frame').isBingo, true);
  assert.strictEqual(Engine.validateCard(card, frameWords, 'blackout').isBingo, true);

  // Custom L-shape mask on 3x3: 0, 3, 6, 7, 8
  const mask = [true, false, false, true, false, false, true, true, true];
  const lWords = [0, 3, 6, 7, 8].map((i) => card.cells[i].text);
  assert.strictEqual(Engine.validateCard(card, lWords, 'custom', mask).isBingo, true);
  assert.strictEqual(Engine.validateCard(card, lWords.slice(0, 4), 'custom', mask).isBingo, false);

  // Empty custom mask
  const emptyVal = Engine.validateCard(card, lWords, 'custom', new Array(9).fill(false));
  assert.strictEqual(emptyVal.invalidPattern, true);
  assert.strictEqual(emptyVal.isBingo, false);
});

test('validateManualWords matches case-insensitively and accent-insensitively', () => {
  const pool = ['Árbol de Navidad', 'Piñata', 'Música', 'Regalos'];
  const called = ['Árbol de Navidad', 'Música'];
  const report = Engine.validateManualWords('arbol de navidad, musica, pinata, inventada', called, pool);
  assert.strictEqual(report.allCalled, false);
  assert.strictEqual(report.calledCount, 2);
  assert.strictEqual(report.notCalledCount, 1);
  assert.strictEqual(report.unknownCount, 1);
  assert.strictEqual(report.results[0].status, 'called');
  assert.strictEqual(report.results[0].callOrder, 1);
  assert.strictEqual(report.results[2].status, 'not-called');
  assert.strictEqual(report.results[3].status, 'unknown');
});

test('findCardByQuery resolves full ID, lowercase ID, and plain number', () => {
  const { cards } = Engine.generateCards({
    words: makeWords(24),
    count: 5,
    gridSize: 5,
    freeCenter: true
  });
  assert.strictEqual(Engine.findCardByQuery(cards, 'T-003').index, 3);
  assert.strictEqual(Engine.findCardByQuery(cards, 't-004').index, 4);
  assert.strictEqual(Engine.findCardByQuery(cards, '2').index, 2);
  assert.strictEqual(Engine.findCardByQuery(cards, '#5').index, 5);
  assert.strictEqual(Engine.findCardByQuery(cards, 'T-999'), null);
});

test('all built-in presets contain at least 25 unique words', () => {
  Object.entries(Engine.PRESETS).forEach(([key, preset]) => {
    const parsed = Engine.parseWordList(preset.words.join('\n'));
    assert.ok(
      parsed.words.length >= 25,
      `Preset ${key} has only ${parsed.words.length} unique words`
    );
    assert.strictEqual(parsed.duplicatesRemoved, 0, `Preset ${key} has duplicates`);
  });
});

test('drawRandomWord draws all words without duplicates and distributes winners fairly', () => {
  const pool = makeWords(36);
  // 1) Exhaustive draw check
  let remaining = pool.slice();
  const drawn = [];
  while (remaining.length > 0) {
    const step = Engine.drawRandomWord(remaining);
    drawn.push(step.word);
    remaining = step.remaining;
  }
  assert.strictEqual(drawn.length, pool.length);
  assert.strictEqual(new Set(drawn).size, pool.length);

  // 2) Fairness simulation: 10 fixed cards over 1000 rounds
  const { cards } = Engine.generateCards({
    words: pool,
    count: 10,
    gridSize: 5,
    freeCenter: true
  });
  const winShares = new Array(cards.length).fill(0);
  const rounds = 1000;

  for (let r = 0; r < rounds; r += 1) {
    let bag = pool.slice();
    const called = [];
    let winners = [];
    while (bag.length > 0 && winners.length === 0) {
      const step = Engine.drawRandomWord(bag);
      called.push(step.word);
      bag = step.remaining;
      if (called.length >= 4) {
        winners = cards.filter((c) => Engine.validateCard(c, called, 'line').isBingo);
      }
    }
    winners.forEach((w) => {
      winShares[w.index - 1] += 1 / winners.length;
    });
  }

  // Expected share per card is ~100 (10%). Verify every card falls cleanly in [60, 145]
  winShares.forEach((share, idx) => {
    assert.ok(
      share >= 60 && share <= 145,
      `Card ${idx + 1} outside the expected range: ${share.toFixed(1)} of ${rounds}`
    );
  });
});

test('i18n dictionaries (es, en, fr) have identical keys and valid localized presets', () => {
  const fs = require('fs');
  const path = require('path');
  const I18n = require('../src/i18n.js');

  const esKeys = Object.keys(I18n.STRINGS.es).sort();
  ['en', 'fr'].forEach((lang) => {
    const keys = Object.keys(I18n.STRINGS[lang]).sort();
    assert.deepStrictEqual(keys, esKeys, `Missing or extra keys in ${lang}`);
  });

  // Verify every data-i18n* attribute in template.html exists in ES/EN/FR
  const tpl = fs.readFileSync(path.join(__dirname, '../src/template.html'), 'utf8');
  const attrMatches = [...tpl.matchAll(/data-i18n(?:-[a-z]+)?="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(attrMatches.length > 40, 'Expected data-i18n attributes in template.html');
  attrMatches.forEach((key) => {
    ['es', 'en', 'fr'].forEach((lang) => {
      assert.ok(I18n.STRINGS[lang][key] !== undefined, `Missing key "${key}" in ${lang}`);
    });
  });

  // Verify EN and FR presets have >= 25 unique words and 0 duplicates
  ['en', 'fr'].forEach((lang) => {
    Object.entries(I18n.PRESETS_BY_LANG[lang]).forEach(([key, preset]) => {
      const parsed = Engine.parseWordList(preset.words.join('\n'));
      assert.ok(parsed.words.length >= 25, `${lang}/${key} has only ${parsed.words.length} unique words`);
      assert.strictEqual(parsed.duplicatesRemoved, 0, `${lang}/${key} has duplicate words`);
    });
  });

  // English is the default and the fallback for unknown languages
  assert.strictEqual(I18n.resolveLang(undefined), 'en');
  assert.strictEqual(I18n.resolveLang('de'), 'en');

  // Verify winning group translations
  assert.strictEqual(I18n.translateGroup('es', { type: 'row', number: 2 }), 'Fila 2');
  assert.strictEqual(I18n.translateGroup('en', { type: 'row', number: 2 }), 'Row 2');
  assert.strictEqual(I18n.translateGroup('fr', { type: 'row', number: 2 }), 'Ligne 2');
});

test('sanitizeGame keeps valid saved games and rejects manipulated ones', () => {
  const words = makeWords(30);
  const { cards } = Engine.generateCards({ words, count: 200 });
  const game = {
    wordPool: words,
    cards,
    gridSize: 5,
    freeCenter: true,
    title: 'BINGO',
    showBingoLetters: true,
    theme: 'classic',
    calledWords: words.slice(0, 3),
    remainingWords: words.slice(3),
    createdAt: '2026-12-23T00:00:00.000Z'
  };
  const saved = () => JSON.parse(JSON.stringify(game));
  assert.deepStrictEqual(Engine.sanitizeGame(saved()), game);
  assert.strictEqual(Engine.sanitizeGame(null), null);
  assert.strictEqual(Engine.sanitizeGame({ ...saved(), extra: '<img>' }).extra, undefined);

  const rejects = (change) => {
    const broken = saved();
    change(broken);
    assert.throws(() => Engine.sanitizeGame(broken), /Invalid saved game/);
  };
  rejects((g) => { g.cards[0].gridSize = '5"><img src=x onerror=alert(1)>'; });
  rejects((g) => { g.gridSize = '5'; });
  rejects((g) => { g.gridSize = 1000000; });
  rejects((g) => { g.cards = 'x'; });
  rejects((g) => { g.cards = g.cards.concat(g.cards); });
  rejects((g) => { g.cards[0].cells.pop(); });
  rejects((g) => { g.cards[0].cells[0].text = { toString: 'x' }; });
  rejects((g) => { g.cards[0].id = 7; });
  rejects((g) => { g.wordPool = null; });
  rejects((g) => { g.calledWords = [1]; });
});

test('tieProbability matches simulated games and suggestWordCount meets its goal', () => {
  [['line', 5, 30], ['blackout', 5, 30], ['line', 4, 30], ['blackout', 3, 20]].forEach(([patternId, gridSize, wordCount]) => {
    const words = makeWords(wordCount);
    const groups = Engine.getWinningGroups(gridSize, patternId);
    const rounds = 3000;
    let ties = 0;
    for (let r = 0; r < rounds; r += 1) {
      const { cards } = Engine.generateCards({ words, count: 30, gridSize, freeCenter: true });
      const order = new Map(Engine.shuffle(words).map((w, i) => [w, i + 1]));
      const turns = cards.map((c) =>
        Math.min(...groups.map((g) => Math.max(...g.indices.map((i) => (c.cells[i].isFree ? 0 : order.get(c.cells[i].text))))))
      );
      const first = Math.min(...turns);
      if (turns.filter((x) => x === first).length > 1) ties += 1;
    }
    const exact = Engine.tieProbability({ wordCount, cardCount: 30, gridSize, freeCenter: true, patternId });
    assert.ok(Math.abs(ties / rounds - exact) < 0.05, `${patternId} ${gridSize}x${gridSize}: ${ties / rounds} vs ${exact}`);
  });

  for (let cardCount = 1; cardCount <= 200; cardCount += 1) {
    [3, 4, 5].forEach((gridSize) => {
      [['line', 0.15], ['blackout', 0.25]].forEach(([patternId, maxTie]) => {
        const setup = { cardCount, gridSize, freeCenter: true, patternId };
        const wordCount = Engine.suggestWordCount({ ...setup, maxTie });
        assert.ok(wordCount >= Engine.requiredWordCount(gridSize, true));
        assert.ok(Engine.tieProbability({ ...setup, wordCount }) <= maxTie, `${patternId} ${gridSize} ${cardCount}`);
      });
    });
  }

  assert.strictEqual(Engine.tieProbability({ wordCount: 10, cardCount: 30 }), null);
  assert.strictEqual(Engine.tieProbability({ wordCount: 30, cardCount: 1 }), 0);
});

console.log(`\nAll tests passed (${passed}/${passed}).`);
