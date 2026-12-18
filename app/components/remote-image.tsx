"use client";

import { useState } from "react";

// 외부 원본 이미지를 주소 그대로 보여 준다 (PRD 8번: 원본 URL 참조가 기본).
// 불러오지 못하면 레퍼런스는 그대로 두고 "원본 이미지 접근 불가"만 표시한다.
export function RemoteImage({ src, alt, className = "", fit = "cover", eager = false }: { src: string; alt: string; className?: string; fit?: "cover" | "contain"; eager?: boolean }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span className="absolute inset-0 grid place-items-center bg-surface px-4 text-center">
        <span className="note">원본 이미지 접근 불가</span>
      </span>
    );
  }
  return (
    // next/image는 임의의 외부 주소를 서버에서 다시 받으므로 쓰지 않는다
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`absolute inset-0 size-full ${fit === "contain" ? "object-contain" : "object-cover"} ${className}`}
    />
  );
}
