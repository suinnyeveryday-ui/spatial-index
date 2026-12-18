// TAXONOMY.md를 읽어 분류 체계(층위·속성·축·태그·유형별 적용 범위·감각 프로필)를 데이터로 바꾼다.
// 문서가 기준이고 코드는 문서를 따른다. 손으로 옮겨 적다 생기는 실수를 막기 위해 표를 직접 읽는다.
// 이 파일은 Node 스크립트(scripts/taxonomy.mjs)와 테스트에서 함께 쓰므로 순수 자바스크립트로 둔다.

export const REFERENCE_TYPES = ["space", "material", "graphic", "object", "archive", "concept"];
const LAYERS = ["physical", "perceptual", "experiential", "contextual"];
const APPLICABILITY = { "●": "always", "○": "if_visible", "–": "none", "-": "none" };

/** 태그 ID 조각: 영어 소문자와 밑줄만 쓴다. (TAXONOMY.md 2.2장) */
export function slug(name) {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function cells(line) {
  return line
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((c) => c.trim());
}

// 괄호 밖에 있는 구분자로만 나눈다. ("Mid-century (1945–1970, 미드센추리)" 안의 쉼표는 나누지 않는다)
function splitTopLevel(text, sep) {
  const parts = [];
  let depth = 0;
  let cur = "";
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (depth === 0 && text.startsWith(sep, i)) {
      parts.push(cur);
      cur = "";
      i += sep.length - 1;
      continue;
    }
    cur += ch;
  }
  parts.push(cur);
  return parts.map((p) => p.trim()).filter(Boolean);
}

// "Diffused (확산광)" → { name, labelKo, synonymsKo }
function parseLabel(text) {
  const m = text.match(/^(.*?)\s*\(([^()]*)\)\s*$/);
  if (!m) return { name: text.trim(), labelKo: null, synonymsKo: [] };
  const labelKo = m[2].trim();
  return {
    name: m[1].trim(),
    labelKo,
    // 한국어 검색어: 괄호 안을 쉼표로 나누고, 숫자만 있는 연도 범위는 뺀다
    synonymsKo: labelKo.split(",").map((s) => s.trim()).filter((s) => s && !/^[\d–\-\s]+$/.test(s)),
  };
}

function parseEvidence(text) {
  const found = ["Visual", "Interpretive", "Metadata"]
    .map((e) => ({ e, i: text.indexOf(e) }))
    .filter((x) => x.i >= 0)
    .sort((a, b) => a.i - b.i)
    .map((x) => x.e.toLowerCase());
  if (found.length === 0) throw new Error(`근거를 읽을 수 없습니다: ${text}`);
  return found; // 첫 번째가 기본 근거
}

function parseSelection(text) {
  if (text.startsWith("단일")) return { selection: "single", maxCount: 1 };
  const m = text.match(/복수\s*\((\d+)\)/);
  if (!m) throw new Error(`선택 규칙을 읽을 수 없습니다: ${text}`);
  return { selection: "multi", maxCount: Number(m[1]) };
}

/**
 * @param {string} markdown TAXONOMY.md 전체 내용
 */
