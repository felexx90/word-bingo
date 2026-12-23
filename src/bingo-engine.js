(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.BingoEngine = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const PRESETS = {
    fiesta: {
      name: 'Fiesta y Celebración',
      title: 'BINGO DE FIESTA',
      words: [
        'Brindis', 'Confeti', 'Piñata', 'Música', 'Baile', 'Globos',
        'Pastel', 'Velas', 'Sorpresa', 'Regalo', 'Foto grupal', 'Karaoke',
        'Risas', 'Abrazos', 'Luces', 'Serpentina', 'Cotillón', 'Mesa dulce',
        'DJ', 'Playlist', 'Aplausos', 'Canción favorita', 'Selfie', 'Bocados',
        'Cóctel', 'Guirnalda', 'Invitados', 'Anfitrión', 'Recuerdo', 'Juego',
        'Premio', 'Cumbia', 'Salsa', 'Medianoche', 'Deseo', 'Celebración'
      ]
    },
    oficina: {
      name: 'Oficina y Reuniones',
      title: 'BINGO DE OFICINA',
      words: [
        'Estás en mute', '¿Se ve mi pantalla?', 'Café urgente', 'Sinergia',
        'Para ayer', 'Reunión rápida', 'Te mando correo', 'Lo vemos luego',
        'Viernes casual', 'Falló el Wi-Fi', 'Excel infinito', 'Siguiente slide',
        'Minuta', 'Fecha límite', 'Brainstorming', 'Feedback',
        'Pausa activa', 'Impresora trabada', 'Almuerzo tarde', 'Lunes eterno',
        'Alineados', 'Prioridad alta', 'Pendiente', 'Entregable',
        'Llamada imprevista', 'Cierre de mes', 'Te pongo en copia', 'Presupuesto',
        'Trabajo en equipo', 'Buen punto', 'Feriado cerca', '¡Aprobado!'
      ]
    },
    navidad: {
      name: 'Navidad y Fin de Año',
      title: 'BINGO NAVIDEÑO',
      words: [
        'Árbol de Navidad', 'Estrella', 'Villancicos', 'Regalos', 'Nochebuena',
        'Pesebre', 'Luces de colores', 'Buñuelos', 'Natilla', 'Brindis',
        'Doce uvas', 'Fuegos artificiales', 'Chocolate caliente', 'Chimenea',
        'Muñeco de nieve', 'Renos', 'Trineo', 'Papá Noel', 'Campanas',
        'Guirnalda', 'Corona navideña', 'Galletas', 'Familia', 'Abrazos',
        'Intercambio', 'Carta de deseos', 'Paz', 'Alegría', 'Año Nuevo',
        'Cuenta regresiva', 'Velitas', 'Cena especial', 'Pijama navideña', 'Nieve'
      ]
    },
    babyShower: {
      name: 'Baby Shower',
      title: 'BABY BINGO',
      words: [
        'Biberón', 'Chupete', 'Pañales', 'Cuna', 'Sonajero', 'Carriola',
        'Manta suave', 'Patucos', 'Babero', 'Osito de peluche', 'Canción de cuna',
        'Bañera', 'Talco', 'Primer diente', 'Primeros pasos', 'Cigüeña',
        'Móvil musical', 'Body', 'Pijama', 'Toallitas', 'Sillita',
        'Mordedor', 'Cuento', 'Ecografía', 'Nombre del bebé', 'Risa contagiosa',
        'Siesta', 'Termómetro', 'Cambiador', 'Leche', 'Amor infinito', 'Bienvenida'
      ]
    },
    cultura: {
      name: 'Cine, Música y Viajes',
      title: 'BINGO CULTURAL',
      words: [
        'Palomitas', 'Estreno', 'Banda sonora', 'Guitarra', 'Concierto',
        'Pasaporte', 'Maleta', 'Playa', 'Montaña', 'Atardecer',
        'Museo', 'Fotografía', 'Libro favorito', 'Café de especialidad', 'Vinilo',
        'Festival', 'Roadtrip', 'Mapa', 'Brújula', 'Aventura',
        'Teatro', 'Comedia', 'Clásico del cine', 'Documental', 'Podcast',
        'Bicicleta', 'Picnic', 'Gastronomía', 'Postre', 'Estrellas',
        'Acampar', 'Mirador', 'Isla', 'Horizonte'
      ]
    }
  };

  const WIN_PATTERNS = {
    line: {
      id: 'line',
      name: 'Classic line',
      description: 'Any full row, column or diagonal'
    },
    straight: {
      id: 'straight',
      name: 'Row or column only',
      description: 'Horizontal or vertical line (no diagonals)'
    },
    'four-corners': {
      id: 'four-corners',
      name: 'Four corners',
      description: 'The four corner squares'
    },
    x: {
      id: 'x',
      name: 'Letter X',
      description: 'Both full diagonals'
    },
    frame: {
      id: 'frame',
      name: 'Outer frame',
      description: 'The whole border of the card'
    },
    blackout: {
      id: 'blackout',
      name: 'Full card',
      description: 'Every square on the card'
    },
    custom: {
      id: 'custom',
      name: 'Custom pattern',
      description: 'Choose exactly which squares must be completed'
    }
  };

  function normalizeWord(word) {
    return String(word || '')
      .normalize('NFC')
      .trim()
      .replace(/\s+/g, ' ')
      .toLowerCase();
  }

  function normalizeLoose(word) {
    return normalizeWord(word)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  function parseWordList(rawText) {
    const raw = String(rawText || '').trim();
    if (!raw) {
      return { words: [], duplicatesRemoved: 0, totalRaw: 0 };
    }

    const lines = raw.split(/\r?\n/);
    let tokens;
    if (lines.length === 1 && /[,;]/.test(lines[0])) {
      tokens = lines[0].split(/[,;]/);
    } else {
      tokens = lines;
    }

    const seen = new Set();
    const words = [];
    let totalRaw = 0;
    let duplicatesRemoved = 0;

    for (const token of tokens) {
      const cleaned = token.trim().replace(/\s+/g, ' ');
      if (!cleaned) continue;
      totalRaw += 1;
      const norm = normalizeWord(cleaned);
      if (seen.has(norm)) {
        duplicatesRemoved += 1;
        continue;
      }
      seen.add(norm);
      words.push(cleaned);
    }

    return { words, duplicatesRemoved, totalRaw };
  }

  function hasFreeCenter(gridSize, freeCenter) {
    return Boolean(freeCenter) && gridSize % 2 === 1;
  }

  function requiredWordCount(gridSize, freeCenter) {
    const size = Number(gridSize) || 5;
    return size * size - (hasFreeCenter(size, freeCenter) ? 1 : 0);
  }

  function randomInt(max, rng) {
    if (max <= 1) return 0;
    if (typeof rng === 'function') {
      return Math.floor(rng() * max);
    }

    const cryptoObj =
      (typeof globalThis !== 'undefined' && globalThis.crypto) ||
      (typeof self !== 'undefined' && self.crypto) ||
      null;

    if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
      try {
        const range = 0x100000000; // 2^32
        const limit = range - (range % max);
        const buf = new Uint32Array(1);
        let val;
        do {
          cryptoObj.getRandomValues(buf);
          val = buf[0];
        } while (val >= limit);
        return val % max;
      } catch (_) {
        // Fallback to Math.random if Web Crypto is restricted
      }
    }

    return Math.floor(Math.random() * max);
  }

  function shuffle(array, rng) {
    const copy = array.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = randomInt(i + 1, rng);
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function drawRandomWord(remainingWords, rng) {
    if (!Array.isArray(remainingWords) || remainingWords.length === 0) {
      return { word: null, remaining: [] };
    }
    const copy = remainingWords.slice();
    const idx = randomInt(copy.length, rng);
    const [word] = copy.splice(idx, 1);
    return { word, remaining: copy };
  }

  function formatCardId(index, totalCount, prefix) {
    const cleanPrefix = (prefix || 'T').trim().toUpperCase() || 'T';
    const digits = Math.max(3, String(totalCount || 1).length);
    return `${cleanPrefix}-${String(index).padStart(digits, '0')}`;
  }

  function buildSingleCard({ index, totalCount, words, gridSize, freeCenter, freeText, idPrefix, rng }) {
    const useFree = hasFreeCenter(gridSize, freeCenter);
    const needed = requiredWordCount(gridSize, useFree);
    const chosen = shuffle(words, rng).slice(0, needed);
    const centerIndex = useFree ? Math.floor((gridSize * gridSize) / 2) : -1;

    const cells = [];
    let wordPtr = 0;
    for (let idx = 0; idx < gridSize * gridSize; idx += 1) {
      const row = Math.floor(idx / gridSize);
      const col = idx % gridSize;
      if (idx === centerIndex) {
        const label = (freeText || 'FREE ★').trim() || 'FREE ★';
        cells.push({
          index: idx,
          row,
          col,
          text: label,
          normalized: '__FREE__',
          isFree: true
        });
      } else {
        const text = chosen[wordPtr];
        wordPtr += 1;
        cells.push({
          index: idx,
          row,
          col,
          text,
          normalized: normalizeWord(text),
          isFree: false
        });
      }
    }

    const signature = cells.map((c) => c.normalized).join('|');
    return {
      index,
      id: formatCardId(index, totalCount, idPrefix),
      gridSize,
      freeCenter: useFree,
      cells,
      signature
    };
  }

  function generateCards({
    words,
    count = 10,
    gridSize = 5,
    freeCenter = true,
    freeText = 'FREE ★',
    idPrefix = 'T',
    rng
  }) {
    const size = [3, 4, 5].includes(Number(gridSize)) ? Number(gridSize) : 5;
    const totalCount = Math.max(1, Math.min(200, Math.floor(Number(count) || 1)));
    const useFree = hasFreeCenter(size, freeCenter);
    const needed = requiredWordCount(size, useFree);

    if (!Array.isArray(words) || words.length < needed) {
      throw new Error(
        `At least ${needed} unique words are required for a ${size}x${size} board${useFree ? ' with a free square' : ''}.`
      );
    }

    const cards = [];
    const seenSignatures = new Set();
    const maxAttempts = totalCount * 60;
    let attempts = 0;
    let duplicateFallbackUsed = false;

    while (cards.length < totalCount && attempts < maxAttempts) {
      attempts += 1;
      const candidate = buildSingleCard({
        index: cards.length + 1,
        totalCount,
        words,
        gridSize: size,
        freeCenter: useFree,
        freeText,
        idPrefix,
        rng
      });

      if (!seenSignatures.has(candidate.signature)) {
        seenSignatures.add(candidate.signature);
        cards.push(candidate);
      }
    }

    while (cards.length < totalCount) {
      duplicateFallbackUsed = true;
      cards.push(
        buildSingleCard({
          index: cards.length + 1,
          totalCount,
          words,
          gridSize: size,
          freeCenter: useFree,
          freeText,
          idPrefix,
          rng
        })
      );
    }

    return {
      cards,
      duplicateFallbackUsed
    };
  }

  function getWinningGroups(gridSize, patternId, customMask) {
    const n = Number(gridSize) || 5;
    const groups = [];

    if (patternId === 'line' || patternId === 'straight') {
      for (let r = 0; r < n; r += 1) {
        const indices = [];
        for (let c = 0; c < n; c += 1) indices.push(r * n + c);
        groups.push({ type: 'row', number: r + 1, name: `Row ${r + 1}`, indices });
      }
      for (let c = 0; c < n; c += 1) {
        const indices = [];
        for (let r = 0; r < n; r += 1) indices.push(r * n + c);
        groups.push({ type: 'col', number: c + 1, name: `Column ${c + 1}`, indices });
      }
      if (patternId === 'line') {
        const mainDiag = [];
        const antiDiag = [];
        for (let i = 0; i < n; i += 1) {
          mainDiag.push(i * n + i);
          antiDiag.push(i * n + (n - 1 - i));
        }
        groups.push({ type: 'diag-main', name: 'Main diagonal (↘)', indices: mainDiag });
        groups.push({ type: 'diag-anti', name: 'Reverse diagonal (↙)', indices: antiDiag });
      }
      return groups;
    }

    if (patternId === 'four-corners') {
      return [
        {
          type: 'four-corners',
          name: 'Four corners',
          indices: [0, n - 1, n * (n - 1), n * n - 1]
        }
      ];
    }

    if (patternId === 'x') {
      const idxSet = new Set();
      for (let i = 0; i < n; i += 1) {
        idxSet.add(i * n + i);
        idxSet.add(i * n + (n - 1 - i));
      }
      return [
        {
          type: 'x',
          name: 'Letter X (both diagonals)',
          indices: Array.from(idxSet).sort((a, b) => a - b)
        }
      ];
    }

    if (patternId === 'frame') {
      const indices = [];
      for (let r = 0; r < n; r += 1) {
        for (let c = 0; c < n; c += 1) {
          if (r === 0 || r === n - 1 || c === 0 || c === n - 1) {
            indices.push(r * n + c);
          }
        }
      }
      return [{ type: 'frame', name: 'Outer frame', indices }];
    }

    if (patternId === 'blackout') {
      const indices = [];
      for (let i = 0; i < n * n; i += 1) indices.push(i);
      return [{ type: 'blackout', name: 'Full card', indices }];
    }

    if (patternId === 'custom') {
      const indices = [];
      if (Array.isArray(customMask)) {
        for (let i = 0; i < Math.min(customMask.length, n * n); i += 1) {
          if (customMask[i]) indices.push(i);
        }
      }
      if (indices.length === 0) return [];
      return [{ type: 'custom', name: 'Custom pattern', indices }];
    }

    return getWinningGroups(n, 'line');
  }

  const unionSizeCache = new Map();

  // Inclusion-exclusion coefficients: P(card has won) = sum(coef[u] * P(u given words were called))
  function winCoefficients(gridSize, freeCenter, patternId) {
    const key = `${gridSize}|${freeCenter}|${patternId}`;
    if (unionSizeCache.has(key)) return unionSizeCache.get(key);
    const free = freeCenter ? Math.floor((gridSize * gridSize) / 2) : -1;
    const masks = getWinningGroups(gridSize, patternId).map((g) =>
      g.indices.reduce((mask, i) => (i === free ? mask : mask | (1 << i)), 0)
    );
    const coef = new Array(gridSize * gridSize + 1).fill(0);
    const visit = (from, union, sign) => {
      for (let i = from; i < masks.length; i += 1) {
        const next = union | masks[i];
        let size = 0;
        for (let bits = next; bits; bits &= bits - 1) size += 1;
        coef[size] += sign;
        visit(i + 1, next, -sign);
      }
    };
    visit(0, 0, 1);
    unionSizeCache.set(key, coef);
    return coef;
  }

  // Exact chance that two or more random cards complete the pattern on the same call.
  function tieProbability({ wordCount, cardCount, gridSize = 5, freeCenter = true, patternId = 'line' }) {
    const size = Number(gridSize) || 5;
    const useFree = hasFreeCenter(size, freeCenter);
    const cards = Math.floor(Number(cardCount) || 0);
    if (wordCount < requiredWordCount(size, useFree)) return null;
    if (cards < 2) return 0;

    const coef = winCoefficients(size, useFree, patternId);
    let singleWinner = 0;
    let prevWon = 0;
    for (let called = 1; called <= wordCount; called += 1) {
      let won = 0;
      let allCalled = 1; // P(u specific words are all among the called ones)
      for (let u = 1; u < coef.length && u <= called; u += 1) {
        allCalled *= (called - u + 1) / (wordCount - u + 1);
        won += coef[u] * allCalled;
      }
      won = Math.min(1, Math.max(prevWon, won));
      singleWinner += cards * (won - prevWon) * Math.pow(1 - won, cards - 1);
      prevWon = won;
    }
    return Math.min(1, Math.max(0, 1 - singleWinner));
  }

  // Smallest word count (rounded up to a multiple of 5) that keeps ties at or below maxTie.
  function suggestWordCount({ cardCount, gridSize = 5, freeCenter = true, patternId = 'line', maxTie = 0.15, limit = 1000 }) {
    const needed = requiredWordCount(gridSize, freeCenter);
    const tieAt = (wordCount) => tieProbability({ wordCount, cardCount, gridSize, freeCenter, patternId });
    if (tieAt(needed) <= maxTie) return needed;
    let low = needed;
    let high = Math.max(limit, needed + 5);
    if (tieAt(high) > maxTie) return high;
    while (high - low > 1) {
      const mid = Math.floor((low + high) / 2);
      if (tieAt(mid) <= maxTie) high = mid;
      else low = mid;
    }
    return Math.ceil(high / 5) * 5;
  }

  function buildCalledLookup(calledWords) {
    const exactMap = new Map();
    const looseMap = new Map();
    if (!Array.isArray(calledWords)) {
      return { exactMap, looseMap };
    }
    calledWords.forEach((word, idx) => {
      const order = idx + 1;
      const norm = normalizeWord(word);
      const loose = normalizeLoose(word);
      if (!exactMap.has(norm)) exactMap.set(norm, { order, text: word });
      if (!looseMap.has(loose)) looseMap.set(loose, { order, text: word });
    });
    return { exactMap, looseMap };
  }

  function validateCard(card, calledWords, patternId = 'line', customMask = null) {
    const { exactMap } = buildCalledLookup(calledWords);
    const groups = getWinningGroups(card.gridSize, patternId, customMask);

    const baseCells = card.cells.map((cell) => {
      if (cell.isFree) {
        return {
          ...cell,
          matched: true,
          callOrder: 0,
          inWinningLine: false
        };
      }
      const hit = exactMap.get(cell.normalized);
      return {
        ...cell,
        matched: Boolean(hit),
        callOrder: hit ? hit.order : null,
        inWinningLine: false
      };
    });

    if (groups.length === 0) {
      return {
        isBingo: false,
        invalidPattern: true,
        cardId: card.id,
        cardIndex: card.index,
        patternId,
        completedGroups: [],
        winningIndices: [],
        cells: baseCells,
        matchedCount: baseCells.filter((c) => c.matched && !c.isFree).length,
        totalPlayableCells: baseCells.filter((c) => !c.isFree).length,
        missingForClosest: null,
        closestGroups: []
      };
    }

    const completedGroups = [];
    const winningSet = new Set();
    let bestMissing = Infinity;
    let closestGroups = [];

    for (const group of groups) {
      const missingIndices = [];
      const missingWords = [];
      for (const idx of group.indices) {
        const cell = baseCells[idx];
        if (!cell || !cell.matched) {
          missingIndices.push(idx);
          if (cell) missingWords.push(cell.text);
        }
      }
      const missingCount = missingIndices.length;
      if (missingCount === 0) {
        completedGroups.push(group);
        group.indices.forEach((i) => winningSet.add(i));
      }
      if (missingCount < bestMissing) {
        bestMissing = missingCount;
        closestGroups = [{ type: group.type, number: group.number, name: group.name, missingIndices, missingWords }];
      } else if (missingCount === bestMissing) {
        closestGroups.push({ type: group.type, number: group.number, name: group.name, missingIndices, missingWords });
      }
    }

    const enrichedCells = baseCells.map((cell) => ({
      ...cell,
      inWinningLine: winningSet.has(cell.index)
    }));

    return {
      isBingo: completedGroups.length > 0,
      invalidPattern: false,
      cardId: card.id,
      cardIndex: card.index,
      patternId,
      completedGroups,
      winningIndices: Array.from(winningSet).sort((a, b) => a - b),
      cells: enrichedCells,
      matchedCount: enrichedCells.filter((c) => c.matched && !c.isFree).length,
      totalPlayableCells: enrichedCells.filter((c) => !c.isFree).length,
      missingForClosest: bestMissing === Infinity ? null : bestMissing,
      closestGroups
    };
  }

  function scanAllCards(cards, calledWords, patternId = 'line', customMask = null) {
    const all = (cards || []).map((card) =>
      validateCard(card, calledWords, patternId, customMask)
    );
    const winners = all.filter((v) => v.isBingo);
    const almostWinners = all.filter((v) => !v.isBingo && v.missingForClosest === 1);
    return { winners, almostWinners, all };
  }

  function validateManualWords(rawInput, calledWords, wordPool) {
    const parsed = parseWordList(rawInput);
    const { exactMap, looseMap } = buildCalledLookup(calledWords);
    const poolExact = new Map();
    const poolLoose = new Map();

    (wordPool || []).forEach((word) => {
      poolExact.set(normalizeWord(word), word);
      poolLoose.set(normalizeLoose(word), word);
    });

    const results = parsed.words.map((input) => {
      const norm = normalizeWord(input);
      const loose = normalizeLoose(input);

      const calledHit = exactMap.get(norm) || looseMap.get(loose);
      if (calledHit) {
        return {
          input,
          matchedWord: calledHit.text,
          status: 'called',
          callOrder: calledHit.order
        };
      }

      const poolHit = poolExact.get(norm) || poolLoose.get(loose);
      if (poolHit) {
        return {
          input,
          matchedWord: poolHit,
          status: 'not-called',
          callOrder: null
        };
      }

      return {
        input,
        matchedWord: null,
        status: 'unknown',
        callOrder: null
      };
    });

    const allCalled = results.length > 0 && results.every((r) => r.status === 'called');
    return {
      allCalled,
      totalChecked: results.length,
      calledCount: results.filter((r) => r.status === 'called').length,
      notCalledCount: results.filter((r) => r.status === 'not-called').length,
      unknownCount: results.filter((r) => r.status === 'unknown').length,
      results
    };
  }

  function findCardByQuery(cards, query) {
    if (!Array.isArray(cards) || !cards.length) return null;
    const raw = String(query || '').trim();
    if (!raw) return null;

    const upper = raw.toUpperCase();
    const exactId = cards.find((c) => c.id.toUpperCase() === upper);
    if (exactId) return exactId;

    const numericMatch = raw.match(/\d+/);
    if (numericMatch) {
      const num = parseInt(numericMatch[0], 10);
      const byIndex = cards.find((c) => c.index === num);
      if (byIndex) return byIndex;
    }

    return null;
  }

  // Rebuilds a saved game from untrusted JSON, keeping only known fields with the expected types.
  // Returns null when there is no game and throws when the data is not a valid game.
  function sanitizeGame(raw) {
    if (raw === null || raw === undefined) return null;
    const check = (ok) => {
      if (!ok) throw new Error('Invalid saved game');
    };
    const isText = (value) => typeof value === 'string' && value.length <= 1000;
    const wordList = (value) => {
      check(Array.isArray(value) && value.length <= 5000 && value.every(isText));
      return value.slice();
    };

    const size = raw.gridSize;
    check([3, 4, 5].includes(size));
    check(Array.isArray(raw.cards) && raw.cards.length >= 1 && raw.cards.length <= 200);

    const cards = raw.cards.map((card, cardPos) => {
      check(card && card.gridSize === size && isText(card.id));
      check(Array.isArray(card.cells) && card.cells.length === size * size);
      const cells = card.cells.map((cell, index) => {
        check(cell && isText(cell.text));
        const isFree = cell.isFree === true;
        return {
          index,
          row: Math.floor(index / size),
          col: index % size,
          text: cell.text,
          normalized: isFree ? '__FREE__' : normalizeWord(cell.text),
          isFree
        };
      });
      return {
        index: cardPos + 1,
        id: card.id,
        gridSize: size,
        freeCenter: card.freeCenter === true,
        cells,
        signature: cells.map((c) => c.normalized).join('|')
      };
    });

    return {
      wordPool: wordList(raw.wordPool),
      cards,
      gridSize: size,
      freeCenter: raw.freeCenter === true,
      title: isText(raw.title) ? raw.title : 'BINGO',
      showBingoLetters: raw.showBingoLetters === true,
      theme: isText(raw.theme) ? raw.theme : 'classic',
      calledWords: wordList(raw.calledWords),
      remainingWords: wordList(raw.remainingWords),
      createdAt: isText(raw.createdAt) ? raw.createdAt : ''
    };
  }

  function createDrawDeck(wordPool, rng) {
    return shuffle(Array.isArray(wordPool) ? wordPool : [], rng);
  }

  function defaultCustomMask(gridSize) {
    const n = Number(gridSize) || 5;
    // Default custom pattern: letter L (first column + bottom row)
    const mask = new Array(n * n).fill(false);
    for (let r = 0; r < n; r += 1) mask[r * n] = true;
    for (let c = 0; c < n; c += 1) mask[(n - 1) * n + c] = true;
    return mask;
  }

  return {
    PRESETS,
    WIN_PATTERNS,
    normalizeWord,
    normalizeLoose,
    parseWordList,
    hasFreeCenter,
    requiredWordCount,
    randomInt,
    shuffle,
    drawRandomWord,
    formatCardId,
    generateCards,
    getWinningGroups,
    tieProbability,
    suggestWordCount,
    validateCard,
    scanAllCards,
    validateManualWords,
    findCardByQuery,
    sanitizeGame,
    createDrawDeck,
    defaultCustomMask
  };
});
