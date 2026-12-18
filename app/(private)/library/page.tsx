import type { Metadata } from "next";

export const metadata: Metadata = { title: "Library · Spatial Index" };

// 라이브러리 화면의 빈 틀. 왼쪽 필터 + 오른쪽 이미지 격자는 PLAN 7번에서 채운다.
export default function LibraryPage() {
  return (
    <main className="flex flex-1 flex-col px-6 py-12 sm:px-10 lg:px-24">
      <p className="caption mb-4">Library</p>
      <h1 className="text-3xl leading-tight sm:text-4xl">
        <span className="font-light">나의 </span>
        <span className="font-bold">레퍼런스 라이브러리</span>
      </h1>
      <div className="mt-10 h-px w-40 bg-foreground" />

      <section className="mt-16 grid flex-1 gap-10 md:grid-cols-[200px_1fr]">
        <aside className="hidden md:block" aria-label="필터">
          <p className="caption mb-4">Filter</p>
          <div className="space-y-3">
            {["Type", "Light", "Material", "Status"].map((name) => (
              <p key={name} className="border-b border-line pb-2 text-sm text-muted">
                {name}
              </p>
            ))}
          </div>
        </aside>
        <div className="flex min-h-80 flex-col items-start justify-center bg-surface p-10">
          <p className="caption mb-3">Empty</p>
          <p className="text-lg font-bold">아직 저장된 레퍼런스가 없습니다.</p>
          <p className="mt-2 text-sm text-muted">URL로 레퍼런스를 모으는 기능은 다음 단계에서 열립니다.</p>
        </div>
      </section>
    </main>
  );
}