export function parseTaxonomy(markdown) {
  const version = markdown.match(/\*\*버전\*\*:\s*(v[\d.]+)/)?.[1];
  if (!version) throw new Error("TAXONOMY.md에서 버전을 찾지 못했습니다.");

  const layers = LAYERS.map((id, i) => ({ id, name: id[0].toUpperCase() + id.slice(1), sort: i }));
  const attributes = [];
  const axes = [];
  const tags = [];
  const applicability = [];
  const sensoryDimensions = [];
  const koNames = { 층위: new Map(), 속성: new Map(), 축: new Map() }; // 2.4 한·영 표시명

  let section = ""; // "4", "5", "6", "10" 등 "## N." 번호
  let subsection = ""; // "### 5.1 Physical" 같은 소제목
  let layer = null;
  let attrName = null;
  let lastAttr = null; // 표에서 속성 칸이 비면 위 행의 속성을 이어 쓴다
  let lastType = null;
  let lastLayerCell = null;

  const attrById = new Map();
  function ensureAttribute({ layerId, name, scope, refType }) {
    const id = scope === "type" ? `${refType}.${slug(name)}` : `${layerId}.${slug(name)}`;
    if (!attrById.has(id)) {
      const attr = { id, layerId, name, scope, refType: refType ?? null, sort: attributes.length };
      attributes.push(attr);
      attrById.set(id, attr);
    }
    return attrById.get(id);
  }

  function addAxis(attr, axisName, evidence, selectionText, tagsCell) {
    const id = `${attr.id}.${slug(axisName)}`;
    if (axes.some((a) => a.id === id)) throw new Error(`축 ID가 겹칩니다: ${id}`);
    const { selection, maxCount } = parseSelection(selectionText);
    const axis = { id, attributeId: attr.id, name: axisName, evidence, selection, maxCount, hasMixTag: false, sort: axes.length };
    axes.push(axis);

    for (const item of splitTopLevel(tagsCell, " · ")) {
      const [parentText, childText] = item.split(/\s*→\s*/);
      const parent = parseLabel(parentText);
      const parentId = `${id}.${slug(parent.name)}`;
      tags.push({ id: parentId, axisId: id, parentId: null, ...parent, evidence, sort: tags.length });
      if (parent.labelKo?.includes("혼합")) axis.hasMixTag = true;
      if (childText) {
        for (const childItem of splitTopLevel(childText, ", ")) {
          const child = parseLabel(childItem);
          tags.push({ id: `${parentId}.${slug(child.name)}`, axisId: id, parentId, ...child, evidence, sort: tags.length });
        }
      }
    }
  }

  for (const raw of markdown.split("\n")) {
    const line = raw.trim();
    const h2 = line.match(/^## (\d+)\./);
    if (h2) {
      section = h2[1];
      subsection = "";
      continue;
    }
    const h3 = line.match(/^### ([\d.]+)\s*(\S*)/);
    if (h3) {
      subsection = h3[1];
      layer = LAYERS.includes(h3[2].toLowerCase()) ? h3[2].toLowerCase() : layer;
      attrName = null;
      continue;
    }
    const h4 = line.match(/^#### (.+)$/);
    if (h4) {
      attrName = h4[1].trim();
      continue;
    }
    if (!line.startsWith("|") || /^\|[\s:|-]+\|$/.test(line)) continue;
    const c = cells(line);

    // 2.4: 층위·속성·축의 한국어 표시명
    if (section === "2" && subsection === "2.4" && c.length === 3 && koNames[c[0]]) {
      koNames[c[0]].set(c[1], c[2]);
      continue;
    }

    // 4장: 유형별 적용 범위
    if (section === "4" && c.length === 8 && c[1] !== "속성") {
      if (c[0]) lastLayerCell = c[0].toLowerCase();
      const attr = ensureAttribute({ layerId: lastLayerCell, name: c[1], scope: "common" });
      REFERENCE_TYPES.forEach((t, i) => {
        const level = APPLICABILITY[c[i + 2]];
        if (!level) throw new Error(`적용 범위 기호를 읽을 수 없습니다: ${c[i + 2]}`);
        applicability.push({ attributeId: attr.id, refType: t, level });
      });
      continue;
    }

    // 5장: 공통 속성 (5.3 Experiential은 표 모양이 다르다)
    if (section === "5" && c[0] !== "하위 분류 축" && c[0] !== "속성") {
      if (subsection === "5.3") {
        if (c[0]) lastAttr = c[0];
        const attr = ensureAttribute({ layerId: "experiential", name: lastAttr, scope: "common" });
        addAxis(attr, c[1], ["interpretive"], c[2], c[3]);
      } else if (attrName && c.length === 4) {
        const attr = ensureAttribute({ layerId: layer, name: attrName, scope: "common" });
        addAxis(attr, c[0], parseEvidence(c[1]), c[2], c[3]);
      }
      continue;
    }

    // 6장: 유형별 추가 속성
    if (section === "6" && c.length === 6 && c[0] !== "유형") {
      if (c[0]) lastType = c[0].replace(/\*/g, "").trim().toLowerCase();
      if (c[1]) {
        const m = c[1].match(/^(.*?)\s*\((\w+)\)$/);
        if (!m) throw new Error(`유형별 속성을 읽을 수 없습니다: ${c[1]}`);
        lastAttr = ensureAttribute({ layerId: m[2].toLowerCase(), name: m[1], scope: "type", refType: lastType });
        applicability.push({ attributeId: lastAttr.id, refType: lastType, level: "always" });
      }
      addAxis(lastAttr, c[2], parseEvidence(c[3]), c[4], c[5]);
      continue;
    }

    // 10.2: 단계형 감각 프로필 판단 기준
    if (section === "10" && subsection === "10.2" && c.length === 6 && c[0] !== "속성") {
      const name = c[0].replace(/\*/g, "").trim();
      sensoryDimensions.push({ id: slug(name), name, criteria: c.slice(1), sort: sensoryDimensions.length });
    }
  }

  // 한국어 표시명이 빠진 층위·속성·축이 있으면 문서를 고치도록 멈춘다
  const withKo = (list, kind) =>
    list.map((x) => {
      const labelKo = koNames[kind].get(x.name);
      if (!labelKo) throw new Error(`2.4장에 ${kind} 한국어 표시명이 없습니다: ${x.name}`);
      return { ...x, labelKo };
    });
  layers.splice(0, layers.length, ...withKo(layers, "층위"));
  attributes.splice(0, attributes.length, ...withKo(attributes, "속성"));
  axes.splice(0, axes.length, ...withKo(axes, "축"));

  const ids = new Set();
  for (const t of tags) {
    if (ids.has(t.id)) throw new Error(`태그 ID가 겹칩니다: ${t.id}`);
    ids.add(t.id);
  }

  return { version, layers, attributes, axes, tags, applicability, sensoryDimensions };
}

/** 층위·속성별 개수 요약. 점검 명령과 점검 화면에서 쓴다. */
export function summarize(taxonomy) {
  const axisAttr = new Map(taxonomy.axes.map((a) => [a.id, a.attributeId]));
  const attrLayer = new Map(taxonomy.attributes.map((a) => [a.id, a.layerId]));
  const byLayer = Object.fromEntries(taxonomy.layers.map((l) => [l.id, 0]));
  const byAttribute = Object.fromEntries(taxonomy.attributes.map((a) => [a.id, 0]));
  for (const t of taxonomy.tags) {
    const attr = axisAttr.get(t.axisId);
    byAttribute[attr]++;
    byLayer[attrLayer.get(attr)]++;
  }
  return {
    version: taxonomy.version,
    layers: taxonomy.layers.length,
    attributes: taxonomy.attributes.length,
    axes: taxonomy.axes.length,
    tags: taxonomy.tags.filter((t) => !t.parentId).length,
    subTags: taxonomy.tags.filter((t) => t.parentId).length,
    byLayer,
    byAttribute,
  };
}
