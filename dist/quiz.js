"use strict";

const oracle = "https://docs.oracle.com/en/database/oracle/oracle-database/19/";
const sources = {
  access: oracle + "tgsql/optimizer-access-paths.html",
  trace: oracle + "sqpug/tuning-SQL-Plus.html",
  joins: oracle + "tgsql/joins.html",
  plans: oracle + "tgsql/reading-execution-plans.html",
  hist: oracle + "tgsql/histograms.html",
  cursor: oracle + "arpls/DBMS_XPLAN.html",
  constraints: oracle + "sqlrf/constraint.html",
  processing: oracle + "adfns/sql-processing-for-application-developers.html",
  stats: oracle + "tgsql/optimizer-statistics-concepts.html",
  index: oracle + "sqlrf/CREATE-INDEX.html",
  roles: oracle + "dbseg/configuring-privilege-and-role-authorization.html",
  grant: oracle + "sqlrf/GRANT.html",
  definer: oracle + "lnpls/invokers-rights-and-definers-rights-authid-property.html",
  synonym: oracle + "sqlrf/CREATE-SYNONYM.html",
  transform: oracle + "tgsql/query-transformations.html",
  hints: oracle + "sqlrf/Comments.html",
  mode: oracle + "refrn/OPTIMIZER_MODE.html",
  insert: oracle + "sqlrf/INSERT.html",
  revoke: oracle + "sqlrf/REVOKE.html",
  response: "https://docs.oracle.com/cd/A87860_01/doc/server.817/a76992/hints.htm",
  update: oracle + "sqlrf/UPDATE.html",
  schema: oracle + "cncpt/tables-and-table-clusters.html",
  select: oracle + "sqlrf/SELECT.html",
  compression: oracle + "admin/managing-indexes.html",
  indexConcepts: oracle + "cncpt/indexes-and-index-organized-tables.html",
  dbmsStats: oracle + "arpls/DBMS_STATS.html",
  optimizer: oracle + "tgsql/query-optimizer-concepts.html",
};

const ui = Object.fromEntries([...document.querySelectorAll("[id]")].map(node => [node.id, node]));
const storageKey = "powtorka-sql-oracle-v1";
const letters = "abcdef";
const labels = {
  correct: "poprawnie",
  incorrect: "do powtórki",
  pending: "niesprawdzone",
};

function shuffle(values) {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

function isPermutation(values, expected) {
  return Array.isArray(values) && values.length === expected.length
    && new Set(values).size === expected.length
    && values.every(value => expected.includes(value));
}

function createState(saved = {}) {
  const settings = {
    shuffleQuestions: saved.settings?.shuffleQuestions === true,
    shuffleAnswers: saved.settings?.shuffleAnswers === true,
  };
  const ids = questions.map(question => question.id);
  const questionOrder = isPermutation(saved.questionOrder, ids)
    ? [...saved.questionOrder]
    : settings.shuffleQuestions ? shuffle(ids) : ids;
  const optionOrder = Object.fromEntries(questions.map(question => {
    const original = [...letters.slice(0, question.options.length)];
    const stored = saved.optionOrder?.[question.id];
    return [question.id, isPermutation(stored, original)
      ? [...stored] : settings.shuffleAnswers ? shuffle(original) : original];
  }));
  return {
    id: Number.isInteger(saved.id) && ids.includes(saved.id)
      ? saved.id : settings.shuffleQuestions ? questionOrder[0] : ids[0],
    entries: saved.entries && typeof saved.entries === "object" && !Array.isArray(saved.entries)
      ? saved.entries : {},
    settings,
    questionOrder,
    optionOrder,
  };
}

function initialState() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved && typeof saved === "object") return createState(saved);
  } catch {
    // The quiz also works without access to browser storage.
  }
  return createState();
}

let state = initialState();
let filter = "all";

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    // Keep progress in memory when storage is disabled.
  }
}

function status(question) {
  const entry = state.entries[question.id];
  if (!entry?.checked) return "pending";
  const exactMatch = entry.selected.length === question.answer.length
    && question.answer.every(letter => entry.selected.includes(letter));
  return exactMatch ? "correct" : "incorrect";
}

function orderedQuestions() {
  return state.settings.shuffleQuestions
    ? state.questionOrder.map(id => questions[id - 1]) : questions;
}

function optionLetters(question) {
  return state.settings.shuffleAnswers
    ? state.optionOrder[question.id] : [...letters.slice(0, question.options.length)];
}

function displayedAnswers(question) {
  return optionLetters(question).flatMap((letter, index) =>
    question.answer.includes(letter) ? [letters[index]] : []);
}

