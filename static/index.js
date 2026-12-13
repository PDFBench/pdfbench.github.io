"use strict";

const byId = id => document.getElementById(id);
const data = JSON.parse(byId("data").textContent);
const tasks = { molinst: "MolinstTest", go: "SwissTest · GO", ipr: "SwissTest · IPR", ipr_go: "SwissTest · IPR + GO" };
const sources = {
  paper: ["Appendix E · Tables 6–11", "https://arxiv.org/html/2505.20346v3#A5"],
  archive: ["Site archive · 0f5508d", "https://github.com/PDFBench/pdfbench.github.io/blob/0f5508d8f4a9e6c1dfa1e98de2c4d18636b13cf9/index.html"],
  community: ["Reviewed submissions", "https://github.com/PDFBench/pdfbench.github.io/tree/main/submissions"],
};
const groups = {
  Overview: ["pLDDT", "pAE", "PPL-ProGen2", "repeat", "ProTrekScore", "ESM2-F1"],
  Plausibility: ["PPL-ProtGPT2", "PPL-ProGen2", "PPL-RITA", "repeat", "rep2", "rep5"],
  Foldability: ["pLDDT", "pLDDT>70", "pAE", "pAE<10"],
  Alignment: ["ProTrekScore", "EvoLlamaScore", "IPRRecovery", "GORecovery"],
  Retrieval: ["Soft", "Normal", "Hard"].flatMap(level =>
    [4, 10, 20].map(size => `RetrievalAccuracy[${size}]-${level}`)),
  Similarity: ["identity", "GT-TMScore", "ESM2-F1", "ESM2-Precision", "ESM2-Recall"],
  Novelty: ["Novelty-Easy(Seq)", "Novelty-Hard(Seq)", "Novelty-Easy(Struc)", "Novelty-Hard(Struc)"],
  Diversity: ["Diversity(Seq)", "Diversity(Struc)"],
};
const labels = {
  repeat: "Repeat", rep2: "Rep-2", rep5: "Rep-5", "pLDDT>70": "pLDDT > 70 (%)", "pAE<10": "PAE < 10 (%)",
  "PPL-ProGen2": "PPL (ProGen)", pAE: "PAE", ProTrekScore: "ProTrek", EvoLlamaScore: "EvoLlama",
  IPRRecovery: "IPR Recovery", GORecovery: "GO Recovery", identity: "GT Identity", "GT-TMScore": "GT TM-score",
  "ESM2-F1": "ESM-F1", "ESM2-Precision": "ESM Precision", "ESM2-Recall": "ESM Recall",
  "Novelty-Easy(Seq)": "Sequence · Easy", "Novelty-Hard(Seq)": "Sequence · Hard",
  "Novelty-Easy(Struc)": "Structure · Easy", "Novelty-Hard(Struc)": "Structure · Hard",
  "Diversity(Seq)": "Sequence diversity", "Diversity(Struc)": "Structure diversity",
};
const label = name => labels[name] || name.replace(/^RetrievalAccuracy\[(\d+)\]-(.+)$/, "$2 ($1)");
const direction = name => name === "pAE" || groups.Plausibility.includes(name) ? 1 : -1;
const isReference = row => !row.protocol && ["Natural", "Random (U)", "Random (E)"].includes(row.model);
const modelLabel = row => row.revision ? `${row.model} @ ${row.revision}` : row.model;
const cohort = row => `${row.dataset_sha256}.${row.samples}.${row.candidates_per_sample}`;
const archive = data.paper.filter(row => row.model !== "GPT-5").map(row => ({ ...row, metrics: { ...row.metrics } }));
for (const [task, model, name, score] of data.archive) {
  archive.find(row => row.task === task && row.model === model).metrics[name] = score;
}
const records = { paper: data.paper, archive, community: data.submissions };
const controls = {
  edition: byId("edition"), group: byId("group"), subset: byId("subset"),
  search: byId("search-box"), spread: byId("spread"), references: byId("baselines"),
};
const query = new URLSearchParams(location.search);
let task = Object.hasOwn(tasks, query.get("task")) ? query.get("task") : "molinst";
let sort = query.get("sort");
let order = query.get("order") === "asc" ? 1 : -1;
let visible = [];
let columns = [];

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function choose(select, value) {
  if ([...select.options].some(option => option.value === value)) select.value = value;
}

function syncLink() {
  const params = new URLSearchParams({ task, edition: controls.edition.value, group: controls.group.value });
  if (sort) {
    params.set("sort", sort);
    params.set("order", order === 1 ? "asc" : "desc");
  }
  if (controls.subset.value) params.set("subset", controls.subset.value);
  if (controls.search.value) params.set("q", controls.search.value);
  if (controls.spread.checked) params.set("spread", "1");
  if (controls.references.checked) params.set("refs", "1");
  if (location.protocol !== "file:") history.replaceState(null, "", `?${params}${location.hash}`);
  return `${location.href.split(/[?#]/)[0]}?${params}#leaderboard`;
}

