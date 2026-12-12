/* Страница теста: режимы, вопросы, разбор ошибок и статистика. */

(function () {
  "use strict";

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  const QUESTIONS = window.QUESTIONS || [];
  const THEORY = window.THEORY || [];
  const GROUPS = window.GROUPS || [];
  const ALGORITHMS = window.ALGORITHMS || [];

  const topicById = new Map(THEORY.map((topic) => [topic.id, topic]));
  const groupById = new Map(GROUPS.map((group) => [group.id, group]));

  const algorithmsByTopic = new Map();
  ALGORITHMS.forEach((algorithm) => {
    (algorithm.topics || []).forEach((topicId) => {
      if (!algorithmsByTopic.has(topicId)) algorithmsByTopic.set(topicId, []);
      algorithmsByTopic.get(topicId).push(algorithm);
    });
  });

  const KEY_LAST = "ads.lastResult";
  const KEY_SETTINGS = "ads.testSettings";
  const KEY_STUDIED = "ads.studied";
  const LETTERS = ["A", "B", "C", "D", "E", "F"];

  const params = new URLSearchParams(location.search);
  const topicParam = Number(params.get("topic")) || null;
  const baseBank = topicParam
    ? QUESTIONS.filter((q) => q.topic === topicParam)
    : QUESTIONS.slice();

  const MODES = {
    quick: { name: "Быстрый", limit: 10, desc: "10 случайных вопросов", examOnly: false },
    standard: { name: "Стандарт", limit: 20, desc: "20 случайных вопросов", examOnly: false },
    full: { name: "Полный", limit: 30, desc: "30 случайных вопросов", examOnly: false },
    all: { name: "Все", limit: Infinity, desc: "весь банк без повторов", examOnly: false },
    exam: { name: "Шпаргалка", limit: Infinity, desc: "только из формы теста", examOnly: true },
  };
  const MODE_ORDER = ["quick", "standard", "full", "all", "exam"];

  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {}
  }

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function shuffle(array) {
    for (let i = array.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = array[i];
      array[i] = array[j];
      array[j] = tmp;
    }
    return array;
  }

  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
    const whole = Math.floor(seconds);
    const m = Math.floor(whole / 60);
    const s = whole % 60;
    return m + ":" + String(s).padStart(2, "0");
  }

  function plural(n, one, few, many) {
    const n10 = n % 10;
    const n100 = n % 100;
    if (n10 === 1 && n100 !== 11) return one;
    if (n10 >= 2 && n10 <= 4 && (n100 < 10 || n100 >= 20)) return few;
    return many;
  }

  function algorithmLink(topicId, mode) {
    const list = algorithmsByTopic.get(topicId) || [];
    if (!list.length) return "";
    const single = list.length === 1;
    const href = single
      ? "algo.html?id=" + encodeURIComponent(list[0].id)
      : "algorithms.html?topic=" + topicId;
    const label = single
      ? (mode === "review" ? "Подробнее: " : "Алгоритм: ") + list[0].title
      : (mode === "review" ? "Алгоритмы по теме: " : "Алгоритмы: ") + list.length;
    const cls = mode === "review" ? "review-algo" : "chip chip-link";
    return (
      '<a class="' + cls + '" href="' + href + '">' + esc(label) + (mode === "review" ? " →" : "") + "</a>"
    );
  }

  function poolFor(mode) {
    let list = baseBank;
    if (MODES[mode] && MODES[mode].examOnly) {
      list = list.filter((q) => q.exam);
    }
    return list;
  }

  function countFor(mode) {
    return Math.min(MODES[mode].limit, poolFor(mode).length);
  }

  const settings = Object.assign(
    {
      shuffleQuestions: true,
      shuffleAnswers: true,
      instant: true,
      timer: true,
    },
    readJSON(KEY_SETTINGS, {})
  );

  const requestedMode = params.get("mode");
  let selectedMode =
    MODES[requestedMode] && countFor(requestedMode) > 0 ? requestedMode : "quick";
  if (countFor(selectedMode) === 0) {
    selectedMode = MODE_ORDER.find((mode) => countFor(mode) > 0) || "quick";
  }

  const state = {
    list: [],
    index: 0,
    answers: [],
    mode: "quick",
    selected: null,
    answered: false,
    running: false,
    startedAt: 0,
    endedAt: 0,
    timerId: null,
  };

  /* ------------------------------------------------------------------ */
  /* Настройка                                                          */
  /* ------------------------------------------------------------------ */

  function renderTopicFilter() {
    const box = $("#topicFilter");
    if (!box) return;
    if (!topicParam) {
      box.innerHTML = "";
      return;
    }
    const topic = topicById.get(topicParam);
    const title = topic ? topic.title : "Тема " + topicParam;
    box.innerHTML =
      '<div class="topic-filter">' +
      '<span class="chip chip-accent">Только тема ' +
      topicParam +
      ": " +
      esc(title) +
      "</span>" +
      '<a href="test.html">сбросить</a>' +
      "</div>";
  }

  function renderModes() {
    const grid = $("#modeGrid");
    if (!grid) return;
    grid.innerHTML = MODE_ORDER.map((mode) => {
      const def = MODES[mode];
      const count = countFor(mode);
      return (
        '<button class="mode-card' +
        (selectedMode === mode ? " active" : "") +
        '" type="button" data-mode="' +
        mode +
        '"' +
        (count === 0 ? " disabled" : "") +
        ">" +
        "<b>" +
        def.name +
        "</b>" +
        '<span class="mode-count">' +
        count +
        "</span>" +
        "<small>" +
        def.desc +
        "</small>" +
        (def.examOnly ? '<span class="mode-badge">exam</span>' : "") +
        "</button>"
      );
    }).join("");
  }

  function updateSetupNote() {
    const note = $("#setupNote");
    const start = $("#startTest");
    const count = countFor(selectedMode);

    if (start) start.disabled = count === 0;

    if (!note) return;

    if (!baseBank.length) {
      note.innerHTML =
        'По этой теме пока нет вопросов. <a href="index.html">Вернуться к теории</a>.';
      return;
    }

    let text =
      "<b>" +
      MODES[selectedMode].name +
      "</b> · " +
      count +
      " " +
      plural(count, "вопрос", "вопроса", "вопросов") +
      " · " +
      (settings.instant ? "ответ проверяется сразу" : "ответы проверяются в конце");

    const last = readJSON(KEY_LAST, null);
    if (last && typeof last.pct === "number") {
      text +=
        "<br>Прошлый результат: <b>" +
        last.pct +
        "%</b> · " +
        last.correct +
        " из " +
        last.total;
    }

    note.innerHTML = text;
  }

  function bindSetting(inputId, key) {
    const input = document.getElementById(inputId);
    if (!input) return;
    input.checked = Boolean(settings[key]);
    input.addEventListener("change", () => {
      settings[key] = input.checked;
      writeJSON(KEY_SETTINGS, settings);
      updateSetupNote();
    });
  }

  function setupOptions() {
    bindSetting("optShuffleQuestions", "shuffleQuestions");
    bindSetting("optShuffleAnswers", "shuffleAnswers");
    bindSetting("optInstant", "instant");
    bindSetting("optTimer", "timer");

    const grid = $("#modeGrid");
    if (grid) {
      grid.addEventListener("click", (event) => {
        const card = event.target.closest(".mode-card");
        if (!card || card.disabled) return;
        selectedMode = card.dataset.mode;
        $$(".mode-card").forEach((item) => {
          item.classList.toggle("active", item === card);
        });
        updateSetupNote();
      });
    }

    const start = $("#startTest");
    if (start) start.addEventListener("click", () => startTest(selectedMode));

    const next = $("#nextBtn");
    if (next) next.addEventListener("click", () => goNext(false));

    const skip = $("#skipBtn");
    if (skip) skip.addEventListener("click", () => goNext(true));

    const retry = $("#retryBtn");
    if (retry) {
      retry.addEventListener("click", () => startTest(state.mode));
    }

    const setupBtn = $("#setupBtn");
    if (setupBtn) {
      setupBtn.addEventListener("click", () => {
        $("#resultShell").classList.remove("show");
        $("#quizShell").classList.remove("show");
        $("#setupCard").style.display = "";
        updateSetupNote();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }

    const options = $("#options");
    if (options) {
      options.addEventListener("click", (event) => {
        const button = event.target.closest(".option");
        if (!button) return;
        choose(Number(button.dataset.index));
      });
    }

    document.addEventListener("keydown", (event) => {
      if (!state.running) return;
      const tag = (document.activeElement && document.activeElement.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (event.key === "Enter") {
        if (tag === "BUTTON") return;
        if (!$("#nextBtn").disabled) {
          event.preventDefault();
          goNext(false);
        }
        return;
      }
      if (tag === "BUTTON") return;
      let index = -1;
      if (/^[1-6]$/.test(event.key)) index = Number(event.key) - 1;
      else if (/^[a-fA-F]$/.test(event.key)) {
        index = event.key.toLowerCase().charCodeAt(0) - 97;
      }
      if (index >= 0 && index < state.list[state.index].options.length) {
        event.preventDefault();
        choose(index);
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* Тест                                                               */
  /* ------------------------------------------------------------------ */

  function startTest(mode) {
    const pool = poolFor(mode || selectedMode);
    const limit = MODES[mode || selectedMode].limit;
    let picked;

    if (settings.shuffleQuestions) {
      picked = shuffle(pool.slice()).slice(0, limit);
    } else {
      picked = pool.slice(0, limit);
    }

    if (!picked.length) return;

    state.list = picked.map((question) => {
      const options = question.options.map((text, index) => ({
        text,
        correct: index === question.a,
      }));
      if (settings.shuffleAnswers) shuffle(options);
      return {
        topic: question.topic,
        exam: Boolean(question.exam),
        q: question.q,
        options: options.map((option) => option.text),
        a: options.findIndex((option) => option.correct),
        why: question.why || "",
      };
    });
    state.mode = mode || selectedMode;
    state.index = 0;
    state.answers = new Array(state.list.length).fill(null);
    state.selected = null;
    state.answered = false;
    state.running = true;
    state.startedAt = Date.now();
    state.endedAt = 0;

    $("#setupCard").style.display = "none";
    $("#resultShell").classList.remove("show");
    $("#quizShell").classList.add("show");
    $("#quizTimer").style.display = settings.timer ? "" : "none";

    startTimer();
    renderQuestion();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function startTimer() {
    stopTimer();
    updateTimer();
    state.timerId = setInterval(updateTimer, 1000);
  }

  function updateTimer() {
    if (!state.running) return;
    const seconds = (Date.now() - state.startedAt) / 1000;
    const text = $("#timerText");
    if (text) text.textContent = formatTime(seconds);
  }

  function stopTimer() {
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  function renderQuestion() {
    const question = state.list[state.index];
    const topic = topicById.get(question.topic);

    state.selected = null;
    state.answered = false;

    const meta = $("#questionMeta");
    if (meta) {
      meta.innerHTML =
        '<span class="chip chip-accent">' +
        esc(topic ? topic.title : "Тема " + question.topic) +
        "</span>" +
        (question.exam ? '<span class="chip chip-warn">форма теста</span>' : "") +
        '<span class="chip">Вопрос ' +
        (state.index + 1) +
        " из " +
        state.list.length +
        "</span>" +
        algorithmLink(question.topic, "meta");
    }

    const title = $("#questionText");
    if (title) title.textContent = question.q;

    const options = $("#options");
    if (options) {
      options.innerHTML = question.options
        .map(
          (option, index) =>
            '<button class="option" type="button" role="radio" aria-checked="false" data-index="' +
            index +
            '">' +
            '<span class="option-letter">' +
            (LETTERS[index] || String(index + 1)) +
            "</span>" +
            '<span class="option-text">' +
            esc(option) +
            "</span>" +
            "</button>"
        )
        .join("");
    }

    const explanation = $("#explanation");
    if (explanation) {
      explanation.classList.remove("show");
      explanation.innerHTML = "";
    }

    const next = $("#nextBtn");
    if (next) {
      next.disabled = true;
      next.textContent =
        state.index === state.list.length - 1 ? "Показать результат" : "Далее";
    }

    const counter = $("#quizCounter");
    if (counter) counter.textContent = state.index + 1 + " / " + state.list.length;

    const progress = $("#quizProgress");
    if (progress) {
      progress.style.width =
        ((state.index + 1) / state.list.length) * 100 + "%";
    }
  }

  function choose(index) {
    if (!state.running || state.answered) return;
    const question = state.list[state.index];
    const buttons = $$("#options .option");
    if (!buttons[index]) return;

    state.selected = index;

    if (!settings.instant) {
      buttons.forEach((button, i) => {
        button.classList.toggle("selected", i === index);
        button.setAttribute("aria-checked", i === index ? "true" : "false");
      });
      const next = $("#nextBtn");
      if (next) next.disabled = false;
      return;
    }

    state.answered = true;
    state.answers[state.index] = {
      picked: index,
      correct: index === question.a,
    };

    buttons.forEach((button, i) => {
      button.disabled = true;
      button.setAttribute("aria-checked", i === index ? "true" : "false");
      if (i === question.a) button.classList.add("correct");
      else if (i === index) button.classList.add("wrong");
      else button.classList.add("dim");
    });

    const explanation = $("#explanation");
    if (explanation) {
      explanation.innerHTML =
        "<b>" +
        (index === question.a ? "Верно." : "Неверно.") +
        "</b> Правильный ответ: <b>" +
        esc(question.options[question.a]) +
        "</b>.<br>" +
        esc(question.why);
      explanation.classList.add("show");
    }

    const next = $("#nextBtn");
    if (next) next.disabled = false;
  }

  function goNext(skipped) {
    if (!state.running) return;
    const index = state.index;

    if (!state.answered) {
      if (skipped) {
        state.answers[index] = { picked: null, correct: false };
      } else {
        if (state.selected == null) return;
        state.answers[index] = {
          picked: state.selected,
          correct: state.selected === state.list[index].a,
        };
      }
    }

    if (index >= state.list.length - 1) {
      finish();
      return;
    }

    state.index += 1;
    renderQuestion();
  }

  function finish() {
    state.running = false;
    state.endedAt = Date.now();
    stopTimer();

    const total = state.list.length;
    let correct = 0;
    let wrong = 0;
    let skipped = 0;

    state.answers.forEach((answer) => {
      if (!answer || answer.picked == null) skipped += 1;
      else if (answer.correct) correct += 1;
      else wrong += 1;
    });

    const pct = total ? Math.round((correct / total) * 100) : 0;
    const seconds = Math.max(0, (state.endedAt - state.startedAt) / 1000);

    renderResult({ correct, wrong, skipped, pct, seconds, total });

    $("#quizShell").classList.remove("show");
    $("#resultShell").classList.add("show");
    writeJSON(KEY_LAST, {
      pct,
      correct,
      wrong,
      skipped,
      total,
      seconds,
      mode: state.mode,
      date: Date.now(),
    });
    updateSetupNote();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ------------------------------------------------------------------ */
  /* Результат                                                          */
  /* ------------------------------------------------------------------ */

  function resultTitle(pct) {
    if (pct >= 90) return "Отлично! Можно идти на экзамен.";
    if (pct >= 75) return "Хороший результат.";
    if (pct >= 60) return "База есть, но нужны пробелы закрыть.";
    return "Стоит повторить конспект.";
  }

  function renderResult(data) {
    const percent = $("#resultPercent");
    if (percent) percent.textContent = data.pct + "%";

    const fraction = $("#resultFraction");
    if (fraction) fraction.textContent = data.correct + " из " + data.total;

    const ring = $("#resultRing");
    if (ring) ring.style.setProperty("--p", data.pct);

    const title = $("#resultTitle");
    if (title) title.textContent = resultTitle(data.pct);

    const sub = $("#resultSub");
    if (sub) {
      const topic = topicParam ? topicById.get(topicParam) : null;
      sub.textContent =
        "Режим «" +
        MODES[state.mode].name +
        "» · " +
        (topic ? "тема " + topicParam + ": " + topic.title : "все блоки") +
        " · " +
        data.wrong +
        " " +
        plural(data.wrong, "ошибка", "ошибки", "ошибок") +
        " · " +
        data.skipped +
        " " +
        plural(data.skipped, "пропуск", "пропуска", "пропусков");
    }

    const statCorrect = $("#statCorrect");
    const statWrong = $("#statWrong");
    const statSkipped = $("#statSkipped");
    const statTime = $("#statTime");
    if (statCorrect) statCorrect.textContent = data.correct;
    if (statWrong) statWrong.textContent = data.wrong;
    if (statSkipped) statSkipped.textContent = data.skipped;
    if (statTime) statTime.textContent = formatTime(data.seconds);

    renderBreakdown();
    renderReview();
  }

  function renderBreakdown() {
    const box = $("#breakdown");
    if (!box) return;

    const order = GROUPS.map((group) => group.name);
    const rows = new Map();

    state.list.forEach((question, index) => {
      const topic = topicById.get(question.topic);
      const group = topic ? groupById.get(topic.group) : null;
      const name = group ? group.name : "Другое";
      if (!rows.has(name)) rows.set(name, { total: 0, correct: 0 });
      const row = rows.get(name);
      row.total += 1;
      if (state.answers[index] && state.answers[index].correct) row.correct += 1;
    });

    const sorted = Array.from(rows.entries()).sort((a, b) => {
      const ai = order.indexOf(a[0]);
      const bi = order.indexOf(b[0]);
      return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
    });

    box.innerHTML = sorted
      .map(([name, row]) => {
        const pct = Math.round((row.correct / row.total) * 100);
        return (
          '<div class="breakdown-row">' +
          '<div class="breakdown-top"><span>' +
          esc(name) +
          "</span><b>" +
          row.correct +
          " / " +
          row.total +
          "</b></div>" +
          '<div class="breakdown-bar"><i class="' +
          (pct < 60 ? "low" : "") +
          '" style="width:' +
          pct +
          '%"></i></div>' +
          "</div>"
        );
      })
      .join("");
  }

  function renderReview() {
    const box = $("#reviewList");
    if (!box) return;

    const items = [];
    state.list.forEach((question, index) => {
      const answer = state.answers[index];
      if (answer && answer.correct) return;
      items.push({ question, answer, index });
    });

    if (!items.length) {
      box.innerHTML =
        '<div class="review-empty">Ошибок нет — все вопросы отвечены верно. Отличная работа.</div>';
      return;
    }

    box.innerHTML = items
      .map(({ question, answer, index }) => {
        const picked =
          answer && answer.picked != null ? question.options[answer.picked] : null;
        return (
          '<div class="review-item">' +
          '<p class="review-q">' +
          (index + 1) +
          ". " +
          esc(question.q) +
          "</p>" +
          '<div class="review-a">✓ ' +
          esc(question.options[question.a]) +
          "</div>" +
          (picked
            ? '<div class="review-wrong">✗ ' + esc(picked) + "</div>"
            : '<div class="review-wrong">— пропущено</div>') +
          '<p class="review-why">' +
          esc(question.why) +
          "</p>" +
          algorithmLink(question.topic, "review") +
          "</div>"
        );
      })
      .join("");
  }

  /* ------------------------------------------------------------------ */
  /* Тема                                                               */
  /* ------------------------------------------------------------------ */

  function setupTheme() {
    const toggle = $("#themeToggle");
    if (!toggle) return;
    const sun =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
    const moon =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';

    function paint() {
      const light = document.documentElement.dataset.theme === "light";
      toggle.innerHTML = light ? moon : sun;
      toggle.setAttribute(
        "aria-label",
        light ? "Включить тёмную тему" : "Включить светлую тему"
      );
    }

    toggle.addEventListener("click", () => {
      const next =
        document.documentElement.dataset.theme === "light" ? "dark" : "light";
      document.documentElement.dataset.theme = next;
      try {
        localStorage.setItem("ads.theme", next);
      } catch (e) {}
      paint();
    });

    paint();
  }

  /* ------------------------------------------------------------------ */
  /* Старт                                                              */
  /* ------------------------------------------------------------------ */

  function init() {
    const bank = $("#heroBank");
    if (bank) bank.textContent = QUESTIONS.length || "—";

    setupTheme();
    renderTopicFilter();
    renderModes();
    setupOptions();
    updateSetupNote();

    if (!QUESTIONS.length) {
      const grid = $("#modeGrid");
      if (grid) {
        grid.innerHTML =
          '<div class="review-empty">Банк вопросов пуст. Проверьте assets/data-questions.js.</div>';
      }
      const start = $("#startTest");
      if (start) start.disabled = true;
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