function visibleQuestions() {
  const ordered = orderedQuestions();
  switch (filter) {
    case "wrong": return ordered.filter(question => status(question) === "incorrect");
    case "unanswered": return ordered.filter(question => status(question) === "pending");
    case "audit": return ordered.filter(question => question.audit);
    default: return ordered;
  }
}

function create(tag, className = "", copy = "") {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = copy;
  return node;
}

function adjacent(visible) {
  const ordered = orderedQuestions();
  const index = ordered.findIndex(question => question.id === state.id);
  const included = new Set(visible);
  const previous = ordered.slice(0, index).findLast(question => included.has(question));
  const next = ordered.slice(index + 1).find(question => included.has(question));
  return { previous, next };
}

function renderSidebar(visible, current) {
  const good = questions.filter(question => status(question) === "correct").length;
  const bad = questions.filter(question => status(question) === "incorrect").length;
  ui.checked.textContent = good + bad;
  ui.total.textContent = "z " + questions.length + " sprawdzonych";
  ui.progress.max = questions.length;
  ui.progress.value = good + bad;
  ui["good-count"].textContent = good + " poprawnie";
  ui["bad-count"].textContent = bad + " do powtórki";
  ui.retry.hidden = bad === 0;
  const gridQuestions = orderedQuestions().filter(question => visible.includes(question) || question === current);
  ui.grid.replaceChildren(...gridQuestions.map(question => {
    const result = status(question);
    const button = create("button", result, question.id);
    button.type = "button";
    button.setAttribute("aria-label", "Pytanie " + question.id + ", " + labels[result]);
    if (question === current) button.setAttribute("aria-current", "true");
    button.addEventListener("click", () => navigate(question.id));
    return button;
  }));
}

function renderOptions(question, entry) {
  const checked = Boolean(entry?.checked);
  ui.options.replaceChildren(...optionLetters(question).map((letter, index) => {
    const copy = question.options[letters.indexOf(letter)];
    const selected = entry?.selected.includes(letter) ?? false;
    const correct = question.answer.includes(letter);
    const tone = checked && (correct || selected) ? (correct ? " correct" : " incorrect") : "";
    const row = create("label", "option" + tone);
    const input = create("input");
    input.type = "checkbox";
    input.name = "answer";
    input.value = letter;
    input.checked = selected;
    input.disabled = checked;
    const text = create("span", "option-text", copy);
    if (checked && correct) {
      text.append(create("span", "option-status", selected ? "✓ Poprawna" : "✓ Poprawna · pominięta"));
    } else if (checked && selected) {
      text.append(create("span", "option-status", "✕ Błędna"));
    }
    if (checked && state.settings.shuffleAnswers) {
      text.append(create("span", "option-origin", "W PDF: " + letter.toUpperCase()));
    }
    row.append(input, create("span", "letter", letters[index].toUpperCase()), text);
    return row;
  }));
}

function formatLetters(values) {
  return values.length ? values.join(", ").toUpperCase() : "brak";
}

function comparison(question) {
  return "PDF " + formatLetters(question.pdf) + " · Klucz quizu " + formatLetters(question.answer);
}

function questionOrigin(question) {
  const file = question.pdfFile || "SQL kolos baza.docx.pdf";
  return file + " · str. " + question.page + " · nr " + (question.pdfNumber || question.id);
}

function sourceLink(question) {
  const link = create("a", "", "Dokumentacja Oracle");
  link.href = sources[question.source];
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  return link;
}

function renderFeedback(question, entry) {
  ui.feedback.replaceChildren();
  if (!entry?.checked) return;
  const correct = status(question) === "correct";
  const box = create("div", "feedback " + (correct ? "good" : "bad"));
  box.append(
    create("strong", "", correct ? "Dobrze!" : "Jeszcze nie. Poprawny zestaw to " + formatLetters(displayedAnswers(question)) + "."),
  );
  if (state.settings.shuffleAnswers) {
    box.append(create("p", "audit", "Litery w wyjaśnieniu i porównaniu kluczy odpowiadają oznaczeniom „W PDF” przy odpowiedziach."));
  }
  box.append(
    create("p", "", question.explanation),
  );
  if (question.audit) {
    box.append(create("p", "audit", comparison(question)));
  }
  box.append(sourceLink(question));
  ui.feedback.append(box);
}

