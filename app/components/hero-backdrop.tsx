import Image from "next/image";

// 시안 히어로 영역의 배경: 흐릿한 흑백 사진과 얇은 십자 표시, 가는 세로선.
export function HeroBackdrop() {
  const marks = [
    "left-[24%] top-[18%]",
    "left-[76%] top-[18%]",
    "left-[24%] top-[74%]",
    "left-[76%] top-[74%]",
  ];
  return (
    <>
      <Image src="/brand/bg.jpg" alt="" fill priority sizes="100vw" className="-z-10 object-cover" />
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 hidden md:block">
        {marks.map((pos) => (
          <span key={pos} className={`absolute ${pos} size-6 -translate-x-1/2 -translate-y-1/2`}>
            <span className="absolute left-1/2 top-0 h-full w-px bg-white/70" />
            <span className="absolute left-0 top-1/2 h-px w-full bg-white/70" />
          </span>
        ))}
        <span className="absolute left-[24%] top-[18%] h-[56%] w-px bg-white/30" />
        <span className="absolute left-[76%] top-[18%] h-[56%] w-px bg-white/30" />
      </div>
    </>
  );
}
