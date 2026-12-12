/* Индекс алгоритмов: поиск, фильтры по разделам и темам. */

(function () {
  "use strict";

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  const ALGORITHMS = window.ALGORITHMS || [];
  const GROUPS = window.ALGORITHM_GROUPS || [];
  const THEORY = window.THEORY || [];
  const ALIASES = window.ALGORITHM_ALIASES || {};

  const params = new URLSearchParams(location.search);
  const topicFilter = Number(params.get("topic")) || null;
  const groupFilter = params.get("group") || "";

  const groupById = new Map(GROUPS.map((group) => [group.id, group]));
  const topicById = new Map(THEORY.map((topic) => [topic.id, topic]));

  let activeGroup = groupById.has(groupFilter) ? groupFilter : "";
  let query = "";

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function stripHTML(value) {
    const box = document.createElement("div");
    box.innerHTML = String(value == null ? "" : value);
    return box.textContent || "";
  }

  function searchText(algorithm) {
    const parts = [
      algorithm.title,
      algorithm.short,
      algorithm.complexity,
      ALIASES[algorithm.id] || "",
      (algorithm.tags || []).join(" "),
      groupById.has(algorithm.group) ? groupById.get(algorithm.group).name : "",
      (algorithm.topics || [])
        .map((id) => (topicById.has(id) ? topicById.get(id).title : ""))
        .join(" "),
      algorithm.exam,
      algorithm.logic && algorithm.logic.lead,
      algorithm.math && algorithm.math.lead,
      algorithm.everyday && algorithm.everyday.lead,
    ];
    return parts.join(" ").toLowerCase().replace(/\s+/g, " ");
  }

  ALGORITHMS.forEach((algorithm) => {
    algorithm.__search = searchText(algorithm);
  });

  function countForGroup(id) {
    return ALGORITHMS.filter((algorithm) => algorithm.group === id).length;
  }

  function renderHeroCounts() {
    const usedGroups = new Set(ALGORITHMS.map((algorithm) => algorithm.group));
    const usedTopics = new Set();
    ALGORITHMS.forEach((algorithm) => {
      (algorithm.topics || []).forEach((id) => usedTopics.add(id));
    });

    const count = $("#algoCount");
    if (count) count.textContent = ALGORITHMS.length || "—";
    const groups = $("#algoGroupCount");
    if (groups) groups.textContent = usedGroups.size || "—";
    const topics = $("#algoTopicCount");
    if (topics) topics.textContent = usedTopics.size || "—";
  }

  function renderGroupFilters() {
    const box = $("#algoGroups");
    if (!box) return;

    const filters = [{ id: "", name: "Все", icon: "✦", count: ALGORITHMS.length }];
    GROUPS.forEach((group) => {
      const count = countForGroup(group.id);
      if (count) filters.push({ id: group.id, name: group.name, icon: group.icon, count });
    });

    box.innerHTML = filters
      .map(
        (filter) =>
          '<button class="algo-filter' +
          (activeGroup === filter.id ? " active" : "") +
          '" type="button" data-group="' +
          esc(filter.id) +
          '" role="option" aria-selected="' +
          (activeGroup === filter.id ? "true" : "false") +
          '">' +
          '<span class="algo-filter-icon">' +
          esc(filter.icon) +
          "</span>" +
          "<span>" +
          esc(filter.name) +
          "</span>" +
          '<b>' +
          filter.count +
          "</b>" +
          "</button>"
      )
      .join("");
  }

  function renderTopicNotice() {
    const box = $("#algoTopicNotice");
    if (!box) return;

    if (!topicFilter) {
      box.hidden = true;
      box.innerHTML = "";
      return;
    }

    const topic = topicById.get(topicFilter);
    box.hidden = false;
    box.innerHTML =
      '<span class="chip chip-accent">Тема ' +
      topicFilter +
      ": " +
      esc(topic ? topic.title : "без названия") +
      "</span>" +
      '<span class="algo-topic-notice-text">Показаны только алгоритмы, связанные с этой темой.</span>' +
      '<a class="btn btn-ghost btn-sm" href="algorithms.html">Показать все</a>';
  }

  function filtered() {
    const tokens = query.split(/\s+/).filter(Boolean);
    return ALGORITHMS.filter((algorithm) => {
      if (activeGroup && algorithm.group !== activeGroup) return false;
      if (topicFilter && !(algorithm.topics || []).includes(topicFilter)) return false;
      if (!tokens.length) return true;
      return tokens.every((token) => algorithm.__search.includes(token));
    });
  }

  function pluralCount(n, one, few, many) {
    const n10 = n % 10;
    const n100 = n % 100;
    if (n10 === 1 && n100 !== 11) return one;
    if (n10 >= 2 && n10 <= 4 && (n100 < 10 || n100 >= 20)) return few;
    return many;
  }

  function renderCards() {
    const grid = $("#algoGrid");
    if (!grid) return;

    const list = filtered();
    const count = $("#algoVisibleCount");
    if (count) {
      count.textContent = list.length + " " + pluralCount(list.length, "алгоритм", "алгоритма", "алгоритмов");
    }

    if (!list.length) {
      grid.innerHTML =
        '<div class="algo-empty">' +
        "<b>Ничего не найдено.</b>" +
        "<span>Попробуйте другой запрос или сбросьте фильтр темы.</span>" +
        '<a class="btn btn-ghost btn-sm" href="algorithms.html">Сбросить фильтры</a>' +
        "</div>";
      return;
    }

    grid.innerHTML = list
      .map((algorithm) => {
        const group = groupById.get(algorithm.group);
        const topicLinks = (algorithm.topics || [])
          .map((id) => {
            const topic = topicById.get(id);
            return topic
              ? '<a class="algo-topic-link" href="index.html#topic-' +
                  id +
                  '">' +
                  String(id).padStart(2, "0") +
                  " · " +
                  esc(topic.title) +
                  "</a>"
              : "";
          })
          .filter(Boolean)
          .join("");

        return (
          '<article class="algo-card">' +
          '<a class="algo-card-main" href="algo.html?id=' +
          encodeURIComponent(algorithm.id) +
          '">' +
          '<div class="algo-card-top">' +
          '<span class="algo-card-icon">' +
          esc(group ? group.icon : "◇") +
          "</span>" +
          '<span class="algo-card-complexity">' +
          esc(algorithm.complexity || "—") +
          "</span>" +
          "</div>" +
          "<h2>" +
          esc(algorithm.title) +
          "</h2>" +
          '<p class="algo-card-short">' +
          esc(algorithm.short) +
          "</p>" +
          '<div class="algo-card-tags">' +
          (algorithm.tags || [])
            .slice(0, 4)
            .map((tag) => '<span class="algo-tag">' + esc(tag) + "</span>")
            .join("") +
          "</div>" +
          '<div class="algo-card-foot">' +
          '<span class="algo-card-group">' +
          esc(group ? group.name : "Алгоритмы") +
          "</span>" +
          '<span class="algo-card-open">Разобрать →</span>' +
          "</div>" +
          "</a>" +
          (topicLinks
            ? '<div class="algo-card-topics"><span>Темы:</span>' + topicLinks + "</div>"
            : "") +
          "</article>"
        );
      })
      .join("");
  }

  function apply() {
    renderGroupFilters();
    renderCards();
  }

  function renderTopicFilterForCard() {
    // Reserved for future card-level filtering. Kept separate so the URL stays stable.
  }

  function setupSearch() {
    const input = $("#algoSearch");
    const wrap = input ? input.closest(".search") : null;
    const clear = $("#algoSearchClear");
    if (!input) return;

    input.addEventListener("input", () => {
      query = input.value.trim().toLowerCase();
      if (wrap) wrap.classList.toggle("has-value", query.length > 0);
      renderCards();
    });

    if (clear) {
      clear.addEventListener("click", () => {
        input.value = "";
        query = "";
        if (wrap) wrap.classList.remove("has-value");
        renderCards();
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
        query = "";
        if (wrap) wrap.classList.remove("has-value");
        renderCards();
        input.blur();
      }
    });
  }

  function setupFilters() {
    const box = $("#algoGroups");
    if (!box) return;
    box.addEventListener("click", (event) => {
      const button = event.target.closest(".algo-filter");
      if (!button) return;
      const next = button.dataset.group || "";
      activeGroup = next === activeGroup ? "" : next;
      renderGroupFilters();
      renderCards();
    });
  }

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
        localStorage.setItem("ads.theme", next);
      } catch (e) {}
      paint();
    });

    paint();
  }

  function init() {
    renderHeroCounts();
    renderTopicNotice();
    setupSearch();
    setupFilters();
    setupTheme();
    apply();
    renderTopicFilterForCard();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
