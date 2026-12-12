/* Детальная страница алгоритма: логика, математика и бытовые пояснения. */

(function () {
  "use strict";

  const $ = (sel, root) => (root || document).querySelector(sel);

  const ALGORITHMS = window.ALGORITHMS || [];
  const GROUPS = window.ALGORITHM_GROUPS || [];
  const THEORY = window.THEORY || [];

  const params = new URLSearchParams(location.search);
  const id = params.get("id");
  const index = ALGORITHMS.findIndex((algorithm) => algorithm.id === id);
  const algorithm = index >= 0 ? ALGORITHMS[index] : null;

  const groupById = new Map(GROUPS.map((group) => [group.id, group]));
  const topicById = new Map(THEORY.map((topic) => [topic.id, topic]));

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function html(value) {
    return String(value == null ? "" : value);
  }

  function plural(n, one, few, many) {
    const n10 = n % 10;
    const n100 = n % 100;
    if (n10 === 1 && n100 !== 11) return one;
    if (n10 >= 2 && n10 <= 4 && (n100 < 10 || n100 >= 20)) return few;
    return many;
  }

  function topicLinks(ids) {
    return (ids || [])
      .map((topicId) => {
        const topic = topicById.get(topicId);
        return topic
          ? '<a class="algo-topic-card" href="index.html#topic-' +
              topicId +
              '">' +
              '<span class="algo-topic-num">' +
              String(topicId).padStart(2, "0") +
              "</span>" +
              "<span><b>" +
              esc(topic.title) +
              "</b><small>" +
              esc(topic.short || "") +
              "</small></span>" +
              "</a>"
          : "";
      })
      .filter(Boolean)
      .join("");
  }

  function renderBreadcrumb() {
    const box = $("#algoBreadcrumb");
    if (!box) return;
    if (!algorithm) {
      box.innerHTML = '<a href="algorithms.html">Алгоритмы</a><span>/</span><span>Не найдено</span>';
      return;
    }
    const group = groupById.get(algorithm.group);
    box.innerHTML =
      '<a href="index.html">Теория</a><span>/</span>' +
      '<a href="algorithms.html">Алгоритмы</a><span>/</span>' +
      (group ? '<a href="algorithms.html?group=' + encodeURIComponent(group.id) + '">' + esc(group.name) + "</a><span>/</span>" : "") +
      "<span>" +
      esc(algorithm.title) +
      "</span>";
  }

  function renderBlockHead(number, kicker, title) {
    return (
      '<div class="algo-block-head">' +
      '<span class="algo-block-num">' +
      number +
      "</span>" +
      "<div><span class=\"kicker\">" +
      kicker +
      "</span><h2>" +
      title +
      "</h2></div>" +
      "</div>"
    );
  }

  function renderLogic(data) {
    if (!data) return "";
    return (
      '<section class="algo-block" id="logic">' +
      renderBlockHead("01", "Что происходит", "Логика") +
      (data.lead ? '<p class="algo-lead">' + html(data.lead) + "</p>" : "") +
      (data.steps && data.steps.length
        ? "<h3>Шаги</h3><ol class=\"algo-steps\">" +
          data.steps.map((step) => "<li>" + html(step) + "</li>").join("") +
          "</ol>"
        : "") +
      (data.nuances && data.nuances.length
        ? "<h3>Нюансы и ловушки</h3><ul class=\"algo-notes\">" +
          data.nuances.map((item) => "<li>" + html(item) + "</li>").join("") +
          "</ul>"
        : "") +
      "</section>"
    );
  }

  function renderMath(data) {
    if (!data) return "";
    let out =
      '<section class="algo-block" id="math">' +
      renderBlockHead("02", "Почему это работает", "Математика") +
      (data.lead ? '<p class="algo-lead">' + html(data.lead) + "</p>" : "");

    if (data.formulas && data.formulas.length) {
      out +=
        '<div class="algo-formulas">' +
        data.formulas
          .map(
            (formula) =>
              '<div class="algo-formula">' +
              '<span class="algo-formula-title">' +
              esc(formula.t) +
              "</span>" +
              "<code>" +
              esc(formula.f) +
              "</code>" +
              (formula.n ? "<p>" + esc(formula.n) + "</p>" : "") +
              "</div>"
          )
          .join("") +
        "</div>";
    }

    if (data.table) {
      const head = data.table.head || [];
      const rows = data.table.rows || [];
      out += '<div class="table-wrap algo-table-wrap"><table><thead><tr>';
      head.forEach((cell) => {
        out += "<th>" + esc(cell) + "</th>";
      });
      out += "</tr></thead><tbody>";
      rows.forEach((row) => {
        out += "<tr>";
        row.forEach((cell) => {
          out += "<td>" + esc(cell) + "</td>";
        });
        out += "</tr>";
      });
      out += "</tbody></table></div>";
    }

    if (data.list && data.list.length) {
      out +=
        '<ul class="algo-notes">' +
        data.list.map((item) => "<li>" + html(item) + "</li>").join("") +
        "</ul>";
    }

    return out + "</section>";
  }

  function renderEveryday(data) {
    if (!data) return "";
    return (
      '<section class="algo-block" id="everyday">' +
      renderBlockHead("03", "Как это объяснить без формул", "Бытовые пояснения") +
      (data.lead ? '<p class="algo-lead">' + html(data.lead) + "</p>" : "") +
      (data.list && data.list.length
        ? '<ul class="algo-everyday">' +
          data.list.map((item) => "<li>" + html(item) + "</li>").join("") +
          "</ul>"
        : "") +
      "</section>"
    );
  }

  function relatedAlgorithms() {
    const pool = ALGORITHMS.filter((item) => item.id !== algorithm.id);
    const shared = pool.filter((item) =>
      (item.topics || []).some((topic) => (algorithm.topics || []).includes(topic))
    );
    const sameGroup = pool.filter(
      (item) => item.group === algorithm.group && !shared.includes(item)
    );
    return shared.concat(sameGroup).slice(0, 4);
  }

  function renderDetail() {
    const box = $("#algoDetail");
    if (!box) return;

    if (!algorithm) {
      box.innerHTML =
        '<div class="algo-not-found">' +
        '<span class="kicker">404</span>' +
        "<h1>Алгоритм не найден</h1>" +
        "<p>Возможно, ссылка устарела или в адресе опечатка.</p>" +
        '<a class="btn btn-primary" href="algorithms.html">Все алгоритмы</a>' +
        "</div>";
      document.title = "АиСД · Алгоритм не найден";
      return;
    }

    const group = groupById.get(algorithm.group);
    const related = relatedAlgorithms();
    const topics = algorithm.topics || [];

    document.title = "АиСД · " + algorithm.title;
    const description = document.querySelector('meta[name="description"]');
    if (description) description.setAttribute("content", algorithm.short);

    box.innerHTML =
      '<header class="algo-detail-head">' +
      '<div class="algo-detail-kicker">' +
      '<span class="chip chip-accent">' +
      esc(group ? group.name : "Алгоритмы") +
      "</span>" +
      '<span class="chip">' +
      esc(algorithm.complexity || "—") +
      "</span>" +
      '<span class="chip">' +
      topics.length +
      " " +
      plural(topics.length, "тема", "темы", "тем") +
      "</span>" +
      "</div>" +
      "<h1>" +
      esc(algorithm.title) +
      "</h1>" +
      '<p class="algo-detail-short">' +
      esc(algorithm.short) +
      "</p>" +
      '<div class="algo-card-tags">' +
      (algorithm.tags || [])
        .map((tag) => '<span class="algo-tag">' + esc(tag) + "</span>")
        .join("") +
      "</div>" +
      "</header>" +
      '<div class="algo-detail-layout">' +
      '<aside class="algo-side">' +
      '<div class="algo-side-card">' +
      "<h3>На этой странице</h3>" +
      '<a href="#logic"><span>01</span> Логика</a>' +
      '<a href="#math"><span>02</span> Математика</a>' +
      '<a href="#everyday"><span>03</span> Бытовые пояснения</a>' +
      (topics.length ? "<h3>Темы теории</h3>" + topicLinks(topics) : "") +
      '<a class="algo-side-all" href="algorithms.html?group=' +
      encodeURIComponent(algorithm.group) +
      '">Все алгоритмы раздела →</a>' +
      "</div>" +
      "</aside>" +
      '<div class="algo-detail-body">' +
      renderLogic(algorithm.logic) +
      renderMath(algorithm.math) +
      renderEveryday(algorithm.everyday) +
      (algorithm.exam
        ? '<section class="algo-exam"><span class="kicker">На экзамене</span><p>' +
          html(algorithm.exam) +
          "</p></section>"
        : "") +
      (related.length
        ? '<section class="algo-related"><h2>Рядом по смыслу</h2><div class="algo-related-grid">' +
          related
            .map(
              (item) =>
                '<a class="algo-related-card" href="algo.html?id=' +
                encodeURIComponent(item.id) +
                '"><b>' +
                esc(item.title) +
                "</b><span>" +
                esc(item.complexity || item.short) +
                "</span></a>"
            )
            .join("") +
          "</div></section>"
        : "") +
      "</div>" +
      "</div>";
  }

  function renderPager() {
    const box = $("#algoPager");
    if (!box) return;
    if (!algorithm) {
      box.innerHTML = "";
      return;
    }

    const prev = index > 0 ? ALGORITHMS[index - 1] : null;
    const next = index < ALGORITHMS.length - 1 ? ALGORITHMS[index + 1] : null;

    box.innerHTML =
      (prev
        ? '<a class="algo-pager-link prev" href="algo.html?id=' +
          encodeURIComponent(prev.id) +
          '"><span>← Предыдущий</span><b>' +
          esc(prev.title) +
          "</b></a>"
        : '<span class="algo-pager-placeholder"></span>') +
      (next
        ? '<a class="algo-pager-link next" href="algo.html?id=' +
          encodeURIComponent(next.id) +
          '"><span>Следующий →</span><b>' +
          esc(next.title) +
          "</b></a>"
        : '<span class="algo-pager-placeholder"></span>');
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
    renderBreadcrumb();
    renderDetail();
    renderPager();
    setupTheme();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
