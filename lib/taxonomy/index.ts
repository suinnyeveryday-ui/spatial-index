// 앱 코드가 쓰는 분류 체계. TAXONOMY.md에서 만든 taxonomy.json을 읽는다. (npm run taxonomy:build)
import data from "./taxonomy.json";
import type { RefType, Taxonomy } from "./parse-taxonomy.mjs";

export type { Attribute, Axis, Evidence, Layer, RefType, Tag, Taxonomy } from "./parse-taxonomy.mjs";

export const TAXONOMY = data as Taxonomy;

export const REFERENCE_TYPE_LABELS: Record<RefType, string> = {
  space: "Space",
  material: "Material",
  graphic: "Graphic",
  object: "Object",
  archive: "Archive",
  concept: "Concept",
};
