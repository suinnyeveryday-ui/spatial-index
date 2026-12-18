import type { Label } from "@/lib/display/labels";

// 한·영 병기 글자. 위계: 영어 표준 이름(main)이 기준이고, 한국어(sub)는 작고 옅은 산세리프로 한 단계 낮춘다.
// - inline: 칩·한 줄 목록. sub를 옆에 붙인다
// - stack: 축 이름·필터 제목처럼 세로 공간이 있는 곳. sub를 아래 줄에 둔다
export function Bi({ label, stack = false, className = "", subClassName = "" }: {
  label: Label;
  stack?: boolean;
  className?: string;
  subClassName?: string;
}) {
  return (
    <span className={className}>
      <span lang={label.mainLang}>{label.main}</span>
      {label.sub && (
        <span
          lang="ko"
          className={`font-sans font-normal not-italic tracking-normal text-muted ${
            stack ? "block text-[0.8em] leading-snug" : "ml-1.5 text-[0.86em]"
          } ${subClassName}`}
        >
          {label.sub}
        </span>
      )}
    </span>
  );
}
