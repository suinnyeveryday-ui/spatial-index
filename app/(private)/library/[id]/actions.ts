"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { processQueue } from "@/lib/analysis/queue";
import { isLoggedIn } from "@/lib/auth/session";
import * as detail from "@/lib/references/detail";
import type { EditResult } from "@/lib/references/detail";

// 상세 화면의 수정 기능 (PLAN 10번). 모든 Server Action은 로그인을 다시 확인하고, 값은 서버에서 다시 검사한다.
// 모든 입력은 선택 사항이다. 비워 두고 저장해도 된다 (PRD 3번).

export type FormState = EditResult | null;

async function guard(form: FormData): Promise<number | EditResult> {
  if (!(await isLoggedIn())) return { ok: false, message: "로그인이 필요합니다." };
  const id = Number(form.get("id"));
  if (!Number.isInteger(id) || id <= 0) return { ok: false, message: "잘못된 요청입니다." };
  return id;
}

async function run(form: FormData, fn: (id: number) => Promise<EditResult>): Promise<FormState> {
  const id = await guard(form);
  if (typeof id !== "number") return id;
  const result = await fn(id);
  if (result.ok) refresh();
  return result;
}

const text = (form: FormData, key: string) => String(form.get(key) ?? "");

export async function saveInfo(p: FormState, f: FormData) {
  return run(f, (id) => detail.updateInfo(id, f));
}
export async function saveNotes(p: FormState, f: FormData) {
  return run(f, (id) => detail.updateNotes(id, f));
}
export async function saveTypes(p: FormState, f: FormData) {
  return run(f, (id) => detail.setTypes(id, text(f, "primary"), f.getAll("secondary").map(String)));
}
export async function addTag(p: FormState, f: FormData) {
  return run(f, (id) => detail.addTag(id, text(f, "tagId")));
}
export async function removeTag(p: FormState, f: FormData) {
  return run(f, (id) => detail.removeTag(id, text(f, "tagId")));
}
export async function addDescriptive(p: FormState, f: FormData) {
  return run(f, (id) => detail.addDescriptive(id, text(f, "phrase"), text(f, "translation")));
}
export async function saveDescriptiveTranslation(p: FormState, f: FormData) {
  return run(f, (id) => detail.setDescriptiveTranslation(id, text(f, "normalized"), text(f, "translation")));
}
export async function removeDescriptive(p: FormState, f: FormData) {
  return run(f, (id) => detail.removeDescriptive(id, text(f, "normalized")));
}
export async function toggleReviewed(p: FormState, f: FormData) {
  return run(f, (id) => detail.setReviewed(id, text(f, "reviewed") === "1"));
}
/** Analyze Now / 재분석: 줄에 세운 뒤 응답을 보내고 바로 처리를 시작한다 */
export async function analyze(p: FormState, f: FormData) {
  return run(f, async (id) => {
    const r = await detail.requestAnalysis(id);
    if (r.ok) after(() => processQueue());
    return r;
  });
}

export async function removeReference(_prev: FormState, form: FormData): Promise<FormState> {
  const id = await guard(form);
  if (typeof id !== "number") return id;
  if (text(form, "confirm") !== "delete") return { ok: false, message: "삭제를 한 번 더 확인해 주세요." };
  await detail.deleteReference(id);
  refresh();
  redirect(`/library?deleted=${id}`);
}
