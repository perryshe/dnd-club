/* Главная страница: конспект, поиск, прогресс, аудиоплеер. */

(function () {
  "use strict";

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  const GROUPS = window.GROUPS || [];
  const THEORY = window.THEORY || [];
  const LECTURES = window.LECTURES || [];
  const CHEATSHEET = window.CHEATSHEET || [];
  const QUESTIONS = window.QUESTIONS || [];
  const ALGORITHMS = window.ALGORITHMS || [];

  const KEY_STUDIED = "ads.studied";
  const KEY_THEME = "ads.theme";
  const TOTAL = THEORY.length;

  const groupById = new Map(GROUPS.map((g) => [g.id, g]));
  const lectureByGroup = new Map();
  LECTURES.forEach((lecture, index) => {
    if (!lectureByGroup.has(lecture.id)) lectureByGroup.set(lecture.id, index);
  });

  const questionCountByTopic = new Map();
  const examTopics = new Set();
  QUESTIONS.forEach((q) => {
    questionCountByTopic.set(q.topic, (questionCountByTopic.get(q.topic) || 0) + 1);
    if (q.exam) examTopics.add(q.topic);
  });

  const algorithmsByTopic = new Map();
  ALGORITHMS.forEach((algorithm) => {
    (algorithm.topics || []).forEach((topicId) => {
      if (!algorithmsByTopic.has(topicId)) algorithmsByTopic.set(topicId, []);
      algorithmsByTopic.get(topicId).push(algorithm);
    });
  });

  const ICON_CHECK =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>';
  const ICON_CHEVRON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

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

  function stripHTML(value) {
    const box = document.createElement("div");
    box.innerHTML = String(value == null ? "" : value);
    return box.textContent || "";
  }

  /* ------------------------------------------------------------------ */
  /* Прогресс                                                            */
  /* ------------------------------------------------------------------ */

  const studied = new Set(
    readJSON(KEY_STUDIED, []).filter((id) => THEORY.some((t) => t.id === id))
  );

  function saveStudied() {
    writeJSON(KEY_STUDIED, Array.from(studied));
  }

  function studiedCount() {
    return THEORY.reduce((acc, t) => acc + (studied.has(t.id) ? 1 : 0), 0);
  }

  function updateProgress() {
    const done = studiedCount();
    const pct = TOTAL ? Math.round((done / TOTAL) * 100) : 0;
    const text = $("#progressText");
    if (text) text.textContent = done + " / " + TOTAL;
    const sub = $("#progressSub");
    if (sub) sub.textContent = done + " из " + TOTAL + " тем изучено";
    const percent = $("#progressPercent");
    if (percent) percent.textContent = pct + "%";
    const ring = $("#progressRing");
    if (ring) ring.style.setProperty("--p", pct);
    const mini = $("#miniRing");
    if (mini) mini.style.setProperty("--p", pct);
  }

  function syncTopicClasses(id) {
    const details = document.getElementById("topic-" + id);
    if (details) details.classList.toggle("done", studied.has(id));

    $$('[data-studied="' + id + '"]').forEach((el) => {
      if (el.classList.contains("studied")) {
        el.classList.toggle("on", studied.has(id));
        el.setAttribute("aria-checked", studied.has(id) ? "true" : "false");
      }
      if (el.classList.contains("js-studied")) {
        el.textContent = studied.has(id) ? "Изучено ✓" : "Отметить изученным";
      }
    });

    $$('.side-link[data-topic="' + id + '"]').forEach((link) => {
      link.classList.toggle("done", studied.has(id));
    });
  }

  function toggleStudied(id, force) {
    const next = typeof force === "boolean" ? force : !studied.has(id);
    if (next) studied.add(id);
    else studied.delete(id);
    saveStudied();
    syncTopicClasses(id);
    updateProgress();
  }

  /* ------------------------------------------------------------------ */
  /* Содержание и карточки тем                                           */
  /* ------------------------------------------------------------------ */

  function buildSearchText(topic) {
    const parts = [topic.title, topic.short, (topic.tags || []).join(" "), topic.lead, topic.exam];
    (topic.sections || []).forEach((section) => {
      if (section.h) parts.push(section.h);
      if (section.p) parts.push(stripHTML(section.p));
      if (section.list) parts.push(section.list.map(stripHTML).join(" "));
      if (section.formula) parts.push(stripHTML(section.formula));
      if (section.trace) parts.push(section.trace);
      if (section.table) {
        parts.push((section.table.head || []).join(" "));
        (section.table.rows || []).forEach((row) => parts.push(row.join(" ")));
      }
    });
    return parts.join(" ").toLowerCase().replace(/\s+/g, " ");
  }

  THEORY.forEach((topic) => {
    topic.__search = buildSearchText(topic);
  });

  function renderSidebar() {
    const nav = $("#sideNav");
    if (!nav) return;
    const html = GROUPS.map((group) => {
      const topics = THEORY.filter((t) => t.group === group.id);
      if (!topics.length) return "";
      return (
        '<div class="side-group">' +
        '<div class="side-group-title"><i>' +
        esc(group.icon) +
        "</i>" +
        esc(group.name) +
        "</div>" +
        topics
          .map(
            (topic) =>
              '<a class="side-link' +
              (studied.has(topic.id) ? " done" : "") +
              '" href="#topic-' +
              topic.id +
              '" data-topic="' +
              topic.id +
              '">' +
              '<span class="num">' +
              String(topic.id).padStart(2, "0") +
              "</span>" +
              "<span>" +
              esc(topic.title) +
              "</span>" +
              '<span class="dot"></span>' +
              "</a>"
          )
          .join("") +
        "</div>"
      );
    }).join("");
    nav.innerHTML = html;
  }

  function renderSection(section) {
    let out = '<div class="topic-section">';
    if (section.h) out += "<h3>" + section.h + "</h3>";
    if (section.p) out += "<p>" + section.p + "</p>";
    if (section.list) {
      out +=
        "<ul>" +
        section.list.map((item) => "<li>" + item + "</li>").join("") +
        "</ul>";
    }
    if (section.table) {
      const head = section.table.head || [];
      const rows = section.table.rows || [];
      out += '<div class="table-wrap"><table><thead><tr>';
      head.forEach((cell) => {
        out += "<th>" + cell + "</th>";
      });
      out += "</tr></thead><tbody>";
      rows.forEach((row) => {
        out += "<tr>";
        row.forEach((cell) => {
          out += "<td>" + cell + "</td>";
        });
        out += "</tr>";
      });
      out += "</tbody></table></div>";
    }
    if (section.formula) out += '<div class="formula">' + section.formula + "</div>";
    if (section.trace) out += '<div class="trace">' + esc(section.trace) + "</div>";
    out += "</div>";
    return out;
  }

  function renderTopics() {
    const list = $("#topicList");
    if (!list) return;

    list.innerHTML = THEORY.map((topic) => {
      const group = groupById.get(topic.group);
      const count = questionCountByTopic.get(topic.id) || 0;
      const lectureIndex = lectureByGroup.get(topic.group);
      const chips =
        (examTopics.has(topic.id)
          ? '<span class="chip chip-warn">в форме теста</span>'
          : "") +
        (count ? '<span class="chip">' + count + " вопр.</span>" : "");

      const algorithms = algorithmsByTopic.get(topic.id) || [];
      const algorithmBlock = algorithms.length
        ? '<div class="topic-algos">' +
          '<span class="topic-algos-label">Алгоритмы по теме</span>' +
          '<div class="topic-algo-links">' +
          algorithms
            .map(
              (algorithm) =>
                '<a class="topic-algo-link" href="algo.html?id=' +
                encodeURIComponent(algorithm.id) +
                '"><b>' +
                esc(algorithm.title) +
                "</b><span>" +
                esc(algorithm.complexity || "") +
                "</span></a>"
            )
            .join("") +
          "</div>" +
          '<a class="topic-algo-all" href="algorithms.html?topic=' +
          topic.id +
          '">Все алгоритмы темы →</a>' +
          "</div>"
        : "";

      const body =
        (topic.lead ? '<p class="topic-lead">' + topic.lead + "</p>" : "") +
        (topic.sections || []).map(renderSection).join("") +
        (topic.exam
          ? '<div class="exam"><b>На экзамене:</b> ' + topic.exam + "</div>"
          : "") +
        algorithmBlock +
        '<div class="topic-actions">' +
        (lectureIndex != null
          ? '<button class="btn btn-ghost btn-sm js-lecture" type="button" data-lecture="' +
            lectureIndex +
            '">▶ Слушать лекцию</button>'
          : "") +
        (count
          ? '<a class="btn btn-soft btn-sm" href="test.html?topic=' +
            topic.id +
            '">Вопросы по теме</a>'
          : "") +
        '<button class="btn btn-ghost btn-sm js-studied" type="button" data-studied="' +
        topic.id +
        '">' +
        (studied.has(topic.id) ? "Изучено ✓" : "Отметить изученным") +
        "</button>" +
        '<a class="btn btn-ghost btn-sm" href="#cheatsheet">Шпаргалка</a>' +
        "</div>";

      return (
        '<details class="topic' +
        (studied.has(topic.id) ? " done" : "") +
        '" id="topic-' +
        topic.id +
        '" data-id="' +
        topic.id +
        '">' +
        "<summary>" +
        '<span class="topic-num">' +
        String(topic.id).padStart(2, "0") +
        "</span>" +
        '<div class="topic-headline">' +
        '<h2 class="topic-title">' +
        esc(topic.title) +
        chips +
        "</h2>" +
        '<p class="topic-short">' +
        esc(topic.short || (group ? group.desc : "")) +
        "</p>" +
        "</div>" +
        '<span class="studied' +
        (studied.has(topic.id) ? " on" : "") +
        '" role="checkbox" aria-checked="' +
        (studied.has(topic.id) ? "true" : "false") +
        '" tabindex="0" data-studied="' +
        topic.id +
        '" title="Отметить тему изученной" aria-label="Отметить тему изученной">' +
        ICON_CHECK +
        "</span>" +
        '<span class="topic-chevron">' +
        ICON_CHEVRON +
        "</span>" +
        "</summary>" +
        '<div class="topic-body">' +
        body +
        "</div>" +
        "</details>"
      );
    }).join("");
  }

  function setActiveSide(id) {
    $$(".side-link").forEach((link) => {
      link.classList.toggle("active", link.dataset.topic === String(id));
    });
  }

  function openTopic(id, shouldScroll) {
    const target = document.getElementById("topic-" + id);
    if (!target) return;
    $$(".topic").forEach((details) => {
      if (details !== target) details.open = false;
    });
    target.open = true;
    setActiveSide(id);
    if (shouldScroll) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function setupTopicEvents() {
    const list = $("#topicList");
    if (!list) return;

    list.addEventListener("click", (event) => {
      const studiedBtn = event.target.closest("[data-studied]");
      if (studiedBtn && list.contains(studiedBtn)) {
        event.preventDefault();
        event.stopPropagation();
        toggleStudied(Number(studiedBtn.dataset.studied));
        return;
      }

      const lectureBtn = event.target.closest(".js-lecture");
      if (lectureBtn) {
        playLecture(Number(lectureBtn.dataset.lecture));
      }
    });

    list.addEventListener("keydown", (event) => {
      const studiedBtn = event.target.closest(".studied");
      if (!studiedBtn) return;
      if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        event.stopPropagation();
        toggleStudied(Number(studiedBtn.dataset.studied));
      }
    });

    list.addEventListener(
      "toggle",
      (event) => {
        const details = event.target;
        if (!details.classList || !details.classList.contains("topic")) return;
        if (details.open) {
          $$(".topic").forEach((other) => {
            if (other !== details) other.open = false;
          });
          setActiveSide(details.dataset.id);
        }
      },
      true
    );

    const side = $("#sideNav");
    if (side) {
      side.addEventListener("click", (event) => {
        const link = event.target.closest(".side-link");
        if (!link) return;
        event.preventDefault();
        openTopic(Number(link.dataset.topic), true);
        try {
          history.replaceState(null, "", "#topic-" + link.dataset.topic);
        } catch (e) {}
      });
    }

    const expand = $("#expandAll");
    if (expand) {
      expand.addEventListener("click", () => {
        $$(".topic:not(.hidden)").forEach((details) => {
          details.open = true;
        });
      });
    }

    const collapse = $("#collapseAll");
    if (collapse) {
      collapse.addEventListener("click", () => {
        $$(".topic").forEach((details) => {
          details.open = false;
        });
      });
    }

    const reset = $("#resetProgress");
    if (reset) {
      reset.addEventListener("click", () => {
        if (!confirm("Сбросить отметки обо всех изученных темах?")) return;
        studied.clear();
        saveStudied();
        THEORY.forEach((topic) => syncTopicClasses(topic.id));
        updateProgress();
      });
    }
  }

  function openFromHash() {
    const hash = location.hash;
    if (!hash) {
      if (THEORY.length) openTopic(THEORY[0].id, false);
      return;
    }
    const match = hash.match(/^#topic-(\d+)$/);
    if (match) {
      openTopic(Number(match[1]), false);
      const target = document.getElementById("topic-" + match[1]);
      if (target) target.scrollIntoView({ block: "start" });
      return;
    }
    if (hash === "#cheatsheet" || hash === "#lectures") {
      const target = document.querySelector(hash);
      if (target) target.scrollIntoView({ block: "start" });
    }
  }

  /* ------------------------------------------------------------------ */
  /* Поиск                                                               */
  /* ------------------------------------------------------------------ */

  function setupSearch() {
    const wrap = $("#searchWrap");
    const input = $("#searchInput");
    const clear = $("#searchClear");
    const count = $("#searchCount");
    if (!wrap || !input) return;

    function apply() {
      const query = input.value.trim().toLowerCase();
      wrap.classList.toggle("has-value", query.length > 0);
      let visible = 0;
      THEORY.forEach((topic) => {
        const details = document.getElementById("topic-" + topic.id);
        if (!details) return;
        const ok =
          !query ||
          query
            .split(/\s+/)
            .filter(Boolean)
            .every((token) => topic.__search.includes(token));
        details.classList.toggle("hidden", !ok);
        if (ok) visible += 1;
        else details.open = false;
      });

      if (count) {
        if (query) {
          count.hidden = false;
          count.textContent =
            visible > 0 ? "Найдено: " + visible : "Ничего не найдено";
          count.classList.toggle("chip-warn", visible === 0);
          count.classList.toggle("chip-accent", visible > 0);
        } else {
          count.hidden = true;
        }
      }
    }

    input.addEventListener("input", apply);
    if (clear) {
      clear.addEventListener("click", () => {
        input.value = "";
        apply();
        input.focus();
      });
    }
    document.addEventListener("keydown", (event) => {
      if (event.key === "/" && document.activeElement !== input) {
        const tag = (document.activeElement && document.activeElement.tagName) || "";
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
        event.preventDefault();
        input.focus();
      }
      if (event.key === "Escape" && document.activeElement === input) {
        input.value = "";
        apply();
        input.blur();
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* Шпаргалка и счётчики                                                */
  /* ------------------------------------------------------------------ */

  function renderCheatsheet() {
    const grid = $("#cheatGrid");
    if (!grid) return;
    grid.innerHTML = CHEATSHEET.map(
      (item) =>
        '<div class="cheat-item"><dt>' +
        esc(item[0]) +
        "</dt><dd>" +
        esc(item[1]) +
        "</dd></div>"
    ).join("");
  }

  function renderCounters() {
    const bank = $("#bankCount");
    if (bank) bank.textContent = QUESTIONS.length || "—";
    const algos = $("#algoCount");
    if (algos) algos.textContent = ALGORITHMS.length || "—";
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
      toggle.setAttribute("aria-label", light ? "Включить тёмную тему" : "Включить светлую тему");
    }

    toggle.addEventListener("click", () => {
      const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
      document.documentElement.dataset.theme = next;
      try {
        localStorage.setItem(KEY_THEME, next);
      } catch (e) {}
      paint();
    });

    paint();
  }

  /* ------------------------------------------------------------------ */
  /* Аудиоплеер                                                          */
  /* ------------------------------------------------------------------ */

  const playerState = {
    index: -1,
    audio: null,
    seekDragging: false,
  };

  const ICON_PLAY = '<path d="M8 5v14l11-7z"/>';
  const ICON_PAUSE = '<path d="M6 5h4v14H6zM14 5h4v14h-4z"/>';

  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
    const whole = Math.floor(seconds);
    const m = Math.floor(whole / 60);
    const s = whole % 60;
    return m + ":" + String(s).padStart(2, "0");
  }

  function renderLectures() {
    const grid = $("#lectureGrid");
    if (!grid) return;
    grid.innerHTML = LECTURES.map((lecture, index) => {
      const group = groupById.get(lecture.id);
      return (
        '<div class="lecture-item" data-lecture="' +
        index +
        '">' +
        '<span class="lecture-num">' +
        String(index + 1).padStart(2, "0") +
        "</span>" +
        '<div class="lecture-meta"><b>' +
        esc(lecture.title) +
        "</b><span>" +
        esc(group ? group.name : lecture.meta || "Аудиолекция") +
        " · mp3</span></div>" +
        '<button class="play-mini" type="button" data-play="' +
        index +
        '" aria-label="Слушать: ' +
        esc(lecture.title) +
        '">' +
        '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
        ICON_PLAY +
        "</svg>" +
        "</button>" +
        "</div>"
      );
    }).join("");
  }

  function setPlayerIcon(playing) {
    const icon = $("#playerPlayIcon");
    if (icon) icon.innerHTML = playing ? ICON_PAUSE : ICON_PLAY;
    const btn = $("#playerPlay");
    if (btn) btn.setAttribute("aria-label", playing ? "Пауза" : "Воспроизвести");
  }

  function syncPlayingItems() {
    $$(".lecture-item").forEach((item) => {
      const active =
        Number(item.dataset.lecture) === playerState.index &&
        playerState.audio &&
        !playerState.audio.paused;
      item.classList.toggle("playing", Boolean(active));
    });
  }

  function updatePlayerMeta() {
    const lecture = LECTURES[playerState.index];
    if (!lecture) return;
    const title = $("#playerTitle");
    const sub = $("#playerSub");
    if (title) title.textContent = lecture.title;
    if (sub) sub.textContent = "Лекция " + (playerState.index + 1) + " из " + LECTURES.length;
  }

  function playLecture(index) {
    const audio = playerState.audio;
    const lecture = LECTURES[index];
    if (!audio || !lecture) return;

    const player = $("#player");
    if (player) player.classList.add("show");

    if (playerState.index !== index) {
      playerState.index = index;
      audio.src = lecture.file;
      audio.load();
      updatePlayerMeta();
    }

    const promise = audio.play();
    if (promise && typeof promise.catch === "function") {
      promise.catch(() => {
        const sub = $("#playerSub");
        if (sub) sub.textContent = "Не удалось включить аудио — проверьте файл " + lecture.file;
      });
    }
  }

  function togglePlay() {
    const audio = playerState.audio;
    if (!audio) return;
    if (!audio.src) {
      playLecture(0);
      return;
    }
    if (audio.paused) {
      audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  }

  function setupPlayer() {
    const audio = $("#audio");
    const player = $("#player");
    if (!audio || !player) return;
    playerState.audio = audio;

    const playBtn = $("#playerPlay");
    if (playBtn) playBtn.addEventListener("click", togglePlay);

    const close = $("#playerClose");
    if (close) {
      close.addEventListener("click", () => {
        audio.pause();
        player.classList.remove("show");
        syncPlayingItems();
      });
    }

    const seek = $("#playerSeek");
    if (seek) {
      const seekTo = () => {
        if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
        audio.currentTime = (Number(seek.value) / 1000) * audio.duration;
      };
      seek.addEventListener("pointerdown", () => {
        playerState.seekDragging = true;
      });
      seek.addEventListener("pointerup", () => {
        playerState.seekDragging = false;
        seekTo();
      });
      seek.addEventListener("input", () => {
        if (playerState.seekDragging) {
          const time = $("#playerTime");
          if (time && Number.isFinite(audio.duration)) {
            const current = (Number(seek.value) / 1000) * audio.duration;
            time.textContent = formatTime(current) + " / " + formatTime(audio.duration);
          }
        } else {
          seekTo();
        }
      });
    }

    const rate = $("#playerRate");
    if (rate) {
      rate.addEventListener("change", () => {
        audio.playbackRate = Number(rate.value) || 1;
      });
    }

    audio.addEventListener("play", () => {
      setPlayerIcon(true);
      syncPlayingItems();
    });
    audio.addEventListener("pause", () => {
      setPlayerIcon(false);
      syncPlayingItems();
    });
    audio.addEventListener("timeupdate", () => {
      const seekEl = $("#playerSeek");
      const time = $("#playerTime");
      if (seekEl && !playerState.seekDragging && Number.isFinite(audio.duration) && audio.duration > 0) {
        seekEl.value = String(Math.round((audio.currentTime / audio.duration) * 1000));
      }
      if (time) time.textContent = formatTime(audio.currentTime) + " / " + formatTime(audio.duration);
    });
    audio.addEventListener("loadedmetadata", () => {
      const time = $("#playerTime");
      if (time) time.textContent = formatTime(0) + " / " + formatTime(audio.duration);
    });
    audio.addEventListener("ended", () => {
      if (playerState.index < LECTURES.length - 1) {
        playLecture(playerState.index + 1);
      } else {
        setPlayerIcon(false);
        syncPlayingItems();
      }
    });
    audio.addEventListener("error", () => {
      const sub = $("#playerSub");
      if (sub) sub.textContent = "Аудиофайл не найден. Запустите tools/build_audio.py и пересоберите сайт.";
      setPlayerIcon(false);
      syncPlayingItems();
    });

    const grid = $("#lectureGrid");
    if (grid) {
      grid.addEventListener("click", (event) => {
        const item = event.target.closest(".lecture-item");
        if (!item) return;
        playLecture(Number(item.dataset.lecture));
      });
    }

    const heroListen = $("#heroListen");
    if (heroListen) {
      heroListen.addEventListener("click", () => {
        const panel = $("#lectures");
        if (panel) panel.scrollIntoView({ behavior: "smooth", block: "start" });
        playLecture(0);
      });
    }

    const playAll = $("#playAll");
    if (playAll) {
      playAll.addEventListener("click", () => playLecture(0));
    }
  }

  /* ------------------------------------------------------------------ */
  /* Старт                                                               */
  /* ------------------------------------------------------------------ */

  function init() {
    renderCounters();
    renderSidebar();
    renderTopics();
    renderCheatsheet();
    renderLectures();
    setupTopicEvents();
    setupSearch();
    setupTheme();
    setupPlayer();
    updateProgress();
    openFromHash();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
