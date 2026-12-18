// 화면 장식용 카드 목록. AE/static 시안 이미지(public/brand/cards)를 인덱스 번호와 함께 쓴다.
// 실제 레퍼런스 데이터가 아니라 로그인 화면과 빈 화면을 꾸미는 견본이다.
export type IndexCardData = { no: number; src: string; title: string; note: string; position?: string };

export const INDEX_CARDS: IndexCardData[] = [
  { no: 1, src: "/brand/cards/01.jpg", title: "Translucent Sheets", note: "Layered paper, soft light" },
  { no: 2, src: "/brand/cards/02.jpg", title: "Plan & Green", note: "Floor plan with a living line" },
  { no: 3, src: "/brand/cards/03.jpg", title: "Botanical", note: "Allium in green glass" },
  { no: 4, src: "/brand/cards/04.jpg", title: "Toolkit", note: "Measure, cut, record" },
  { no: 5, src: "/brand/cards/05.jpg", title: "Blur Study", note: "Motion in grey" },
  { no: 6, src: "/brand/cards/06.jpg", title: "Liquid Chrome", note: "Reflection and curve", position: "50% 80%" },
  { no: 7, src: "/brand/cards/07.jpg", title: "Curved Counter", note: "Warm wall, cool glass" },
  { no: 8, src: "/brand/cards/08.jpg", title: "Manifesto", note: "Form follows meaning, function, and time" },
  { no: 9, src: "/brand/cards/09.jpg", title: "Lounge", note: "White seating, blue vase" },
];

export const pad = (n: number) => String(n).padStart(2, "0");
