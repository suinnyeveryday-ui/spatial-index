// 화면에 쓰는 상태 이름과 번호 표기. 서버와 브라우저 양쪽에서 쓴다.

export const COLLECT_LABELS = { complete: "Complete", partial: "Partial", link_only: "Link Only" } as const;

export const ANALYSIS_LABELS = {
  pending: "Pending",
  indexed: "Indexed",
  metadata_only: "Metadata Only",
  not_analyzed: "Not Analyzed",
  needs_review: "Needs Review",
} as const;

export const REVIEW_LABELS = { unreviewed: "Unreviewed", reviewed: "Reviewed" } as const;

/** 레퍼런스 고유 번호 표기: No. 007 */
export const refNo = (id: number) => `No. ${String(id).padStart(3, "0")}`;
