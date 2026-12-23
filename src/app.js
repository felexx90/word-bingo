(function () {
  'use strict';

  function boot() {
    const Engine = window.BingoEngine;
    const I18n = window.BingoI18n;
    if (!Engine || !I18n) {
      throw new Error('BingoEngine o BingoI18n no se cargaron correctamente.');
    }

  // Keeps the project's original key so games already saved in a browser still load.
  const STORAGE_KEY = 'bingo_local_state_v1';
  const MAX_SESSION_BYTES = 10 * 1024 * 1024;

  function currentLang() {
    return I18n.resolveLang(state && state.config ? state.config.lang : I18n.DEFAULT_LANG);
  }

  function t(key, vars) {
    return I18n.t(currentLang(), key, vars);
  }

  const LEGACY_THEME_MAP = {
    coral: 'classic',
    emerald: 'botanical',
    navy: 'baby',
    gold: 'party'
  };

  const PRESET_THEME_MAP = {
    navidad: 'christmas',
    fiesta: 'party',
    babyShower: 'baby',
    cultura: 'botanical',
    oficina: 'classic'
  };

  const THEME_PALETTES = {
    classic: {
      accent: '#d94e34',
      accent2: '#c03d25',
      border: '#d94e34',
      stripe: null,
      soft: '#fdece8',
      letterColor: '#d94e34',
      freeBg: '#fef6e4',
      freeBorder: '#efc671',
      freeText: '#9d5b05',
      cellBorder: '#dfd8cc',
      emblem: '',
      corner: ''
    },
    christmas: {
      accent: '#b81d2f',
      accent2: '#8e1322',
      border: '#195b3b',
      stripe: '#d49a2a',
      soft: '#eef6f0',
      letterColor: '#195b3b',
      freeBg: '#fdf5dc',
      freeBorder: '#d49a2a',
      freeText: '#8c5a00',
      cellBorder: '#d7e3da',
      emblem: '🎄',
      corner: '❄'
    },
    party: {
      accent: '#e04f33',
      accent2: '#e88a25',
      border: '#e04f33',
      stripe: '#f2c14e',
      soft: '#fff4e3',
      letterColor: '#c94429',
      freeBg: '#fff5d6',
      freeBorder: '#e6a229',
      freeText: '#9e5a00',
      cellBorder: '#eddcc7',
      emblem: '🎉',
      corner: '✦'
    },
    baby: {
      accent: '#5492cc',
      accent2: '#7daed9',
      border: '#4d8cc8',
      stripe: '#f0b7d3',
      soft: '#eef5fc',
      letterColor: '#3d75ab',
      freeBg: '#fef0f6',
      freeBorder: '#e29ec0',
      freeText: '#9b3d6f',
      cellBorder: '#d5e4f2',
      emblem: '★',
      corner: '★'
    },
    botanical: {
      accent: '#1b6b4a',
      accent2: '#134d35',
      border: '#1b6b4a',
      stripe: '#c89a3c',
      soft: '#eef5f0',
      letterColor: '#1b6b4a',
      freeBg: '#faf3e1',
      freeBorder: '#c89a3c',
      freeText: '#7d5b10',
      cellBorder: '#d5e2d9',
      emblem: '🌿',
      corner: '❦'
    },
    mono: {
      accent: '#22262b',
      accent2: '#111316',
      border: '#22262b',
      stripe: null,
      soft: '#f2f2f2',
      letterColor: '#1d2125',
      freeBg: '#efefef',
      freeBorder: '#555555',
      freeText: '#111111',
      cellBorder: '#bdbdbd',
      emblem: '',
      corner: '✦'
    }
  };

  function resolveTheme(themeId) {
    const mapped = LEGACY_THEME_MAP[themeId] || themeId || 'classic';
    return THEME_PALETTES[mapped] ? mapped : 'classic';
  }

  function createDefaultState() {
    return {
      activeTab: 'cards',
      config: {
        lang: I18n.DEFAULT_LANG,
        wordsRaw: '',
        title: 'BINGO',
        gridSize: 5,
        cardCount: 12,
        idPrefix: 'T',
        freeCenter: true,
        freeText: I18n.DEFAULT_FREE_TEXT[I18n.DEFAULT_LANG],
        showBingoLetters: true,
        theme: 'classic',
        sheetDecor: true,
        printLayout: '2-landscape'
      },
      game: null,
      caller: {
        autoSpeak: false,
        autoIntervalSec: 7,
        manualMode: false
      },
      validation: {
        mode: 'by-id',
        patternId: 'line',
        customMask: Engine.defaultCustomMask(5),
        selectedCardId: '',
        manualInput: '',
        scannerRevealed: false
      }
    };
  }

  let state = loadState();
  let autoDrawTimer = null;
  let saveDebounceTimer = null;

  // ==================== DOM REFERENCES ====================
  const els = {
    tabButtons: document.querySelectorAll('.tab-btn'),
    tabPanels: {
      cards: document.getElementById('panel-cards'),
      caller: document.getElementById('panel-caller'),
      validator: document.getElementById('panel-validator')
    },
    navCallsBadge: document.getElementById('nav-calls-badge'),
    globalStatusPill: document.getElementById('global-status-pill'),
    langButtons: document.querySelectorAll('[data-lang]'),
    btnExportSession: document.getElementById('btn-export-session'),
    inputImportSession: document.getElementById('input-import-session'),

    // Config & Cards
    wordsInput: document.getElementById('words-input'),
    btnClearWords: document.getElementById('btn-clear-words'),
    presetButtons: document.querySelectorAll('[data-preset]'),
    wordCountBadge: document.getElementById('word-count-badge'),
    wordAdvice: document.getElementById('word-advice'),
    wordAdviceTitle: document.getElementById('word-advice-title'),
    wordAdviceLine: document.getElementById('word-advice-line'),
    wordAdviceBlackout: document.getElementById('word-advice-blackout'),
    wordAdviceNote: document.getElementById('word-advice-note'),
    wordHint: document.getElementById('word-hint'),
    cardTitleInput: document.getElementById('card-title-input'),
    gridSizeButtons: document.querySelectorAll('[data-grid-size]'),
    cardCountInput: document.getElementById('card-count-input'),
    idPrefixInput: document.getElementById('id-prefix-input'),
    freeTextInput: document.getElementById('free-text-input'),
    freeCenterCheckbox: document.getElementById('free-center-checkbox'),
    freeCenterRow: document.getElementById('free-center-row'),
    bingoHeaderCheckbox: document.getElementById('bingo-header-checkbox'),
    bingoHeaderRow: document.getElementById('bingo-header-row'),
    themeSwatches: document.querySelectorAll('[data-theme]'),
    sheetDecorCheckbox: document.getElementById('sheet-decor-checkbox'),
    btnGenerateCards: document.getElementById('btn-generate-cards'),
    cardsStageTitle: document.getElementById('cards-stage-title'),
    cardsStageSubtitle: document.getElementById('cards-stage-subtitle'),
    cardsFilterInput: document.getElementById('cards-filter-input'),
    printLayoutSelect: document.getElementById('print-layout-select'),
    btnPrintAll: document.getElementById('btn-print-all'),
    cardsEmptyState: document.getElementById('cards-empty-state'),
    cardsGrid: document.getElementById('cards-grid'),

    // Caller
    callerEmptyState: document.getElementById('caller-empty-state'),
    callerWorkspace: document.getElementById('caller-workspace'),
    btnGoCardsFromCaller: document.getElementById('btn-go-cards-from-caller'),
    callerCounterLabel: document.getElementById('caller-counter-label'),
    callerRemainingLabel: document.getElementById('caller-remaining-label'),
    callerProgressFill: document.getElementById('caller-progress-fill'),
    callerPatternPill: document.getElementById('caller-pattern-pill'),
    btnToggleProjector: document.getElementById('btn-toggle-projector'),
    callerTurnBadge: document.getElementById('caller-turn-badge'),
    callerCurrentWord: document.getElementById('caller-current-word'),
    callerRecent: document.getElementById('caller-recent'),
    btnDrawNext: document.getElementById('btn-draw-next'),
    btnSpeakCurrent: document.getElementById('btn-speak-current'),
    toggleAutoSpeak: document.getElementById('toggle-auto-speak'),
    btnToggleAutoDraw: document.getElementById('btn-toggle-autodraw'),
    autoDrawInterval: document.getElementById('autodraw-interval'),
    btnUndoCall: document.getElementById('btn-undo-call'),
    btnResetDraw: document.getElementById('btn-reset-draw'),
    historySearchInput: document.getElementById('history-search-input'),
    callerHistoryList: document.getElementById('caller-history-list'),
    toggleManualCall: document.getElementById('toggle-manual-call'),
    masterBoardHint: document.getElementById('master-board-hint'),
    callerMasterBoard: document.getElementById('caller-master-board'),

    // Validator
    validatorEmptyState: document.getElementById('validator-empty-state'),
    validatorWorkspace: document.getElementById('validator-workspace'),
    btnGoCardsFromValidator: document.getElementById('btn-go-cards-from-validator'),
    patternDescription: document.getElementById('pattern-description'),
    patternPills: document.getElementById('pattern-pills'),
    patternMiniGrid: document.getElementById('pattern-mini-grid'),
    patternPreviewLabel: document.getElementById('pattern-preview-label'),
    patternCustomHint: document.getElementById('pattern-custom-hint'),
    valModeButtons: document.querySelectorAll('[data-val-mode]'),
    valModeById: document.getElementById('val-mode-by-id'),
    valModeManual: document.getElementById('val-mode-manual'),
    validatorIdInput: document.getElementById('validator-id-input'),
    validatorCardSelect: document.getElementById('validator-card-select'),
    btnRunValidate: document.getElementById('btn-run-validate'),
    validatorResultArea: document.getElementById('validator-result-area'),
    manualWordsInput: document.getElementById('manual-words-input'),
    btnValidateManual: document.getElementById('btn-validate-manual'),
    btnClearManual: document.getElementById('btn-clear-manual'),
    manualValidationResult: document.getElementById('manual-validation-result'),
    toggleScannerReveal: document.getElementById('toggle-scanner-reveal'),
    btnRevealScanner: document.getElementById('btn-reveal-scanner'),
    scannerLocked: document.getElementById('scanner-locked'),
    scannerResults: document.getElementById('scanner-results'),

    toastRegion: document.getElementById('toast-region'),
    printSheet: document.getElementById('print-sheet')
  };

  // ==================== STORAGE & HELPERS ====================
  // Copies only the known settings whose type matches the default.
  function pickSettings(defaults, raw) {
    const result = { ...defaults };
    Object.keys(defaults).forEach((key) => {
      const value = raw ? raw[key] : undefined;
      if (typeof value === typeof defaults[key] && Array.isArray(value) === Array.isArray(defaults[key])) {
        result[key] = value;
      }
    });
    return result;
  }

  // Saved and imported data is untrusted: rebuild it instead of using it as is.
  function sanitizeState(raw) {
    const defaults = createDefaultState();
    const config = pickSettings(defaults.config, raw.config);
    config.lang = I18n.resolveLang(config.lang);
    if (![3, 4, 5].includes(config.gridSize)) config.gridSize = defaults.config.gridSize;
    config.cardCount = Math.max(1, Math.min(200, Math.floor(config.cardCount) || 1));

    const validation = pickSettings(defaults.validation, raw.validation);
    validation.customMask = validation.customMask.slice(0, 25).map(Boolean);

    return {
      activeTab: ['cards', 'caller', 'validator'].includes(raw.activeTab) ? raw.activeTab : defaults.activeTab,
      config,
      game: Engine.sanitizeGame(raw.game),
      caller: pickSettings(defaults.caller, raw.caller),
      validation
    };
  }

  function loadState() {
    const defaults = createDefaultState();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      return sanitizeState(JSON.parse(raw));
    } catch (_) {
      return defaults;
    }
  }

  function saveState(immediate) {
    const commit = () => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch (_) {
        // Ignore storage quota errors cleanly
      }
    };
    if (immediate) {
      clearTimeout(saveDebounceTimer);
      commit();
    } else {
      clearTimeout(saveDebounceTimer);
      saveDebounceTimer = setTimeout(commit, 180);
    }
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(message, type) {
    const el = document.createElement('div');
    el.className = `toast${type ? ` ${type}` : ''}`;
    el.textContent = message;
    els.toastRegion.appendChild(el);
    setTimeout(() => {
      el.remove();
    }, 3200);
  }

  function getCellSizeClass(text) {
    const len = String(text || '').length;
    if (len >= 22) return 'text-xs';
    if (len >= 15) return 'text-sm';
    if (len >= 10) return 'text-md';
    return '';
  }

  function ensureCustomMaskMatchesGame() {
    const size = state.game ? state.game.gridSize : state.config.gridSize;
    const expectedLen = size * size;
    if (!Array.isArray(state.validation.customMask) || state.validation.customMask.length !== expectedLen) {
      state.validation.customMask = Engine.defaultCustomMask(size);
    }
  }

  // ==================== NAVIGATION & HEADER ====================
  function switchTab(tabName) {
    if (!els.tabPanels[tabName]) return;
    if (tabName !== 'caller') {
      stopAutoDraw();
      document.body.classList.remove('projector-mode');
      updateProjectorButton();
    }
    state.activeTab = tabName;
    els.tabButtons.forEach((btn) => {
      const isActive = btn.dataset.tab === tabName;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-selected', String(isActive));
    });
    Object.entries(els.tabPanels).forEach(([key, panel]) => {
      panel.classList.toggle('active', key === tabName);
    });
    saveState();

    if (tabName === 'caller') renderCaller();
    if (tabName === 'validator') renderValidator();
  }

  function applyStaticTranslations() {
    const lang = currentLang();
    document.documentElement.lang = lang;
    document.title = t('pageTitle');

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      el.textContent = t(el.dataset.i18n);
    });
    document.querySelectorAll('[data-i18n-html]').forEach((el) => {
      el.innerHTML = t(el.dataset.i18nHtml);
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      el.setAttribute('placeholder', t(el.dataset.i18nPlaceholder));
    });
    document.querySelectorAll('[data-i18n-title]').forEach((el) => {
      el.setAttribute('title', t(el.dataset.i18nTitle));
    });

    els.langButtons.forEach((btn) => {
      const active = btn.dataset.lang === lang;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  function setLanguage(newLang) {
    const code = I18n.resolveLang(newLang);
    state.config.lang = code;
    if (I18n.DEFAULT_FREE_SET.has(String(state.config.freeText || '').trim())) {
      state.config.freeText = I18n.DEFAULT_FREE_TEXT[code];
      els.freeTextInput.value = state.config.freeText;
    }
    applyStaticTranslations();
    updateWordStats();
    updateAutoDrawButton();
    updateProjectorButton();
    renderAll();
    saveState(true);
  }

  function renderHeaderStatus() {
    if (!state.game) {
      els.globalStatusPill.textContent = t('statusNoCards');
      els.navCallsBadge.hidden = true;
      return;
    }
    const cardCount = state.game.cards.length;
    const calledCount = state.game.calledWords.length;
    const totalWords = state.game.wordPool.length;
    els.globalStatusPill.textContent = t('statusSummary', {
      cards: cardCount,
      called: calledCount,
      total: totalWords
    });
    els.navCallsBadge.textContent = String(calledCount);
    els.navCallsBadge.hidden = calledCount === 0;
  }

  // ==================== TAB 1: CONFIG & CARDS ====================
  function syncConfigInputsFromState() {
    const cfg = state.config;
    els.wordsInput.value = cfg.wordsRaw;
    els.cardTitleInput.value = cfg.title;
    els.cardCountInput.value = String(cfg.cardCount);
    els.idPrefixInput.value = cfg.idPrefix;
    els.freeTextInput.value = cfg.freeText;
    els.freeCenterCheckbox.checked = Boolean(cfg.freeCenter);
    els.bingoHeaderCheckbox.checked = Boolean(cfg.showBingoLetters);
    els.sheetDecorCheckbox.checked = cfg.sheetDecor !== false;
    const validLayouts = ['1', '2-landscape', '2', '4'];
    const layoutKey = validLayouts.includes(String(cfg.printLayout)) ? String(cfg.printLayout) : '2-landscape';
    cfg.printLayout = layoutKey;
    els.printLayoutSelect.value = layoutKey;

    const activeTheme = resolveTheme(cfg.theme);
    cfg.theme = activeTheme;

    els.gridSizeButtons.forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.gridSize) === Number(cfg.gridSize));
    });
    els.themeSwatches.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.theme === activeTheme);
    });

    updateConfigDependentControls();
    updateWordStats();
  }

  function updateConfigDependentControls() {
    const size = Number(state.config.gridSize);
    const canHaveFree = size % 2 === 1;
    els.freeCenterCheckbox.disabled = !canHaveFree;
    els.freeCenterRow.classList.toggle('disabled', !canHaveFree);
    els.freeTextInput.disabled = !canHaveFree || !state.config.freeCenter;

    const is5x5 = size === 5;
    els.bingoHeaderCheckbox.disabled = !is5x5;
    els.bingoHeaderRow.classList.toggle('disabled', !is5x5);
  }

  // Highest acceptable chance of a tie; a full card needs a looser goal or games get too long.
  const TIE_GOALS = { line: 0.15, blackout: 0.25 };

  function getWordAdvice(patternId, wordCount) {
    const setup = {
      cardCount: state.config.cardCount,
      gridSize: Number(state.config.gridSize),
      freeCenter: state.config.freeCenter,
      patternId
    };
    const tie = Engine.tieProbability({ ...setup, wordCount });
    return {
      patternId,
      suggested: Engine.suggestWordCount({ ...setup, maxTie: TIE_GOALS[patternId] }),
      tie,
      ok: tie !== null && tie <= TIE_GOALS[patternId]
    };
  }

  function renderWordAdvice(wordCount) {
    const cards = Number(state.config.cardCount);
    const line = getWordAdvice('line', wordCount);
    const blackout = getWordAdvice('blackout', wordCount);

    els.wordAdviceTitle.textContent = cards === 1 ? t('adviceTitleOne') : t('adviceTitle', { cards });

    [[els.wordAdviceLine, line], [els.wordAdviceBlackout, blackout]].forEach(([row, advice]) => {
      let tieText = t('adviceTieUnknown');
      if (advice.tie !== null) {
        const percent = advice.tie > 0 && advice.tie < 0.01 ? '<1' : String(Math.round(advice.tie * 100));
        tieText = `${advice.ok ? '✓' : '⚠'} ${t('adviceTie', { count: wordCount, percent })}`;
      }
      row.innerHTML = `
        <span class="word-advice-name">${escapeHtml(t(`pattern_${advice.patternId}_name`))}</span>
        <strong>${escapeHtml(t('adviceWords', { n: advice.suggested }))}</strong>
        <span class="word-advice-tie ${advice.tie === null ? '' : advice.ok ? 'ok' : 'low'}">${escapeHtml(tieText)}</span>`;
    });

    els.wordAdvice.classList.toggle('low', !line.ok);
    els.wordAdviceNote.textContent = t('adviceNote');
    return line;
  }

  function updateWordStats() {
    const parsed = Engine.parseWordList(state.config.wordsRaw);
    const needed = Engine.requiredWordCount(state.config.gridSize, state.config.freeCenter);
    const isReady = parsed.words.length >= needed;

    els.wordCountBadge.textContent = t('wordsCountBadge', { count: parsed.words.length, needed });
    els.wordCountBadge.classList.toggle('ready', isReady);
    const lineAdvice = renderWordAdvice(parsed.words.length);

    const hints = [];
    if (!isReady) {
      hints.push(t('wordsMissing', { n: needed - parsed.words.length }));
    } else if (parsed.words.length > needed || !lineAdvice.ok) {
      hints.push(
        lineAdvice.ok
          ? t('wordsExtra', { n: parsed.words.length - needed })
          : t('wordsSuggested', { n: lineAdvice.suggested })
      );
    }
    if (parsed.duplicatesRemoved > 0) {
      hints.push(
        parsed.duplicatesRemoved === 1
          ? t('wordsDupOne')
          : t('wordsDupMany', { n: parsed.duplicatesRemoved })
      );
    }
    els.wordHint.textContent = hints.join(' · ');
  }

  function handleGenerateCards() {
    const parsed = Engine.parseWordList(state.config.wordsRaw);
    const needed = Engine.requiredWordCount(state.config.gridSize, state.config.freeCenter);

    if (parsed.words.length < needed) {
      showToast(t('toastNeedWords', { needed, count: parsed.words.length }), 'error');
      els.wordsInput.focus();
      return;
    }

    if (state.game && state.game.calledWords.length > 0) {
      const confirmed = window.confirm(t('confirmRegenerate'));
      if (!confirmed) return;
    }

    stopAutoDraw();

    try {
      const result = Engine.generateCards({
        words: parsed.words,
        count: state.config.cardCount,
        gridSize: state.config.gridSize,
        freeCenter: state.config.freeCenter,
        freeText: state.config.freeText,
        idPrefix: state.config.idPrefix
      });

      state.game = {
        wordPool: parsed.words,
        cards: result.cards,
        gridSize: Number(state.config.gridSize),
        freeCenter: Engine.hasFreeCenter(state.config.gridSize, state.config.freeCenter),
        title: (state.config.title || 'BINGO').trim() || 'BINGO',
        showBingoLetters: Boolean(state.config.showBingoLetters && Number(state.config.gridSize) === 5),
        theme: resolveTheme(state.config.theme),
        calledWords: [],
        remainingWords: Engine.createDrawDeck(parsed.words),
        createdAt: new Date().toISOString()
      };

      state.validation.selectedCardId = result.cards[0] ? result.cards[0].id : '';
      ensureCustomMaskMatchesGame();
      saveState(true);

      renderAll();
      showToast(t('toastCardsGenerated', { count: result.cards.length }), 'success');
    } catch (err) {
      showToast(err.message || t('toastGenerateError'), 'error');
    }
  }

  function buildBingoCardHtml(card, options) {
    const opts = options || {};
    const title = opts.title || (state.game ? state.game.title : 'BINGO');
    const theme = resolveTheme(opts.theme || (state.game ? state.game.theme : state.config.theme));
    const palette = THEME_PALETTES[theme];
    const showBingoLetters =
      opts.showBingoLetters !== undefined
        ? opts.showBingoLetters
        : Boolean(state.game && state.game.showBingoLetters && card.gridSize === 5);

    const validationCells = opts.validation ? opts.validation.cells : null;
    const cells = validationCells || card.cells;

    const emblemHtml = palette.emblem
      ? `<span class="bingo-card-emblem" aria-hidden="true">${palette.emblem}</span>`
      : '';

    const lettersHtml =
      showBingoLetters && card.gridSize === 5
        ? '<div class="bingo-col-letters" aria-hidden="true"><span>B</span><span>I</span><span>N</span><span>G</span><span>O</span></div>'
        : '';

    const cellsHtml = cells
      .map((cell) => {
        const classes = ['bingo-cell'];
        const sizeCls = getCellSizeClass(cell.text);
        if (sizeCls) classes.push(sizeCls);
        if (cell.isFree) classes.push('is-free');

        let orderTag = '';
        if (validationCells) {
          if (cell.inWinningLine) {
            classes.push('val-winning');
          } else if (cell.matched) {
            classes.push('val-matched');
          } else {
            classes.push('val-unmatched');
          }
          if (!cell.isFree && cell.callOrder) {
            orderTag = `<span class="cell-order-tag">#${cell.callOrder}</span>`;
          }
        }

        return `<div class="${classes.join(' ')}">${orderTag}<span>${escapeHtml(cell.text)}</span></div>`;
      })
      .join('');

    return `
      <article class="bingo-card theme-${escapeHtml(theme)}">
        <div class="bingo-card-header">
          <div class="bingo-card-title-wrap">
            ${emblemHtml}
            <h3 class="bingo-card-title">${escapeHtml(title)}</h3>
          </div>
          <span class="bingo-card-id">${escapeHtml(card.id)}</span>
        </div>
        ${lettersHtml}
        <div class="bingo-board size-${Number(card.gridSize)}">
          ${cellsHtml}
        </div>
        <div class="bingo-card-footer">
          <span>${escapeHtml(t('cardFooterGrid', { size: card.gridSize }))}</span>
          <span>${escapeHtml(t('cardFooterCode'))} <strong>${escapeHtml(card.id)}</strong></span>
        </div>
      </article>
    `;
  }

  function resolvePrintSpec(layoutVal) {
    const key = String(layoutVal || '2-landscape');
    if (key === '1') return { key: '1', perPage: 1, orientation: 'portrait', className: 'layout-1' };
    if (key === '2') return { key: '2', perPage: 2, orientation: 'portrait', className: 'layout-2' };
    if (key === '4') return { key: '4', perPage: 4, orientation: 'portrait', className: 'layout-4' };
    return { key: '2-landscape', perPage: 2, orientation: 'landscape', className: 'layout-2-landscape' };
  }

  function setPrintPageOrientation(orientation) {
    let styleEl = document.getElementById('dynamic-print-page-style');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'dynamic-print-page-style';
      document.head.appendChild(styleEl);
    }
    const sizeRule = orientation === 'landscape' ? 'landscape' : 'portrait';
    styleEl.textContent = `@media print { @page { size: ${sizeRule}; margin: 7mm; } }`;
  }

  function updatePrintButtonLabel() {
    if (!state.game || !state.game.cards.length) {
      els.btnPrintAll.textContent = t('btnPrint');
      return;
    }
    const spec = resolvePrintSpec(state.config.printLayout);
    const sheets = Math.ceil(state.game.cards.length / spec.perPage);
    const unit = sheets === 1 ? t('sheetOne') : t('sheetMany');
    els.btnPrintAll.textContent = t('btnPrintPages', { sheets, unit });
  }

  function renderCardsStage() {
    updatePrintButtonLabel();
    if (!state.game || !state.game.cards.length) {
      els.cardsEmptyState.hidden = false;
      els.cardsGrid.hidden = true;
      els.btnPrintAll.disabled = true;
      els.cardsStageTitle.textContent = t('stageTitleEmpty');
      els.cardsStageSubtitle.textContent = t('stageSubtitleEmpty');
      return;
    }

    const { cards, wordPool, gridSize } = state.game;
    const filter = Engine.normalizeLoose(els.cardsFilterInput.value);
    const filtered = !filter
      ? cards
      : cards.filter((card) => {
          if (Engine.normalizeLoose(card.id).includes(filter)) return true;
          if (String(card.index) === filter) return true;
          return card.cells.some((c) => Engine.normalizeLoose(c.text).includes(filter));
        });

    els.cardsEmptyState.hidden = true;
    els.cardsGrid.hidden = false;
    els.btnPrintAll.disabled = false;

    els.cardsStageTitle.textContent = t('stageTitleCount', { count: cards.length, size: gridSize });
    els.cardsStageSubtitle.textContent =
      filtered.length === cards.length
        ? t('stageSubtitleAll', { words: wordPool.length })
        : t('stageSubtitleFiltered', { shown: filtered.length, total: cards.length });

    if (!filtered.length) {
      els.cardsGrid.innerHTML = `<div class="empty-state card-surface" style="grid-column:1/-1"><p class="muted-note">${escapeHtml(t('cardsFilterEmpty', { query: els.cardsFilterInput.value }))}</p></div>`;
      return;
    }

    els.cardsGrid.innerHTML = filtered
      .map(
        (card) => `
          <div class="bingo-card-wrap">
            ${buildBingoCardHtml(card)}
            <div class="bingo-card-actions">
              <button type="button" class="btn btn-ghost btn-sm" data-card-action="validate" data-card-id="${escapeHtml(card.id)}">
                ${escapeHtml(t('cardActionValidate'))}
              </button>
              <button type="button" class="btn btn-ghost btn-sm" data-card-action="print" data-card-id="${escapeHtml(card.id)}">
                ${escapeHtml(t('cardActionPrint'))}
              </button>
              <button type="button" class="btn btn-secondary btn-sm" data-card-action="png" data-card-id="${escapeHtml(card.id)}">
                ${escapeHtml(t('cardActionPng'))}
              </button>
            </div>
          </div>
        `
      )
      .join('');
  }

  // ==================== PRINT & PNG EXPORT ====================
  function printCards(cardsToPrint, layoutChoice) {
    if (!cardsToPrint || !cardsToPrint.length || !state.game) return;
    const spec = resolvePrintSpec(layoutChoice);
    setPrintPageOrientation(spec.orientation);

    const theme = resolveTheme(state.game.theme || state.config.theme);
    const palette = THEME_PALETTES[theme];
    const decorated = state.config.sheetDecor !== false;

    const cornersHtml =
      decorated && palette.corner
        ? `
          <span class="sheet-corner tl" style="color:${palette.border}" aria-hidden="true">${palette.corner}</span>
          <span class="sheet-corner tr" style="color:${palette.border}" aria-hidden="true">${palette.corner}</span>
          <span class="sheet-corner bl" style="color:${palette.border}" aria-hidden="true">${palette.corner}</span>
          <span class="sheet-corner br" style="color:${palette.border}" aria-hidden="true">${palette.corner}</span>
        `
        : '';

    const pagesHtml = [];

    for (let i = 0; i < cardsToPrint.length; i += spec.perPage) {
      const slice = cardsToPrint.slice(i, i + spec.perPage);
      let innerHtml = '';
      if (spec.perPage === 2 && slice.length === 2) {
        const cutClass = spec.orientation === 'landscape' ? 'print-cut-line vertical' : 'print-cut-line';
        innerHtml = `${buildBingoCardHtml(slice[0])}<div class="${cutClass}" aria-hidden="true">✂</div>${buildBingoCardHtml(slice[1])}`;
      } else {
        innerHtml = slice.map((card) => buildBingoCardHtml(card)).join('');
      }
      const cls = `print-page ${spec.className} design-${theme}${decorated ? ' decorated' : ''}`;
      pagesHtml.push(`<div class="${cls}">${cornersHtml}${innerHtml}</div>`);
    }

    els.printSheet.innerHTML = pagesHtml.join('');
    window.print();
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function wrapCanvasText(ctx, text, maxWidth) {
    const words = String(text || '').split(/\s+/);
    const lines = [];
    let current = '';

    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        if (current) lines.push(current);
        // Break overly long single word if needed
        if (ctx.measureText(word).width > maxWidth) {
          let chunk = '';
          for (const ch of word) {
            if (ctx.measureText(chunk + ch).width <= maxWidth) {
              chunk += ch;
            } else {
              if (chunk) lines.push(chunk);
              chunk = ch;
            }
          }
          current = chunk;
        } else {
          current = word;
        }
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  function downloadCardAsPng(card) {
    if (!card || !state.game) return;
    const theme = resolveTheme(state.game.theme || state.config.theme);
    const palette = THEME_PALETTES[theme];
    const showLetters = Boolean(state.game.showBingoLetters && card.gridSize === 5);

    const width = 1000;
    const headerH = 116;
    const lettersH = showLetters ? 56 : 0;
    const boardPad = 28;
    const footerH = 54;
    const boardSize = width - boardPad * 2;
    const height = headerH + lettersH + boardSize + boardPad * 2 + footerH;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    // Outer white card with border
    ctx.fillStyle = '#ffffff';
    drawRoundedRect(ctx, 4, 4, width - 8, height - 8, 28);
    ctx.fill();
    ctx.save();
    ctx.clip();

    // Header gradient bar
    const grad = ctx.createLinearGradient(0, 0, width, headerH);
    grad.addColorStop(0, palette.accent);
    grad.addColorStop(1, palette.accent2 || palette.accent);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, headerH);

    // Subtle festive decorations on header
    if (theme === 'christmas') {
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 2;
      [[180, 26, 12], [430, 86, 14], [640, 30, 11], [760, 82, 13]].forEach(([sx, sy, r]) => {
        ctx.beginPath();
        ctx.moveTo(sx - r, sy); ctx.lineTo(sx + r, sy);
        ctx.moveTo(sx, sy - r); ctx.lineTo(sx, sy + r);
        ctx.moveTo(sx - r * 0.7, sy - r * 0.7); ctx.lineTo(sx + r * 0.7, sy + r * 0.7);
        ctx.moveTo(sx + r * 0.7, sy - r * 0.7); ctx.lineTo(sx - r * 0.7, sy + r * 0.7);
        ctx.stroke();
      });
    } else if (theme === 'party') {
      const dots = [[160, 24, '#ffe082'], [390, 88, '#80deea'], [560, 22, '#ffffff'], [720, 74, '#fff59d']];
      dots.forEach(([dx, dy, col]) => {
        ctx.fillStyle = col;
        ctx.globalAlpha = 0.45;
        ctx.beginPath();
        ctx.arc(dx, dy, 6, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
    }

    if (palette.stripe) {
      ctx.fillStyle = palette.stripe;
      ctx.fillRect(0, headerH - 6, width, 6);
    }

    // Title
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 40px "Avenir Next", "Segoe UI", system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    const rawTitle = (state.game.title || 'BINGO').toUpperCase();
    const titleText = palette.emblem ? `${palette.emblem} ${rawTitle}` : rawTitle;
    ctx.fillText(titleText, 36, headerH / 2 - 1, width - 260);

    // ID pill
    ctx.font = '700 26px ui-monospace, Menlo, monospace';
    const idText = card.id;
    const idW = ctx.measureText(idText).width + 38;
    const idX = width - 36 - idW;
    const idY = headerH / 2 - 25;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    drawRoundedRect(ctx, idX, idY, idW, 48, 24);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(idText, idX + idW / 2, headerH / 2 - 1);

    // Optional B-I-N-G-O header
    let yCursor = headerH;
    if (showLetters) {
      ctx.fillStyle = palette.soft;
      ctx.fillRect(0, yCursor, width, lettersH);
      ctx.fillStyle = palette.border || palette.accent;
      ctx.fillRect(0, yCursor + lettersH - 3, width, 3);

      const letters = ['B', 'I', 'N', 'G', 'O'];
      const colW = (width - boardPad * 2) / 5;
      ctx.fillStyle = palette.letterColor || palette.accent;
      ctx.font = '900 32px "Avenir Next", "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      letters.forEach((letter, i) => {
        ctx.fillText(letter, boardPad + colW * i + colW / 2, yCursor + lettersH / 2);
      });
      yCursor += lettersH;
    }

    // Cells grid
    const n = card.gridSize;
    const gap = n === 5 ? 12 : 16;
    const cellSize = (boardSize - gap * (n - 1)) / n;
    const gridTop = yCursor + boardPad;

    card.cells.forEach((cell) => {
      const cx = boardPad + cell.col * (cellSize + gap);
      const cy = gridTop + cell.row * (cellSize + gap);

      ctx.fillStyle = cell.isFree ? palette.freeBg : '#ffffff';
      ctx.strokeStyle = cell.isFree ? palette.freeBorder : (palette.cellBorder || '#dfd8cc');
      ctx.lineWidth = 3;
      drawRoundedRect(ctx, cx, cy, cellSize, cellSize, 16);
      ctx.fill();
      ctx.stroke();

      // Fit text nicely inside cell
      const maxTextW = cellSize - 22;
      const maxTextH = cellSize - 22;
      let fontSize = n === 3 ? 34 : n === 4 ? 28 : 23;
      const minFontSize = 13;
      let lines = [];

      while (fontSize >= minFontSize) {
        ctx.font = `${cell.isFree ? 800 : 600} ${fontSize}px "Avenir Next", "Segoe UI", system-ui, sans-serif`;
        lines = wrapCanvasText(ctx, cell.text, maxTextW);
        const lineHeight = fontSize * 1.2;
        if (lines.length * lineHeight <= maxTextH) break;
        fontSize -= 2;
      }

      const lineHeight = fontSize * 1.2;
      const totalH = lines.length * lineHeight;
      const startY = cy + (cellSize - totalH) / 2 + lineHeight / 2;

      ctx.fillStyle = cell.isFree ? palette.freeText : '#1d232a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      lines.forEach((line, idx) => {
        ctx.fillText(line, cx + cellSize / 2, startY + idx * lineHeight);
      });
    });

    // Footer
    const footerY = height - footerH;
    ctx.strokeStyle = '#ece5da';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, footerY);
    ctx.lineTo(width, footerY);
    ctx.stroke();

    ctx.fillStyle = '#5b6470';
    ctx.font = '600 20px "Avenir Next", "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${t('brandTitle')} · ${t('cardFooterGrid', { size: n })}`, 32, footerY + footerH / 2);

    ctx.textAlign = 'right';
    ctx.font = '700 21px ui-monospace, Menlo, monospace';
    ctx.fillText(`${t('cardFooterCode')} ${card.id}`, width - 32, footerY + footerH / 2);

    ctx.restore();

    // Outer accent stroke
    ctx.strokeStyle = palette.border || palette.accent;
    ctx.lineWidth = 8;
    drawRoundedRect(ctx, 4, 4, width - 8, height - 8, 28);
    ctx.stroke();

    const fileName = `bingo-${card.id.toLowerCase()}.png`;
    const triggerDownload = (href, shouldRevoke) => {
      const a = document.createElement('a');
      a.href = href;
      a.download = fileName;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        a.remove();
        if (shouldRevoke) URL.revokeObjectURL(href);
      }, 1000);
    };
    if (canvas.toBlob) {
      canvas.toBlob((blob) => {
        if (!blob) {
          triggerDownload(canvas.toDataURL('image/png'), false);
          return;
        }
        triggerDownload(URL.createObjectURL(blob), true);
      }, 'image/png');
    } else {
      triggerDownload(canvas.toDataURL('image/png'), false);
    }
    showToast(t('toastPngDownloaded', { id: card.id }), 'success');
  }

  // ==================== TAB 2: CALLER ====================
  function speakWord(word) {
    if (!word || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(word);
      const lang = currentLang();
      const defaultLocale = lang === 'en' ? 'en-US' : lang === 'fr' ? 'fr-FR' : 'es-ES';
      const voices = window.speechSynthesis.getVoices() || [];
      const matchingVoice = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(lang));
      if (matchingVoice) utterance.voice = matchingVoice;
      utterance.lang = matchingVoice ? matchingVoice.lang : defaultLocale;
      utterance.rate = 0.96;
      window.speechSynthesis.speak(utterance);
    } catch (_) {
      // Ignore speech synthesis errors on restricted browsers
    }
  }

  function stopAutoDraw() {
    if (autoDrawTimer) {
      clearInterval(autoDrawTimer);
      autoDrawTimer = null;
    }
    updateAutoDrawButton();
  }

  function updateAutoDrawButton() {
    const running = Boolean(autoDrawTimer);
    els.btnToggleAutoDraw.classList.toggle('is-running', running);
    els.btnToggleAutoDraw.textContent = running ? t('btnAutoDrawPause') : t('btnAutoDrawStart');
  }

  function toggleAutoDraw() {
    if (!state.game) return;
    if (autoDrawTimer) {
      stopAutoDraw();
      return;
    }
    if (!state.game.remainingWords.length) {
      showToast(t('toastBagEmpty'));
      return;
    }
    drawNextWord();
    const ms = Math.max(2, Number(state.caller.autoIntervalSec) || 7) * 1000;
    autoDrawTimer = setInterval(() => {
      if (!state.game || !state.game.remainingWords.length) {
        stopAutoDraw();
        showToast(t('toastDrawCompleted'));
        return;
      }
      drawNextWord();
    }, ms);
    updateAutoDrawButton();
  }

  function drawNextWord() {
    if (!state.game) return;
    if (!state.game.remainingWords.length) {
      stopAutoDraw();
      showToast(t('toastBagEmpty'));
      return;
    }

    const { word: nextWord, remaining } = Engine.drawRandomWord(state.game.remainingWords);
    if (!nextWord) return;
    state.game.remainingWords = remaining;
    state.game.calledWords.push(nextWord);
    saveState(true);

    renderHeaderStatus();
    renderCaller(true);
    if (state.activeTab === 'validator') renderValidator();

    if (state.caller.autoSpeak) {
      speakWord(nextWord);
    }
  }

  function undoLastCall() {
    if (!state.game || !state.game.calledWords.length) return;
    stopAutoDraw();
    const removed = state.game.calledWords.pop();
    state.game.remainingWords = Engine.shuffle([...state.game.remainingWords, removed]);
    saveState(true);

    renderHeaderStatus();
    renderCaller(false);
    showToast(t('toastUndone', { word: removed }));
  }

  function resetDraw() {
    if (!state.game) return;
    if (state.game.calledWords.length > 0) {
      const ok = window.confirm(t('confirmResetDraw'));
      if (!ok) return;
    }
    stopAutoDraw();
    state.game.calledWords = [];
    state.game.remainingWords = Engine.createDrawDeck(state.game.wordPool);
    saveState(true);

    renderHeaderStatus();
    renderCaller(false);
    showToast(t('toastDrawReset'), 'success');
  }

  function toggleManualWord(word) {
    if (!state.game || !state.caller.manualMode) return;
    stopAutoDraw();
    const norm = Engine.normalizeWord(word);
    const calledIdx = state.game.calledWords.findIndex((w) => Engine.normalizeWord(w) === norm);

    if (calledIdx >= 0) {
      const [removed] = state.game.calledWords.splice(calledIdx, 1);
      state.game.remainingWords = Engine.shuffle([...state.game.remainingWords, removed]);
      showToast(t('toastManualUnmarked', { word: removed }));
    } else {
      const remIdx = state.game.remainingWords.findIndex((w) => Engine.normalizeWord(w) === norm);
      const chosen = remIdx >= 0 ? state.game.remainingWords.splice(remIdx, 1)[0] : word;
      state.game.calledWords.push(chosen);
      if (state.caller.autoSpeak) speakWord(chosen);
      showToast(t('toastManualMarked', { word: chosen }));
    }

    saveState(true);
    renderHeaderStatus();
    renderCaller(calledIdx < 0);
  }

  function updateProjectorButton() {
    const active = document.body.classList.contains('projector-mode');
    els.btnToggleProjector.textContent = active ? t('btnProjectorExit') : t('btnProjector');
  }

  function renderCaller(animateWord) {
    if (!state.game) {
      els.callerEmptyState.hidden = false;
      els.callerWorkspace.hidden = true;
      return;
    }

    els.callerEmptyState.hidden = true;
    els.callerWorkspace.hidden = false;

    const { wordPool, calledWords, remainingWords } = state.game;
    const total = wordPool.length;
    const calledCount = calledWords.length;
    const pct = total ? Math.round((calledCount / total) * 100) : 0;

    els.callerCounterLabel.textContent = t('callerCounter', { called: calledCount, total });
    els.callerRemainingLabel.textContent = t('callerRemaining', { remaining: remainingWords.length });
    els.callerProgressFill.style.width = `${pct}%`;

    const patId = Engine.WIN_PATTERNS[state.validation.patternId] ? state.validation.patternId : 'line';
    els.callerPatternPill.textContent = t('callerPatternBadge', { name: t(`pattern_${patId}_name`) });

    els.toggleAutoSpeak.checked = Boolean(state.caller.autoSpeak);
    els.autoDrawInterval.value = String(state.caller.autoIntervalSec || 7);
    els.toggleManualCall.checked = Boolean(state.caller.manualMode);
    els.masterBoardHint.textContent = state.caller.manualMode
      ? t('masterBoardHintManual')
      : t('masterBoardHint');

    const current = calledCount > 0 ? calledWords[calledCount - 1] : null;
    els.btnDrawNext.disabled = remainingWords.length === 0;
    els.btnDrawNext.innerHTML =
      remainingWords.length === 0
        ? escapeHtml(t('btnBagEmpty'))
        : `${escapeHtml(t('btnDrawNext'))} <kbd class="kbd-hint">${escapeHtml(t('kbdSpace'))}</kbd>`;
    els.btnSpeakCurrent.disabled = !current;
    els.btnUndoCall.disabled = calledCount === 0;

    if (!current) {
      els.callerTurnBadge.textContent = t('callerReadyBadge');
      els.callerCurrentWord.textContent = t('callerReadyPrompt');
      els.callerRecent.innerHTML = '';
    } else {
      els.callerTurnBadge.textContent = t('callerTurnBadge', { turn: calledCount, total });
      els.callerCurrentWord.textContent = current;
      if (animateWord) {
        els.callerCurrentWord.classList.remove('pop-in');
        void els.callerCurrentWord.offsetWidth;
        els.callerCurrentWord.classList.add('pop-in');
      }

      const prevSlice = calledWords.slice(Math.max(0, calledCount - 5), calledCount - 1).reverse();
      els.callerRecent.innerHTML = prevSlice
        .map((w, i) => {
          const num = calledCount - 1 - i;
          return `<span class="recent-chip"><strong>#${num}</strong>${escapeHtml(w)}</span>`;
        })
        .join('');
    }

    renderCallerHistory();
    renderMasterBoard();
  }

  function renderCallerHistory() {
    if (!state.game) return;
    const { calledWords } = state.game;
    const query = Engine.normalizeLoose(els.historySearchInput.value);

    if (!calledWords.length) {
      els.callerHistoryList.innerHTML = `<p class="muted-note">${escapeHtml(t('historyEmpty'))}</p>`;
      return;
    }

    const items = calledWords
      .map((word, idx) => ({ word, order: idx + 1, isLatest: idx === calledWords.length - 1 }))
      .reverse()
      .filter((item) => !query || Engine.normalizeLoose(item.word).includes(query));

    if (!items.length) {
      els.callerHistoryList.innerHTML = `<p class="muted-note">${escapeHtml(t('historyNoMatch', { query: els.historySearchInput.value }))}</p>`;
      return;
    }

    els.callerHistoryList.innerHTML = items
      .map(
        (item) => `
          <div class="history-item${item.isLatest ? ' latest' : ''}">
            <span class="history-order">#${item.order}</span>
            <span>${escapeHtml(item.word)}</span>
          </div>
        `
      )
      .join('');
  }

  function renderMasterBoard() {
    if (!state.game) return;
    const { wordPool, calledWords } = state.game;
    const calledMap = new Map();
    calledWords.forEach((w, idx) => {
      calledMap.set(Engine.normalizeWord(w), idx + 1);
    });

    const sorted = wordPool.slice().sort((a, b) => a.localeCompare(b, currentLang(), { sensitivity: 'base' }));
    const clickable = Boolean(state.caller.manualMode);

    els.callerMasterBoard.innerHTML = sorted
      .map((word) => {
        const order = calledMap.get(Engine.normalizeWord(word));
        const tag = clickable ? 'button' : 'span';
        const typeAttr = clickable ? ' type="button"' : '';
        return `
          <${tag}${typeAttr}
            class="board-word${order ? ' called' : ''}${clickable ? ' clickable' : ''}"
            data-board-word="${escapeHtml(word)}"
          >
            <span>${escapeHtml(word)}</span>
            ${order ? `<span class="board-word-num">#${order}</span>` : ''}
          </${tag}>
        `;
      })
      .join('');
  }

  // ==================== TAB 3: VALIDATOR ====================
  function renderPatternSelector() {
    if (!state.game) return;
    ensureCustomMaskMatchesGame();
    const n = state.game.gridSize;
    const currentId = Engine.WIN_PATTERNS[state.validation.patternId] ? state.validation.patternId : 'line';

    els.patternDescription.textContent = t(`pattern_${currentId}_desc`);
    els.patternPills.innerHTML = Object.values(Engine.WIN_PATTERNS)
      .map(
        (p) => `
          <button
            type="button"
            class="pattern-btn${p.id === currentId ? ' active' : ''}"
            data-pattern-id="${p.id}"
            aria-pressed="${p.id === currentId}"
          >
            ${escapeHtml(t(`pattern_${p.id}_name`))}
          </button>
        `
      )
      .join('');

    // Build mini-grid preview
    els.patternMiniGrid.style.gridTemplateColumns = `repeat(${n}, 22px)`;
    const activeSet = new Set();
    if (currentId === 'custom') {
      state.validation.customMask.forEach((on, idx) => {
        if (on) activeSet.add(idx);
      });
    } else if (currentId === 'line') {
      for (let i = 0; i < n; i += 1) activeSet.add(i * n + i);
    } else if (currentId === 'straight') {
      const midRow = Math.floor(n / 2);
      for (let c = 0; c < n; c += 1) activeSet.add(midRow * n + c);
    } else {
      const groups = Engine.getWinningGroups(n, currentId, state.validation.customMask);
      if (groups[0]) groups[0].indices.forEach((idx) => activeSet.add(idx));
    }

    const isCustom = currentId === 'custom';
    els.patternPreviewLabel.textContent = isCustom ? t('patternPreviewCustom') : t('patternPreviewExample');
    els.patternCustomHint.hidden = !isCustom;

    let cellsHtml = '';
    for (let i = 0; i < n * n; i += 1) {
      const isOn = activeSet.has(i);
      cellsHtml += `
        <button
          type="button"
          class="pattern-mini-cell${isOn ? ' on' : ''}${isCustom ? ' editable' : ''}"
          data-mask-index="${i}"
          ${isCustom ? '' : 'tabindex="-1"'}
          aria-label="${i + 1}"
        ></button>
      `;
    }
    els.patternMiniGrid.innerHTML = cellsHtml;
  }

  function switchValidationMode(mode) {
    state.validation.mode = mode;
    els.valModeButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.valMode === mode);
    });
    els.valModeById.hidden = mode !== 'by-id';
    els.valModeManual.hidden = mode !== 'manual';
    saveState();
  }

  function populateValidatorCardSelect() {
    if (!state.game) return;
    const options = state.game.cards
      .map(
        (card) =>
          `<option value="${escapeHtml(card.id)}"${card.id === state.validation.selectedCardId ? ' selected' : ''}>${escapeHtml(t('cardOptionLabel', { id: card.id, index: card.index }))}</option>`
      )
      .join('');
    els.validatorCardSelect.innerHTML = options;
    if (state.validation.selectedCardId) {
      els.validatorCardSelect.value = state.validation.selectedCardId;
    }
  }

  function renderCardValidationResult(queryOverride) {
    if (!state.game) return;
    const query = queryOverride !== undefined ? queryOverride : state.validation.selectedCardId;
    const trimmed = String(query || '').trim();

    if (!trimmed) {
      els.validatorResultArea.innerHTML = `<p class="muted-note">${t('validatorPrompt')}</p>`;
      return;
    }

    const card = Engine.findCardByQuery(state.game.cards, trimmed);
    if (!card) {
      els.validatorResultArea.innerHTML = `
        <div class="verdict-banner error">
          <div>
            <h4 class="verdict-title">${escapeHtml(t('verdictNotFoundTitle'))}</h4>
            <p class="verdict-subtitle">${escapeHtml(t('verdictNotFoundDesc', { query: trimmed }))}</p>
          </div>
        </div>
      `;
      return;
    }

    state.validation.selectedCardId = card.id;
    els.validatorCardSelect.value = card.id;

    const result = Engine.validateCard(
      card,
      state.game.calledWords,
      state.validation.patternId,
      state.validation.customMask
    );

    const lang = currentLang();
    let bannerHtml = '';
    if (result.invalidPattern) {
      bannerHtml = `
        <div class="verdict-banner error">
          <div>
            <h4 class="verdict-title">${escapeHtml(t('verdictEmptyPatternTitle'))}</h4>
            <p class="verdict-subtitle">${escapeHtml(t('verdictEmptyPatternDesc'))}</p>
          </div>
        </div>
      `;
    } else if (result.isBingo) {
      const groupTags = result.completedGroups
        .map((g) => `<span class="verdict-tag">✓ ${escapeHtml(I18n.translateGroup(lang, g))}</span>`)
        .join('');
      bannerHtml = `
        <div class="verdict-banner valid">
          <div>
            <h4 class="verdict-title">${escapeHtml(t('verdictValidTitle', { id: card.id }))}</h4>
            <p class="verdict-subtitle">${escapeHtml(t('verdictValidDesc', { matched: result.matchedCount, total: result.totalPlayableCells }))}</p>
            <div class="verdict-tags">${groupTags}</div>
          </div>
        </div>
      `;
    } else {
      const closest = result.closestGroups[0];
      const missingCount = result.missingForClosest;
      let detail = '';
      if (closest && missingCount != null) {
        const previewMissing = closest.missingWords.slice(0, 4).map((w) => escapeHtml(t('quotedWord', { word: w }))).join(', ');
        const extra =
          closest.missingWords.length > 4
            ? escapeHtml(t('verdictExtraMore', { n: closest.missingWords.length - 4 }))
            : '';
        const groupLabel = escapeHtml(I18n.translateGroup(lang, closest));
        detail =
          missingCount === 1
            ? t('verdictClosestOne', { group: groupLabel, words: previewMissing, extra })
            : t('verdictClosestMany', { group: groupLabel, count: missingCount, words: previewMissing, extra });
      }
      const hitsSuffix = escapeHtml(
        t('verdictHitsSuffix', { matched: result.matchedCount, total: result.totalPlayableCells })
      );
      bannerHtml = `
        <div class="verdict-banner invalid">
          <div>
            <h4 class="verdict-title">${escapeHtml(t('verdictInvalidTitle', { id: card.id }))}</h4>
            <p class="verdict-subtitle">${detail} ${hitsSuffix}</p>
          </div>
        </div>
      `;
    }

    els.validatorResultArea.innerHTML = `
      ${bannerHtml}
      <div class="validated-card-stage">
        ${buildBingoCardHtml(card, { validation: result })}
        <div class="legend-row">
          <span class="legend-item"><span class="legend-swatch win"></span> ${escapeHtml(t('legendWin'))}</span>
          <span class="legend-item"><span class="legend-swatch hit"></span> ${escapeHtml(t('legendHit'))}</span>
          <span class="legend-item"><span class="legend-swatch miss"></span> ${escapeHtml(t('legendMiss'))}</span>
        </div>
      </div>
    `;
  }

  function renderManualValidation() {
    if (!state.game) return;
    const raw = els.manualWordsInput.value;
    state.validation.manualInput = raw;
    saveState();

    if (!raw.trim()) {
      els.manualValidationResult.innerHTML = `<p class="muted-note">${escapeHtml(t('manualPrompt'))}</p>`;
      return;
    }

    const report = Engine.validateManualWords(raw, state.game.calledWords, state.game.wordPool);
    const bannerClass = report.allCalled ? 'valid' : 'invalid';
    const bannerTitle = report.allCalled
      ? t('manualAllCalled', { total: report.totalChecked })
      : t('manualMissingCalled', { called: report.calledCount, total: report.totalChecked });

    const rowsHtml = report.results
      .map((item) => {
        let label = '';
        if (item.status === 'called') {
          label = t('manualStatusCalled', { order: item.callOrder });
        } else if (item.status === 'not-called') {
          label = t('manualStatusNotCalled');
        } else {
          label = t('manualStatusUnknown');
        }
        const displayName =
          item.matchedWord && Engine.normalizeWord(item.matchedWord) !== Engine.normalizeWord(item.input)
            ? `${escapeHtml(item.input)} → ${escapeHtml(item.matchedWord)}`
            : escapeHtml(item.matchedWord || item.input);
        return `
          <div class="manual-word-row ${item.status}">
            <strong>${displayName}</strong>
            <span class="status-tag">${escapeHtml(label)}</span>
          </div>
        `;
      })
      .join('');

    els.manualValidationResult.innerHTML = `
      <div class="verdict-banner ${bannerClass}">
        <div>
          <h4 class="verdict-title">${escapeHtml(bannerTitle)}</h4>
          <p class="verdict-subtitle">${escapeHtml(t('manualSubtitle', { called: state.game.calledWords.length }))}</p>
        </div>
      </div>
      <div class="manual-word-list">${rowsHtml}</div>
    `;
  }

  function renderScanner() {
    if (!state.game) return;
    const revealed = Boolean(state.validation.scannerRevealed);
    els.toggleScannerReveal.checked = revealed;
    els.scannerLocked.hidden = revealed;
    els.scannerResults.hidden = !revealed;
    if (!revealed) return;

    const scan = Engine.scanAllCards(
      state.game.cards,
      state.game.calledWords,
      state.validation.patternId,
      state.validation.customMask
    );

    const winnersHtml = scan.winners.length
      ? scan.winners
          .map(
            (v) =>
              `<button type="button" class="scanner-chip winner" data-inspect-card="${escapeHtml(v.cardId)}">🎉 ${escapeHtml(v.cardId)}</button>`
          )
          .join('')
      : `<p class="muted-note">${escapeHtml(t('scannerNoWinners'))}</p>`;

    const almostHtml = scan.almostWinners.length
      ? scan.almostWinners
          .map(
            (v) =>
              `<button type="button" class="scanner-chip almost" data-inspect-card="${escapeHtml(v.cardId)}">${escapeHtml(v.cardId)}</button>`
          )
          .join('')
      : `<p class="muted-note">${escapeHtml(t('scannerNoAlmost'))}</p>`;

    const sortedAll = scan.all.slice().sort((a, b) => {
      if (a.isBingo !== b.isBingo) return a.isBingo ? -1 : 1;
      const ma = a.missingForClosest == null ? 999 : a.missingForClosest;
      const mb = b.missingForClosest == null ? 999 : b.missingForClosest;
      if (ma !== mb) return ma - mb;
      return a.cardIndex - b.cardIndex;
    });

    const listHtml = sortedAll
      .map((v) => {
        const rightText = v.isBingo
          ? t('scannerBingoTag')
          : v.missingForClosest == null
          ? '—'
          : v.missingForClosest === 1
          ? t('scannerMissingOne')
          : t('scannerMissingMany', { n: v.missingForClosest });
        return `
          <button type="button" class="scanner-row" data-inspect-card="${escapeHtml(v.cardId)}">
            <span><strong>${escapeHtml(v.cardId)}</strong> · ${escapeHtml(t('scannerHits', { matched: v.matchedCount, total: v.totalPlayableCells }))}</span>
            <span>${escapeHtml(rightText)}</span>
          </button>
        `;
      })
      .join('');

    els.scannerResults.innerHTML = `
      <div class="scanner-group">
        <h4>${escapeHtml(t('scannerWinners', { count: scan.winners.length }))}</h4>
        <div class="scanner-chips">${winnersHtml}</div>
      </div>
      <div class="scanner-group">
        <h4>${escapeHtml(t('scannerAlmost', { count: scan.almostWinners.length }))}</h4>
        <div class="scanner-chips">${almostHtml}</div>
      </div>
      <div class="scanner-group">
        <h4>${escapeHtml(t('scannerAll', { count: scan.all.length }))}</h4>
        <div class="scanner-list">${listHtml}</div>
      </div>
    `;
  }

  function renderValidator() {
    if (!state.game) {
      els.validatorEmptyState.hidden = false;
      els.validatorWorkspace.hidden = true;
      return;
    }

    els.validatorEmptyState.hidden = true;
    els.validatorWorkspace.hidden = false;

    renderPatternSelector();
    switchValidationMode(state.validation.mode || 'by-id');
    populateValidatorCardSelect();
    els.validatorIdInput.value = state.validation.selectedCardId || '';
    els.manualWordsInput.value = state.validation.manualInput || '';
    renderCardValidationResult();
    if (state.validation.manualInput) {
      renderManualValidation();
    }
    renderScanner();
  }

  // ==================== SESSION EXPORT / IMPORT ====================
  function exportSessionJson() {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      state
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const stamp = new Date().toISOString().slice(0, 10);
    a.download = `word-bingo-${stamp}.json`;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      a.remove();
      URL.revokeObjectURL(url);
    }, 1000);
    showToast(t('toastSessionSaved'), 'success');
  }

  function importSessionJson(file) {
    if (!file) return;
    if (file.size > MAX_SESSION_BYTES) {
      showToast(t('toastSessionLoadError'), 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const imported = parsed.state || parsed;
        if (!imported || typeof imported !== 'object' || !imported.config) {
          throw new Error('Invalid');
        }
        const nextState = sanitizeState(imported);
        stopAutoDraw();
        state = nextState;
        saveState(true);
        applyStaticTranslations();
        syncConfigInputsFromState();
        renderAll();
        switchTab(state.activeTab || 'cards');
        showToast(t('toastSessionLoaded'), 'success');
      } catch (_) {
        showToast(t('toastSessionLoadError'), 'error');
      }
    };
    reader.readAsText(file);
  }

  // ==================== RENDER ALL ====================
  function renderAll() {
    renderHeaderStatus();
    renderCardsStage();
    renderCaller(false);
    renderValidator();
  }

  // ==================== EVENT LISTENERS ====================
  function bindEvents() {
    // Tabs
    els.tabButtons.forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    els.btnGoCardsFromCaller.addEventListener('click', () => switchTab('cards'));
    els.btnGoCardsFromValidator.addEventListener('click', () => switchTab('cards'));

    // Language switcher
    els.langButtons.forEach((btn) => {
      btn.addEventListener('click', () => setLanguage(btn.dataset.lang));
    });

    // Session JSON
    els.btnExportSession.addEventListener('click', exportSessionJson);
    els.inputImportSession.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) importSessionJson(file);
      e.target.value = '';
    });

    // Presets & Words
    els.presetButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const presetKey = btn.dataset.preset;
        const preset = I18n.getPreset(currentLang(), presetKey, Engine.PRESETS);
        if (!preset) return;
        state.config.wordsRaw = preset.words.join('\n');
        state.config.title = preset.title;
        els.wordsInput.value = state.config.wordsRaw;
        els.cardTitleInput.value = state.config.title;

        const suggestedTheme = PRESET_THEME_MAP[presetKey];
        if (suggestedTheme) {
          state.config.theme = suggestedTheme;
          els.themeSwatches.forEach((b) => b.classList.toggle('active', b.dataset.theme === suggestedTheme));
          if (state.game) {
            state.game.theme = suggestedTheme;
            renderCardsStage();
          }
        }

        updateWordStats();
        saveState();
        showToast(t('toastPresetLoaded', { name: preset.name, count: preset.words.length }));
      });
    });

    els.btnClearWords.addEventListener('click', () => {
      state.config.wordsRaw = '';
      els.wordsInput.value = '';
      updateWordStats();
      saveState();
    });

    els.wordsInput.addEventListener('input', () => {
      state.config.wordsRaw = els.wordsInput.value;
      updateWordStats();
      saveState();
    });

    els.cardTitleInput.addEventListener('input', () => {
      state.config.title = els.cardTitleInput.value;
      if (state.game) {
        state.game.title = (state.config.title || 'BINGO').trim() || 'BINGO';
        renderCardsStage();
      }
      saveState();
    });

    els.gridSizeButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        state.config.gridSize = Number(btn.dataset.gridSize);
        els.gridSizeButtons.forEach((b) => b.classList.toggle('active', b === btn));
        updateConfigDependentControls();
        updateWordStats();
        saveState();
      });
    });

    els.cardCountInput.addEventListener('input', () => {
      const val = Math.max(1, Math.min(200, Number(els.cardCountInput.value) || 1));
      state.config.cardCount = val;
      updateWordStats();
      saveState();
    });

    els.idPrefixInput.addEventListener('input', () => {
      state.config.idPrefix = els.idPrefixInput.value.toUpperCase();
      saveState();
    });

    els.freeTextInput.addEventListener('input', () => {
      state.config.freeText = els.freeTextInput.value;
      saveState();
    });

    els.freeCenterCheckbox.addEventListener('change', () => {
      state.config.freeCenter = els.freeCenterCheckbox.checked;
      updateConfigDependentControls();
      updateWordStats();
      saveState();
    });

    els.bingoHeaderCheckbox.addEventListener('change', () => {
      state.config.showBingoLetters = els.bingoHeaderCheckbox.checked;
      if (state.game && state.game.gridSize === 5) {
        state.game.showBingoLetters = state.config.showBingoLetters;
        renderCardsStage();
      }
      saveState();
    });

    els.themeSwatches.forEach((btn) => {
      btn.addEventListener('click', () => {
        state.config.theme = resolveTheme(btn.dataset.theme);
        els.themeSwatches.forEach((b) => b.classList.toggle('active', b === btn));
        if (state.game) {
          state.game.theme = state.config.theme;
          renderCardsStage();
          if (state.activeTab === 'validator') renderCardValidationResult();
        }
        saveState();
      });
    });

    els.sheetDecorCheckbox.addEventListener('change', () => {
      state.config.sheetDecor = els.sheetDecorCheckbox.checked;
      saveState();
    });

    els.btnGenerateCards.addEventListener('click', handleGenerateCards);
    els.cardsFilterInput.addEventListener('input', renderCardsStage);

    els.printLayoutSelect.addEventListener('change', () => {
      state.config.printLayout = resolvePrintSpec(els.printLayoutSelect.value).key;
      updatePrintButtonLabel();
      saveState();
    });

    els.btnPrintAll.addEventListener('click', () => {
      if (!state.game) return;
      printCards(state.game.cards, state.config.printLayout);
    });

    // Individual Card Actions (Delegated)
    els.cardsGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-card-action]');
      if (!btn || !state.game) return;
      const card = Engine.findCardByQuery(state.game.cards, btn.dataset.cardId);
      if (!card) return;

      const action = btn.dataset.cardAction;
      if (action === 'png') {
        downloadCardAsPng(card);
      } else if (action === 'print') {
        printCards([card], 1);
      } else if (action === 'validate') {
        state.validation.selectedCardId = card.id;
        state.validation.mode = 'by-id';
        switchTab('validator');
        renderCardValidationResult(card.id);
      }
    });

    // Caller Events
    els.btnDrawNext.addEventListener('click', drawNextWord);
    els.btnSpeakCurrent.addEventListener('click', () => {
      if (!state.game || !state.game.calledWords.length) return;
      speakWord(state.game.calledWords[state.game.calledWords.length - 1]);
    });
    els.toggleAutoSpeak.addEventListener('change', () => {
      state.caller.autoSpeak = els.toggleAutoSpeak.checked;
      saveState();
    });
    els.btnToggleAutoDraw.addEventListener('click', toggleAutoDraw);
    els.autoDrawInterval.addEventListener('change', () => {
      state.caller.autoIntervalSec = Number(els.autoDrawInterval.value) || 7;
      saveState();
      if (autoDrawTimer) {
        stopAutoDraw();
        toggleAutoDraw();
      }
    });
    els.btnUndoCall.addEventListener('click', undoLastCall);
    els.btnResetDraw.addEventListener('click', resetDraw);
    els.historySearchInput.addEventListener('input', renderCallerHistory);

    els.toggleManualCall.addEventListener('change', () => {
      state.caller.manualMode = els.toggleManualCall.checked;
      saveState();
      renderCaller(false);
    });

    els.callerMasterBoard.addEventListener('click', (e) => {
      const target = e.target.closest('[data-board-word]');
      if (!target || !state.caller.manualMode) return;
      toggleManualWord(target.dataset.boardWord);
    });

    els.btnToggleProjector.addEventListener('click', () => {
      document.body.classList.toggle('projector-mode');
      updateProjectorButton();
    });

    // Validator Events
    els.patternPills.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pattern-id]');
      if (!btn) return;
      state.validation.patternId = btn.dataset.patternId;
      saveState();
      renderValidator();
    });

    els.patternMiniGrid.addEventListener('click', (e) => {
      const cellBtn = e.target.closest('[data-mask-index]');
      if (!cellBtn || state.validation.patternId !== 'custom') return;
      const idx = Number(cellBtn.dataset.maskIndex);
      ensureCustomMaskMatchesGame();
      state.validation.customMask[idx] = !state.validation.customMask[idx];
      saveState();
      renderValidator();
    });

    els.valModeButtons.forEach((btn) => {
      btn.addEventListener('click', () => switchValidationMode(btn.dataset.valMode));
    });

    els.btnRunValidate.addEventListener('click', () => {
      renderCardValidationResult(els.validatorIdInput.value);
      saveState();
    });

    els.validatorIdInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        renderCardValidationResult(els.validatorIdInput.value);
        saveState();
      }
    });

    els.validatorCardSelect.addEventListener('change', () => {
      const id = els.validatorCardSelect.value;
      els.validatorIdInput.value = id;
      renderCardValidationResult(id);
      saveState();
    });

    els.btnValidateManual.addEventListener('click', renderManualValidation);
    els.btnClearManual.addEventListener('click', () => {
      els.manualWordsInput.value = '';
      state.validation.manualInput = '';
      els.manualValidationResult.innerHTML = '';
      saveState();
    });

    els.toggleScannerReveal.addEventListener('change', () => {
      state.validation.scannerRevealed = els.toggleScannerReveal.checked;
      saveState();
      renderScanner();
    });

    els.btnRevealScanner.addEventListener('click', () => {
      state.validation.scannerRevealed = true;
      saveState();
      renderScanner();
    });

    els.scannerResults.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-inspect-card]');
      if (!btn) return;
      const cardId = btn.dataset.inspectCard;
      state.validation.mode = 'by-id';
      switchValidationMode('by-id');
      els.validatorIdInput.value = cardId;
      renderCardValidationResult(cardId);
      saveState();
    });

    // Global Keyboard Shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && document.body.classList.contains('projector-mode')) {
        document.body.classList.remove('projector-mode');
        updateProjectorButton();
        return;
      }

      if (e.code === 'Space' && state.activeTab === 'caller' && state.game) {
        const tag = (document.activeElement && document.activeElement.tagName) || '';
        if (['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(tag)) return;
        e.preventDefault();
        drawNextWord();
      }
    });
  }

  // ==================== INIT ====================
  applyStaticTranslations();
  syncConfigInputsFromState();
  bindEvents();
  updateAutoDrawButton();
  updateProjectorButton();
  renderAll();
  switchTab(state.activeTab || 'cards');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
