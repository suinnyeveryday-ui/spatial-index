// parse-taxonomy.mjs의 타입 선언. 앱 코드와 테스트가 같은 모양을 쓰도록 한다.
export type RefType = "space" | "material" | "graphic" | "object" | "archive" | "concept";
export type Evidence = "visual" | "interpretive" | "metadata";

export type Layer = { id: string; name: string; labelKo: string; sort: number };
export type Attribute = { id: string; layerId: string; name: string; labelKo: string; scope: "common" | "type"; refType: RefType | null; sort: number };
export type Axis = {
  id: string;
  attributeId: string;
  name: string;
  labelKo: string;
  evidence: Evidence[];
  selection: "single" | "multi";
  maxCount: number;
  hasMixTag: boolean;
  sort: number;
};
export type Tag = {
  id: string;
  axisId: string;
  parentId: string | null;
  name: string;
  labelKo: string | null;
  synonymsKo: string[];
  evidence: Evidence[];
  sort: number;
};
export type Taxonomy = {
  version: string;
  layers: Layer[];
  attributes: Attribute[];
  axes: Axis[];
  tags: Tag[];
  applicability: { attributeId: string; refType: RefType; level: "always" | "if_visible" | "none" }[];
  sensoryDimensions: { id: string; name: string; criteria: string[]; sort: number }[];
};
export type Summary = {
  version: string;
  layers: number;
  attributes: number;
  axes: number;
  tags: number;
  subTags: number;
  byLayer: Record<string, number>;
  byAttribute: Record<string, number>;
};

export const REFERENCE_TYPES: RefType[];
export function slug(name: string): string;
export function parseTaxonomy(markdown: string): Taxonomy;
export function summarize(taxonomy: Taxonomy): Summary;
