// 인덱스 수첩의 종이 한 장. 옅은 바탕 위에 흰 종이를 놓고, 양쪽 여백 칸에 세로 글씨를 둔다.
export function Sheet({
  left,
  right,
  children,
}: {
  left: [string, string];
  right?: [string, string];
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-1 p-0 sm:p-5 lg:h-screen lg:p-8">
      <div className="flex w-full flex-1 overflow-hidden bg-paper shadow-[0_30px_60px_-40px_rgba(0,0,0,0.35)]">
        <Rail top={left[0]} bottom={left[1]} side="left" />
        <div className="flex min-h-0 min-w-0 flex-1 flex-col lg:overflow-y-auto">{children}</div>
        {right && <Rail top={right[0]} bottom={right[1]} side="right" />}
      </div>
    </div>
  );
}

function Rail({ top, bottom, side }: { top: string; bottom: string; side: "left" | "right" }) {
  return (
    <aside
      aria-hidden
      className={`hidden w-16 shrink-0 flex-col items-center justify-between py-10 lg:flex ${side === "left" ? "border-r" : "border-l"} border-line`}
    >
      <span className="note vertical text-foreground">{top}</span>
      <span className="my-6 w-px flex-1 bg-line" />
      <span className="note vertical">{bottom}</span>
    </aside>
  );
}