function selectData() {
  const edition = controls.edition.value;
  const community = edition === "community";
  const rows = records[edition].filter(row => row.task === task);
  const subset = controls.subset.value || query.get("subset");
  const choices = new Map();
  if (community) {
    for (const row of rows) {
      choices.set(cohort(row), `${row.dataset_sha256.slice(0, 10)} · ${row.samples} samples × ${row.candidates_per_sample}`);
    }
  }
  controls.subset.replaceChildren(...Array.from(choices, ([key, text]) => new Option(text, key)));
  choose(controls.subset, subset);
  byId("cohort").hidden = choices.size === 0;
  byId("baseline-option").hidden = community;
  const selected = community ? rows.filter(row => cohort(row) === controls.subset.value) : rows;
  const fields = new Set(selected.flatMap(row => Object.keys(row.metrics)));
  const group = controls.group.value || query.get("group");
  const options = Object.keys(groups).filter(key => groups[key].some(name => fields.has(name)));
  controls.group.replaceChildren(...(options.length ? options : ["Overview"]).map(key => new Option(key, key)));
  choose(controls.group, group);
  columns = groups[controls.group.value].filter(name => fields.has(name));
  if (!columns.includes(sort)) {
    sort = columns[0];
    order = direction(sort);
  }
  return selected;
}

function renderHeader() {
  const header = element("tr");
  for (const text of ["#", "Model"]) {
    const cell = element("th", text);
    cell.scope = "col";
    if (text === "#") cell.setAttribute("aria-label", "Rank");
    header.append(cell);
  }
  for (const name of columns) {
    const cell = element("th");
    cell.scope = "col";
    const button = element("button", label(name));
    button.dataset.metric = name;
    const active = name === sort;
    if (active) cell.setAttribute("aria-sort", order === 1 ? "ascending" : "descending");
    const better = direction(name) === 1 ? "Lower" : "Higher";
    button.title = `${better} is better. Click to sort by ${label(name)}.`;
    button.append(element("span", direction(name) === 1 ? "↓" : "↑", "direction"));
    button.onclick = () => {
      order = active ? -order : direction(name);
      sort = name;
      render();
      byId("columns").querySelector("[aria-sort] button").focus({ preventScroll: true });
    };
    cell.append(button);
    header.append(cell);
  }
  byId("columns").replaceChildren(header);
}

function showDetails(row) {
  byId("model-name").textContent = modelLabel(row);
  byId("model-meta").textContent = row.protocol
    ? `${tasks[task]} · ${row.protocol} · ${row.samples} × ${row.candidates_per_sample} · Dataset SHA-256 ${row.dataset_sha256}`
    : `${tasks[task]} · ${sources[controls.edition.value][0]}`;
  byId("model-source").href = row.source || sources[controls.edition.value][1];
  const list = byId("model-scores");
  list.replaceChildren();
  for (const [name, values] of Object.entries(row.metrics)) {
    const line = element("div");
    line.append(element("dt", label(name)), element("dd", values.map(value => value.toFixed(2)).join(" ± ")));
    list.append(line);
  }
  byId("detail").showModal();
  byId("detail").scrollTop = 0;
}

const symbols = [
  ["#2456d8", "M4 15l8-12 8 12-8 6zM4 15h16M12 3v18"],
  ["#7841bc", "M12 3v18M4 7l16 10M4 17 20 7M5 5l-2 7 2 7M19 5l2 7-2 7"],
  ["#087764", "M3 10 12 4l9 6-9 6zM3 15l9 6 9-6"],
  ["#b75b15", "M5 5h9a5 5 0 0 1 0 10H5zM18 19H9a5 5 0 0 1 0-10h9z"],
  ["#ac3c6d", "M4 12a8 8 0 1 1 16 0 8 8 0 1 1-16 0M4 12h16M12 4a13 13 0 0 1 0 16 13 13 0 0 1 0-16"],
];

function icon(model) {
  const index = [...model].reduce((total, letter) => (total * 12 + letter.charCodeAt(0)) >>> 0, 0);
  const [color, path] = symbols[index % symbols.length];
  const holder = element("span", undefined, "icon");
  holder.style.color = color;
  holder.style.backgroundColor = color + "12";
  holder.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
  return holder;
}