function render(keepCurrent = false) {
  ui["shuffle-questions"].checked = state.settings.shuffleQuestions;
  ui["shuffle-answers"].checked = state.settings.shuffleAnswers;
  ui.reshuffle.disabled = !state.settings.shuffleQuestions && !state.settings.shuffleAnswers;
  const visible = visibleQuestions();
  let current = questions[state.id - 1];
  if (!keepCurrent && !visible.includes(current)) {
    current = visible[0];
    if (current) state.id = current.id;
  }

  save();
  renderSidebar(visible, current);
  ui.form.hidden = !current;
  ui.empty.hidden = Boolean(current);
  if (!current) {
    ui["empty-title"].textContent = filter === "wrong" ? "Brak pytań do powtórki" : "Brak pytań w tym widoku";
    return;
  }

  const entry = state.entries[current.id];
  ui.position.textContent = state.settings.shuffleQuestions
    ? "Kolejność losowa · " + (state.questionOrder.indexOf(current.id) + 1) + " / " + questions.length
    : "Pytanie " + current.id + " / " + questions.length;
  ui.page.textContent = questionOrigin(current);
  ui.prompt.textContent = current.prompt;
  renderOptions(current, entry);
  renderFeedback(current, entry);
  ui.check.hidden = Boolean(entry?.checked);
  ui.check.disabled = !entry?.selected.length;
  const neighbors = adjacent(visible);
  ui.previous.disabled = !neighbors.previous;
  ui.next.disabled = !neighbors.next;
}

function focusQuestion() {
  (ui.form.hidden ? ui["empty-title"] : ui.prompt).focus();
}

function navigate(id) {
  state.id = id;
  render();
  focusQuestion();
}

function setFilter(value) {
  filter = value;
  ui.filter.value = value;
  render();
}

function reshuffleQuestions() {
  state.questionOrder = shuffle(questions.map(question => question.id));
  state.id = state.questionOrder[0];
}

function reshuffleAnswers() {
  state.optionOrder = Object.fromEntries(questions.map(question =>
    [question.id, shuffle([...letters.slice(0, question.options.length)])]));
}

ui["shuffle-questions"].addEventListener("change", () => {
  state.settings.shuffleQuestions = ui["shuffle-questions"].checked;
  if (state.settings.shuffleQuestions) reshuffleQuestions();
  render();
});

ui["shuffle-answers"].addEventListener("change", () => {
  state.settings.shuffleAnswers = ui["shuffle-answers"].checked;
  if (state.settings.shuffleAnswers) reshuffleAnswers();
  render();
});

ui.reshuffle.addEventListener("click", () => {
  if (state.settings.shuffleQuestions) reshuffleQuestions();
  if (state.settings.shuffleAnswers) reshuffleAnswers();
  render();
});

ui.options.addEventListener("change", () => {
  const selected = [...ui.options.querySelectorAll("input:checked")].map(input => input.value);
  state.entries[state.id] = { selected, checked: false };
  ui.check.disabled = selected.length === 0;
  save();
});

ui.form.addEventListener("submit", event => {
  event.preventDefault();
  const entry = state.entries[state.id];
  if (!entry?.selected.length || entry.checked) return;
  entry.checked = true;
  render(true);
  if (!ui.next.disabled) {
    ui.next.focus({ preventScroll: true });
  } else {
    ui.prompt.focus({ preventScroll: true });
  }
});

ui.previous.addEventListener("click", () => {
  const { previous } = adjacent(visibleQuestions());
  if (previous) navigate(previous.id);
});

ui.next.addEventListener("click", () => {
  const { next } = adjacent(visibleQuestions());
  if (next) navigate(next.id);
});

ui.filter.addEventListener("change", () => setFilter(ui.filter.value));
ui["show-all"].addEventListener("click", () => {
  setFilter("all");
  focusQuestion();
});

ui.retry.addEventListener("click", () => {
  const wrong = orderedQuestions().filter(question => status(question) === "incorrect");
  wrong.forEach(question => delete state.entries[question.id]);
  state.id = wrong[0].id;
  setFilter("all");
  focusQuestion();
});

ui.restart.addEventListener("click", () => {
  if (!window.confirm("Wyczyścić wszystkie odpowiedzi i zacząć od nowa?")) return;
  state = createState({ settings: state.settings });
  setFilter("all");
  focusQuestion();
});

ui["review-key"].addEventListener("click", () => {
  const notes = questions.filter(question => question.audit);
  ui["key-summary"].textContent = "Sprawdzono " + questions.length + " pytań. Poniżej są różnice w kluczu, poprawki w treści i przypadki zależne od wersji lub ustawień Oracle. Litery w tym zestawieniu odnoszą się do oryginalnej kolejności odpowiedzi w PDF.";
  ui["key-notes"].replaceChildren(...notes.map(question => {
    const item = create("li");
    item.append(
      create("strong", "", "Pytanie " + question.id + " · " + comparison(question)),
      create("p", "", questionOrigin(question)),
      create("p", "", question.explanation),
      sourceLink(question),
    );
    return item;
  }));
  ui["key-dialog"].showModal();
});

render();