function resultRow(row, rank, maximum) {
  const line = element("tr");
  const cell = element("th");
  cell.scope = "row";
  const button = element("button", undefined, "model");
  button.title = `View ${modelLabel(row)} details`;
  if (!isReference(row)) button.append(icon(row.model));
  button.append(element("span", modelLabel(row)));
  button.onclick = () => showDetails(row);
  cell.append(button);
  line.append(element("td", rank), cell);
  for (const name of columns) {
    const [mean, deviation] = row.metrics[name] || [];
    const score = element("td", undefined, name === sort ? "sorted" : "");
    const content = element("div", undefined, "score");
    if (name === sort && mean !== undefined && !isReference(row) && maximum > 0) {
      const bar = element("span", undefined, "bar");
      const fill = element("span");
      fill.style.width = `${Math.abs(mean) / maximum * 100}%`;
      bar.append(fill);
      content.append(bar);
    }
    const value = element("span", mean === undefined ? "—" : mean.toFixed(2));
    if (deviation !== undefined) {
      value.title = `${mean.toFixed(2)} ± ${deviation.toFixed(2)}`;
      if (controls.spread.checked) value.append(element("span", ` ± ${deviation.toFixed(2)}`, "uncertainty"));
    }
    content.append(value);
    score.append(content);
    line.append(score);
  }
  return line;
}

function render() {
  const rows = selectData();
  const search = controls.search.value.trim().toLowerCase();
  const matches = row => modelLabel(row).toLowerCase().includes(search);
  const allModels = rows.filter(row => !isReference(row));
  const references = controls.references.checked ? rows.filter(isReference).filter(matches) : [];
  const value = row => row.metrics[sort]?.[0];
  const ranked = allModels.map(value).filter(score => score !== undefined)
    .sort((left, right) => direction(sort) * (left - right));
  const ranks = new Map();
  ranked.forEach((score, index) => {
    if (!ranks.has(score)) ranks.set(score, index + 1);
  });
  const models = allModels.filter(matches);
  models.sort((left, right) => {
    if (value(left) === undefined || value(right) === undefined) {
      return Number(value(left) === undefined) - Number(value(right) === undefined);
    }
    return order * (value(left) - value(right)) || modelLabel(left).localeCompare(modelLabel(right));
  });
  visible = [...models, ...references];
  renderHeader();
  const maximum = ranked.reduce((largest, score) => Math.max(largest, Math.abs(score)), 0);
  byId("scores").replaceChildren(...models.map(row => resultRow(row, ranks.get(value(row)) ?? "—", maximum)));
  byId("references").replaceChildren(...references.map(row => resultRow(row, "—", 0)));
  for (const button of byId("tasks").children) button.setAttribute("aria-pressed", button.dataset.task === task);
  byId("empty").hidden = visible.length > 0;
  byId("empty-message").textContent = rows.length ? "No matching models in this view." : `No community results for ${tasks[task]} yet.`;
  byId("reset").textContent = rows.length ? "Clear search and show references" : "View paper results";
  byId("csv").disabled = !visible.length;
  byId("count").textContent = `${models.length} ${models.length === 1 ? "model" : "models"} · ${tasks[task]}`;
  const [text, url] = sources[controls.edition.value];
  const link = element("a", `${text} ↗`);
  link.href = url;
  byId("provenance").replaceChildren(link);
  syncLink();
}

function exportCsv() {
  const headers = ["task", "edition", "model", "revision", "source", "dataset_sha256", "samples", "candidates_per_sample"];
  const metrics = columns.flatMap(name => [name, `${name}_sd`]);
  const rows = visible.map(row => [
    row.task, controls.edition.value, row.model, row.revision, row.source || sources[controls.edition.value][1],
    row.dataset_sha256, row.samples, row.candidates_per_sample,
    ...columns.flatMap(name => [row.metrics[name]?.[0], row.metrics[name]?.[1]]),
  ]);
  const csv = [[...headers, ...metrics], ...rows].map(row =>
    row.map(value => `"${String(value ?? "").replaceAll('"', '""')}"`).join(",")).join("\r\n");
  const link = element("a");
  link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  link.download = `pdfbench-${controls.edition.value}-${task}-${controls.group.value}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

let toastTimer;
async function copy(text, message) {
  try {
    await navigator.clipboard.writeText(text);
    byId("toast").textContent = message;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { byId("toast").textContent = ""; }, 2200);
  } catch {
    window.prompt("Copy this text", text);
  }
}

choose(controls.edition, query.get("edition"));
controls.search.value = (query.get("q") || "").slice(0, 100);
controls.references.checked = query.get("refs") === "1";
controls.spread.checked = query.get("spread") === "1";
for (const control of Object.values(controls)) control.addEventListener("input", render);
for (const button of byId("tasks").children) {
  button.onclick = () => { task = button.dataset.task; render(); };
}
byId("reset").onclick = () => {
  if (!records[controls.edition.value].some(row => row.task === task)) controls.edition.value = "paper";
  else controls.references.checked = true;
  controls.search.value = "";
  render();
};
byId("csv").onclick = exportCsv;
byId("share").onclick = () => copy(syncLink(), "View link copied");
byId("copy-citation").onclick = () => copy(byId("bibtex").textContent, "BibTeX copied");
byId("submit").onclick = () => byId("submission").showModal();
render();
