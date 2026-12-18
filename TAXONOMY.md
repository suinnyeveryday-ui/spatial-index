# Spatial Index 분류 체계 (TAXONOMY)

> **Collect spaces. Decode aesthetics.**

- **작성자**: 윤수인 (Suin Yoon) | AE/static
- **작성일**: 2026-12-18
- **버전**: v0.1
- **상태**: 확정 — 개발 착수 전 최종본 (실제 레퍼런스로 검증하기 전의 첫 버전. 데이터가 쌓이면서 수정·확장한다)
- **관련 문서**: [PRD.md](PRD.md) — 「5. 주요 기능」 Must 2, 「6. 범위와 비범위」 Standard Tags 분류 체계, 「8. 기술 스택」 데이터 구조 / [DECISIONS.md](DECISIONS.md) — 분류 체계 관련 결정 (D-060~)

---

## 1. 목적과 설계 원칙

이 문서는 Spatial Index가 레퍼런스를 분류하고 검색하는 기준인 **Standard Tags 분류 체계**와, 향후 공간진단 서비스와 연계할 **단계형 감각 프로필**을 정의한다.

1. **물리적·감각적 속성 중심**: "미니멀", "재패니즈" 같은 정형화된 스타일보다, 공간이 무엇으로 만들어졌고 어떻게 인식되는지를 먼저 분류한다. 스타일은 가장 낮은 우선순위로 둔다.
2. **공통 속성과 유형별 속성의 구분**: 모든 유형에 쓸 수 있는 공통 속성과, 특정 유형에서만 의미 있는 세부 속성을 나눈다. 공통 속성도 각 유형에서 의미 있는 것만 분석한다.
3. **한 분류 축에는 한 가지 판단 기준만**: 성격이 다른 판단 기준(예: 빛의 분포와 밝기)을 같은 분류 축에 섞지 않는다.
4. **보이는 것과 확인된 것의 구분**: 이미지에서 관찰되는 특성과, 출처 정보로만 확인할 수 있는 사실(소재명, 구조 방식, 마감 공법, 공간 용도 등)을 다른 태그로 다룬다.
5. **영어 표준 태그와 한국어 검색어**: 태그의 표준 이름은 영어로 하고, 한국어 동의어로도 검색되게 한다.
6. **바꿔도 깨지지 않는 구조**: 태그를 추가·변경·통합해도 기존 레퍼런스와의 연결이 유지된다.
7. **공간진단 서비스와의 연계 확장성**: 범주형 태그와 별도로, 1~5점 단계형 감각 프로필을 담을 수 있게 설계한다.
8. **한 개념에는 한 태그만**: 의미가 같거나 비슷한 태그를 따로 만들지 않는다. 다른 표현은 동의어로 연결한다.
9. **버전으로 관리한다**: 이 문서는 v0.1이며, 실제 레퍼런스로 검증한 결과와 쌓이는 데이터에 따라 태그 목록과 규칙을 고쳐 나간다. (13장 참고)

---

## 2. 계층 구조

분류 체계는 다섯 단계로 이루어진다.

```
Layer (층위)            Perceptual
 └ Attribute (속성)       └ Light
    └ Sub-attribute (축)     └ Distribution
       └ Tag (태그)             └ Pooled
          └ Sub-tag (하위 태그)    └ Spotlight pools
```

| 단계 | 역할 | 예시 |
|---|---|---|
| Layer | 공간을 분석하는 큰 관점 4가지 | Physical, Perceptual, Experiential, Contextual |
| Attribute | 층위 안의 분석 대상 | Light, Colour, Material |
| Sub-attribute | 속성 안의 **단일한 판단 기준** | Light → Distribution / Delivery / Brightness / Pattern |
| Tag | 검색과 필터링에 쓰는 표준 값 | Diffused, Low saturation, Honed |
| Sub-tag | 태그의 세부 값 (선택) | Stone → Marble, Travertine |

- 레퍼런스에는 **Tag 또는 Sub-tag**가 붙는다. Layer, Attribute, Sub-attribute는 태그를 묶는 틀이다.
- 상위 태그로 검색하면 하위 태그가 붙은 레퍼런스도 함께 검색된다. (예: Stone → Marble, Travertine 포함)
- 하위 분류 축이 따로 필요 없는 속성은 축을 하나만 둔다.

### 2.1 4개 층위

| 층위 | 핵심 질문 | 공통 속성 |
|---|---|---|
| **Physical** | 무엇으로 어떻게 만들어졌는가? | Material, Finish, Structure, Form |
| **Perceptual** | 시각적으로 어떻게 인식되는가? | Light, Colour, Density, Texture, Contrast |
| **Experiential** | 어떤 경험과 인상을 주는가? | Atmosphere, Intimacy, Openness, Spatial Tension |
| **Contextual** | 어떤 배경과 맥락을 가지고 있는가? | Program, Period, Style, Region, Design Context |

### 2.2 안정적인 ID

층위, 속성, 하위 분류 축, 태그, 하위 태그는 모두 **한 번 정하면 바뀌지 않는 ID**를 가진다. 레퍼런스와 태그는 이름이 아니라 이 ID로 연결된다.

- **형식**: 처음 만들 때의 위치를 영어 소문자와 밑줄(`_`)로 이어 쓴다. 단계 사이는 마침표(`.`)로 구분한다.

| 대상 | ID 예시 |
|---|---|
| 층위 | `perceptual` |
| 속성 | `perceptual.light` |
| 하위 분류 축 | `perceptual.light.delivery` |
| 태그 | `perceptual.light.delivery.diffused` |
| 하위 태그 | `physical.material.material_family.stone.marble` |
| 유형별 태그 | `space.spatial_configuration.plan_type.open_plan` |

- **불변**: 태그 이름을 바꾸거나 다른 축으로 옮겨도 ID는 그대로 둔다. ID가 위치를 설명하지 않게 되더라도 바꾸지 않는다.
- **재사용 금지**: 사용 중단되거나 통합된 태그의 ID를 다른 태그에 다시 쓰지 않는다.
- 이 문서의 모든 태그는 위 형식에 따라 표 안의 위치로 ID가 정해진다. 구현 시 이 ID 그대로 데이터베이스에 등록한다.

### 2.3 중복과 유사 태그 방지

- **한 개념에는 한 태그만 둔다.** 새 태그를 만들기 전에 같은 축의 기존 태그와 동의어 목록을 확인하고, 같은 뜻이면 새 태그 대신 동의어로 추가한다. (예: "Indirect lighting"은 *Indirect*의 동의어)
- **한 축 안에서 의미가 겹치지 않게 한다.** 겹치는 두 태그가 발견되면 하나로 통합하고, 나머지는 "통합" 상태로 바꾼다.
- **AI는 Standard Tags를 새로 만들지 않는다.** 목록에 없는 특징은 Descriptive Tags로만 표현한다.
- **Descriptive Tags도 중복을 막는다.** 대소문자, 단수·복수, 띄어쓰기를 맞춘 뒤 비교해 같은 레퍼런스에 같은 문구를 두 번 붙이지 않는다. Standard Tag나 그 동의어와 같은 뜻의 문구는 Descriptive Tag로 만들지 않는다.


### 2.4 한·영 표시명과 검색어

- **기준은 영어 이름과 ID다.** 한국어는 표시명과 검색어로만 붙고, ID와 영어 표준 이름은 바뀌지 않는다.
- **태그**: 5·6장 표의 괄호 안이 한국어 표시명이다. 쉼표로 나뉜 말은 모두 한국어 검색어(동의어)로 쓴다.
- **층위·속성·하위 분류 축**: 아래 표의 한국어 표시명을 쓴다. 같은 영어 이름이 속성과 축에 함께 있으면 구분 칸으로 나눈다.
- **표시 방식**: 앱 설정에서 English / 한국어 / 한·영 병기 중 고른다. 기본은 한·영 병기다. 병기할 때는 영어를 위에, 한국어를 작고 옅게 아래나 옆에 둔다.
- **검색**: 영어 이름, 한국어 표시명, 한국어 검색어 중 무엇으로 찾아도 같은 태그 ID로 연결된다. (9장 4번)
- **Descriptive Tags**: 문구 하나에 원문과 번역(영어 ↔ 한국어)을 함께 저장한다. 번역을 다른 태그로 따로 등록하지 않으며, 원문이든 번역이든 같은 태그로 검색된다.

| 구분 | 영어 이름 | 한국어 표시명 |
|---|---|---|
| 층위 | Physical | 물리 |
| 층위 | Perceptual | 지각 |
| 층위 | Experiential | 경험 |
| 층위 | Contextual | 맥락 |
| 속성 | Material | 재료 |
| 속성 | Finish | 마감 |
| 속성 | Structure | 구조 |
| 속성 | Form | 형태 |
| 속성 | Light | 빛 |
| 속성 | Colour | 색 |
| 속성 | Density | 밀도 |
| 속성 | Texture | 질감 |
| 속성 | Contrast | 대비 |
| 속성 | Atmosphere | 분위기 |
| 속성 | Intimacy | 친밀감 |
| 속성 | Openness | 개방감 |
| 속성 | Spatial Tension | 공간 긴장감 |
| 속성 | Program | 용도 |
| 속성 | Period | 시대 |
| 속성 | Style | 양식 |
| 속성 | Region | 지역 |
| 속성 | Design Context | 디자인 맥락 |
| 속성 | Spatial Configuration | 공간 구성 |
| 속성 | Threshold | 경계·전이 |
| 속성 | Pattern | 패턴 |
| 속성 | Format | 규격 |
| 속성 | Typography | 타이포그래피 |
| 속성 | Composition | 구성 |
| 속성 | Medium | 매체 |
| 속성 | Object Category | 오브제 분류 |
| 속성 | Construction | 제작 방식 |
| 속성 | Document | 기록 자료 |
| 속성 | Abstract Quality | 추상적 특성 |
| 속성 | Source Medium | 원천 매체 |
| 축 | Material Appearance | 재료 외관 |
| 축 | Material Family | 재료 계열 |
| 축 | Surface Sheen | 표면 광택 |
| 축 | Surface Condition | 표면 상태 |
| 축 | Finish Process | 마감 공법 |
| 축 | Structural Expression | 구조 표현 |
| 축 | Ceiling Form | 천장 형태 |
| 축 | Structural System | 구조 방식 |
| 축 | Form Language | 형태 언어 |
| 축 | Massing | 매스 |
| 축 | Edge & Profile | 모서리·윤곽 |
| 축 | Geometric Motif | 기하 모티프 |
| 축 | Source | 광원 |
| 축 | Distribution | 빛 분포 |
| 축 | Delivery | 조사 방식 |
| 축 | Brightness | 밝기 |
| 축 | Pattern | 빛 무늬 |
| 축 | Hue | 색상 |
| 축 | Saturation | 채도 |
| 축 | Temperature | 색온도 |
| 축 | Value | 명도 |
| 축 | Palette Strategy | 배색 방식 |
| 축 | Visual Density | 시각 밀도 |
| 축 | Arrangement | 배치 |
| 축 | Repetition | 반복 |
| 축 | Surface Texture | 표면 질감 |
| 축 | Texture Scale | 질감 스케일 |
| 축 | Texture Variety | 질감 다양성 |
| 축 | Contrast Type | 대비 종류 |
| 축 | Contrast Level | 대비 정도 |
| 축 | Mood | 무드 |
| 축 | Human Scale | 인체 척도 |
| 축 | Spatial Enclosure | 위요감 |
| 축 | View Relation | 시야 관계 |
| 축 | Spatial Dynamic | 공간 역학 |
| 축 | Use Cues | 사용 단서 |
| 축 | Program | 용도 |
| 축 | Period | 시대 |
| 축 | Style | 양식 |
| 축 | Region | 지역 |
| 축 | Project Type | 프로젝트 유형 |
| 축 | Plan Type | 평면 유형 |
| 축 | Section Type | 단면 유형 |
| 축 | Threshold Type | 전이 유형 |
| 축 | Natural Pattern | 자연 무늬 |
| 축 | Applied Pattern | 적용 패턴 |
| 축 | Module | 모듈 |
| 축 | Typeface Class | 서체 분류 |
| 축 | Layout | 레이아웃 |
| 축 | Format | 형식 |
| 축 | Print Technique | 인쇄 기법 |
| 축 | Category | 분류 |
| 축 | Visible Joinery | 접합부 노출 |
| 축 | Joinery Technique | 접합 기법 |
| 축 | Document Type | 자료 종류 |
| 축 | Reproduction | 재현 방식 |
| 축 | Quality | 특성 |
| 축 | Medium | 매체 |

---

## 3. 확인 근거 (Evidence)

모든 태그에는 "어떻게 확인할 수 있는가"를 나타내는 확인 근거가 있다.

| 근거 | 뜻 | AI 처리 | 화면 표시 |
|---|---|---|---|
| **Visual** | 이미지만 보고 객관적으로 확인할 수 있다 | AI가 자동 태깅 | Visual Tags |
| **Interpretive** | 이미지에서 해석하지만 보는 사람마다 다를 수 있다 | AI가 제안하되 개수를 제한 | Interpretive Tags (AI 해석) |
| **Metadata** | 출처 정보(페이지 본문, 캡션, 메타데이터)로만 확인할 수 있다 | 출처에 명시된 경우에만 태깅. 이미지로 추측하지 않는다 | Metadata Tags (출처 확인) |

### 관찰된 특성과 확인된 사실의 분리

같은 속성 안에서도 **관찰(Visual)** 과 **확인(Metadata)** 을 다른 하위 분류 축으로 나눈다.

| 속성 | 관찰 (Visual) | 확인 (Metadata) |
|---|---|---|
| Material | Material Appearance: *Metal-like* | Material Family: *Stainless steel* |
| Finish | Surface Sheen: *Matte-looking* | Finish Process: *Honed*, *Sandblasted* |
| Structure | Structural Expression: *Exposed beams* | Structural System: *Timber frame* |
| Program | Use Cues: *Counter/Bar visible* | Program: *Restaurant* |

- AI는 관찰 태그를 근거로 확인 태그를 만들지 않는다. "금속처럼 보인다"는 이유로 *Stainless steel*을 붙이지 않는다.
- 확인 태그는 출처에서 그 근거가 된 문구나 필드를 함께 기록한다.

### 태그별 근거

- 확인 근거는 **태그 단위**로 정의한다. 같은 속성이나 축 안에서도 태그마다 근거가 다를 수 있다.
- 일부 태그는 여러 근거를 허용한다. (예: Program 태그는 Metadata가 기본이고, Interpretive도 허용)
- 레퍼런스에 태그를 붙일 때는 **실제로 쓰인 근거**를 연결 정보에 함께 기록한다. 같은 *Restaurant* 태그라도 출처에서 확인한 것인지, AI가 해석한 것인지 구분된다.

### 이미지가 없는 자료

수집 상태가 Link Only인 자료(이미지 추출 실패, 로그인이 필요한 페이지, PDF·영상 링크 등)는 제목, 설명, 출처 정보만으로 제한적으로 분석한다. (PRD 「5. 주요 기능」 Must 2)

- **만드는 것**: Primary/Secondary Type, Metadata 근거 태그, Credits
- **만들지 않는 것**: Visual 태그, Interpretive 태그(Experiential, Style, 해석으로 붙이는 Program 포함), 단계형 감각 프로필 점수
- 분석 상태는 Metadata Only로 두고, 분석에 쓸 정보가 부족하면 Not Analyzed로 둔다.

---

## 4. 유형별 적용 범위

공통 속성이라도 모든 레퍼런스에 일괄 적용하지 않는다. AI는 레퍼런스의 Primary Type에 따라 아래 표에서 의미 있는 속성만 분석한다.

- ● 분석한다
- ○ 해당 요소가 이미지에서 뚜렷할 때만 분석한다
- – 분석하지 않는다

| 층위 | 속성 | Space | Material | Graphic | Object | Archive | Concept |
|---|---|:-:|:-:|:-:|:-:|:-:|:-:|
| Physical | Material | ● | ● | – | ● | ○ | ○ |
| | Finish | ● | ● | – | ● | – | ○ |
| | Structure | ● | – | – | ○ | ○ | – |
| | Form | ● | ○ | ● | ● | ○ | ● |
| Perceptual | Light | ● | ○ | – | ○ | ○ | ● |
| | Colour | ● | ● | ● | ● | ○ | ● |
| | Density | ● | – | ● | – | ○ | ● |
| | Texture | ● | ● | ○ | ● | – | ● |
| | Contrast | ● | ○ | ● | ○ | ○ | ● |
| Experiential | Atmosphere | ● | ○ | ○ | ○ | ○ | ● |
| | Intimacy | ● | – | – | – | – | ○ |
| | Openness | ● | – | – | – | ○ | ○ |
| | Spatial Tension | ● | – | ○ | – | – | ○ |
| Contextual | Program | ● | – | – | ○ | ○ | – |
| | Period | ○ | ○ | ● | ○ | ● | – |
| | Style | ○ | – | ○ | ○ | ○ | – |
| | Region | ○ | ○ | ○ | ○ | ○ | – |
| | Design Context | ○ | – | ○ | ○ | ○ | – |

- **Archive**는 문헌 자체의 성격(Document Type, Period)을 먼저 분류하고, 문헌에 담긴 공간이나 오브제의 속성은 뚜렷할 때만 분석한다.
- Secondary Types가 있으면, Secondary Type의 ● 속성 중 이미지에서 뚜렷한 것도 함께 분석할 수 있다.

---

## 5. 공통 속성 상세

표의 "선택"은 한 레퍼런스에 그 축의 태그를 몇 개까지 붙일 수 있는지를 뜻한다.
- **단일**: 대표 태그 1개를 붙인다. 서로 다른 특성이 뚜렷하게 공존하면 보조 태그 1개를 더 붙일 수 있다 (7장 규칙 4)
- **복수**: 여러 개를 붙일 수 있으며, 괄호 안 숫자가 최대 개수다

태그 표기는 `영어 표준 태그 (한국어 검색어)` 형식이며, 하위 태그는 `→`로 표시한다. 각 태그의 ID는 2.2장의 규칙에 따라 이 표의 위치에서 정해진다. 아래 목록은 v0.1이며, 13장의 초기 분류 검증 결과에 따라 조정한다.

### 5.1 Physical — 무엇으로 어떻게 만들어졌는가?

#### Material

| 하위 분류 축 | 근거 | 선택 | 태그 |
|---|---|---|---|
| Material Appearance | Visual | 복수 (3) | Wood-like (목재 느낌) · Stone-like (석재 느낌) · Metal-like (금속 느낌) · Concrete-like (콘크리트 느낌) · Plaster-like (미장 느낌) · Glass-like (유리 느낌) · Textile-like (패브릭 느낌) · Ceramic-like (세라믹·타일 느낌) · Resin-like (수지·플라스틱 느낌) · Paper-like (종이 느낌) |
| Material Family | Metadata | 복수 (3) | Timber (목재) → Oak (오크), Walnut (월넛), Ash (애쉬), Pine (파인) · Stone (석재) → Marble (대리석), Travertine (트래버틴), Limestone (라임스톤), Granite (화강석), Terrazzo (테라조) · Metal (금속) → Stainless steel (스테인리스), Aluminium (알루미늄), Brass (황동), Steel (스틸), Copper (동) · Concrete (콘크리트) · Plaster & Lime (미장·석회) → Lime plaster (석회 미장), Microcement (마이크로시멘트) · Glass (유리) · Textile (섬유) → Linen (린넨), Wool (울), Bouclé (부클레) · Ceramic (세라믹) · Polymer (합성수지) |

#### Finish

| 하위 분류 축 | 근거 | 선택 | 태그 |
|---|---|---|---|
| Surface Sheen | Visual | 복수 (2) | Matte-looking (무광으로 보임) · Satin-looking (반광으로 보임) · Glossy (유광) · Mirror-reflective (거울 반사) |
| Surface Condition | Visual | 단일 | Raw-looking (가공 안 된 듯한) · Weathered-looking (세월감·파티나) · Pristine (새것 같은) |
| Finish Process | Metadata | 복수 (2) | Honed (혼드) · Polished (폴리싱) · Brushed (브러시드) · Sandblasted (샌드블라스트) · Bush-hammered (부시해머) · Oiled (오일 마감) · Lacquered (래커 마감) · Anodised (아노다이징) · Patinated (파티나 처리) · Limewashed (석회 워시) |

#### Structure

| 하위 분류 축 | 근거 | 선택 | 태그 |
|---|---|---|---|
| Structural Expression | Visual | 복수 (2) | Exposed structure (구조 노출) · Concealed structure (구조 은폐) · Exposed beams (보 노출) · Visible column grid (기둥 격자 노출) |
| Ceiling Form | Visual | 단일 | Flat ceiling (평천장) · Vaulted (볼트 천장) · Pitched (경사 천장) · Coffered (격자 천장) |
| Structural System | Metadata | 단일 | Timber frame (목구조) · Steel frame (철골조) · Concrete frame (철근콘크리트조) · Load-bearing masonry (조적 내력벽) · CLT (CLT 구조) |

#### Form

| 하위 분류 축 | 근거 | 선택 | 태그 |
|---|---|---|---|
| Form Language | Visual | 단일 | Orthogonal (직교형) · Mostly orthogonal (직선 위주) · Mixed (직선·곡선 혼합) · Curvilinear (곡선형) · Organic (유기적 형태) |
| Massing | Visual | 단일 | Monolithic (일체형 매스) · Planar (면 구성) · Volumetric (볼륨 조합) · Linear (선형 구성) |
| Edge & Profile | Visual | 복수 (2) | Rounded edges (둥근 모서리) · Sharp edges (날카로운 모서리) · Chamfered (모따기) · Thin profile (얇은 단면) · Chunky profile (두꺼운 단면) |
| Geometric Motif | Visual | 복수 (2) | Arch (아치) · Circle (원형) · Grid (격자) · Stepped (계단형) · Repeated module (반복 모듈) |

### 5.2 Perceptual — 시각적으로 어떻게 인식되는가?

#### Light

| 하위 분류 축 | 근거 | 선택 | 태그 |
|---|---|---|---|
| Source | Visual | 단일 | Natural light (자연광) · Artificial light (인공조명) · Mixed light (혼합광) |
| Distribution | Visual | 단일 | Even (균일한 분포) · Gradient (그라데이션) · Directional (한 방향) · Pooled (국부적 빛 웅덩이) |
| Delivery | Visual | 복수 (2) | Direct (직접광) · Indirect (간접광) · Diffused (확산광) · Backlit (후면 발광) · Grazing (면을 스치는 빛) |
| Brightness | Visual | 단일 | High-key (밝은) · Mid-key (중간 밝기) · Low-key (어두운) · Chiaroscuro (강한 명암) |
| Pattern | Visual | 복수 (2) | Soft shadows (부드러운 그림자) · Hard shadows (선명한 그림자) · Dappled (얼룩진 빛) · Slatted shadows (줄무늬 그림자) · Reflections (반사광) · Light wash (벽면 워시) |

※ 분류 체계 검토 때 정한 Light의 네 축(Distribution, Delivery, Brightness, Pattern)에 **Source(자연광/인공광)** 를 추가했다. 빛의 출처는 다른 네 축과 판단 기준이 달라 별도 축으로 분리했다.

#### Colour

| 하위 분류 축 | 근거 | 선택 | 태그 |
|---|---|---|---|
| Hue | Visual | 복수 (3) | Red (빨강) · Orange (주황) · Yellow (노랑) · Green (초록) · Blue (파랑) · Purple (보라) · Pink (분홍) · Brown (갈색) · White (흰색) · Grey (회색) · Black (검정) |
| Saturation | Visual | 단일 | Achromatic (무채색) · Low saturation (저채도) · Mid saturation (중간 채도) · High saturation (고채도) |
| Temperature | Visual | 단일 | Cool (차가운) · Neutral (중성) · Warm (따뜻한) |
| Value | Visual | 단일 | Light-toned (밝은 톤) · Mid-toned (중간 톤) · Dark-toned (어두운 톤) |
| Palette Strategy | Visual | 단일 | Monochrome (단색) · Tonal (톤온톤) · Analogous (유사색) · Complementary (보색) · Neutral with accent (뉴트럴+포인트 컬러) · Polychrome (다색) |

#### Density

| 하위 분류 축 | 근거 | 선택 | 태그 |
|---|---|---|---|
| Visual Density | Visual | 단일 | Sparse (여백 많음) · Balanced (균형) · Dense (밀집) · Maximal (가득 찬) |
| Arrangement | Visual | 단일 | Evenly distributed (고르게 배치) · Clustered (군집 배치) · Layered (중첩) · Void-centred (비움 중심) |
| Repetition | Visual | 단일 | No repetition (반복 없음) · Repetitive (반복적) · Rhythmic (리듬감 있는) |

#### Texture

| 하위 분류 축 | 근거 | 선택 | 태그 |
|---|---|---|---|
| Surface Texture | Visual | 단일 | Smooth (매끈한) · Fine-grained (고운 결) · Coarse (거친 결) · Rough (요철이 깊은) · Soft (부드러운 촉감) |
| Texture Scale | Visual | 단일 | Micro texture (미세 질감) · Macro texture (큰 질감) |
| Texture Variety | Visual | 단일 | Uniform texture (단일 질감) · Mixed textures (질감 혼합) |

#### Contrast

| 하위 분류 축 | 근거 | 선택 | 태그 |
|---|---|---|---|
| Contrast Type | Visual | 복수 (2) | Tonal contrast (명암 대비) · Colour contrast (색 대비) · Material contrast (소재 대비) · Texture contrast (질감 대비) · Form contrast (형태 대비) |
| Contrast Level | Visual | 단일 | Low contrast (낮은 대비) · Moderate contrast (중간 대비) · High contrast (강한 대비) |

### 5.3 Experiential — 어떤 경험과 인상을 주는가?

Experiential의 모든 태그는 **Interpretive**다. AI는 이 층위에서 레퍼런스당 **최대 2개**까지만 제안한다.

| 속성 | 하위 분류 축 | 선택 | 태그 |
|---|---|---|---|
| Atmosphere | Mood | 복수 (2) | Calm (고요한) · Contemplative (사색적인) · Austere (절제된) · Cosy (아늑한) · Refined (정제된) · Theatrical (극적인) · Playful (경쾌한) · Mysterious (신비로운) |
| Intimacy | Human Scale | 단일 | Intimate (친밀한 스케일) · Human-scaled (인체 척도) · Monumental (기념비적 스케일) |
| Openness | Spatial Enclosure | 단일 | Enclosed (둘러싸인) · Semi-open (반개방) · Expansive (확장된) |
| | View Relation | 복수 (2) | Framed view (프레임된 시야) · Connection to outdoors (외부와 연결) · Inward-focused (내부 지향) |
| Spatial Tension | Spatial Dynamic | 단일 | Static balance (정적인 균형) · Directional pull (방향성) · Compression-release (압축과 해방) · Suspended (떠 있는 듯한) · Asymmetric tension (비대칭 긴장감) |

### 5.4 Contextual — 어떤 배경과 맥락을 가지고 있는가?

#### Program

| 하위 분류 축 | 근거 | 선택 | 태그 |
|---|---|---|---|
| Use Cues | Visual | 복수 (3) | Seating area (좌석 공간) · Counter/Bar (카운터·바) · Display shelving (진열 선반) · Bed (침대) · Kitchen (주방) · Workstation (업무 공간) · Bath (욕실 설비) |
| Program | Metadata (기본) / Interpretive (허용) | 단일 | Residential (주거) · Hospitality (호스피탈리티) → Hotel (호텔), Restaurant (레스토랑), Café (카페), Bar (바) · Retail (리테일) · Workplace (오피스) · Gallery & Exhibition (전시) · Cultural & Public (문화·공공) · Wellness (웰니스) |

※ Program을 Use Cues만으로 해석해 붙이는 경우 근거를 Interpretive로 기록하고, Interpretive Tags로 표시한다.

#### Period

| 하위 분류 축 | 근거 | 선택 | 태그 |
|---|---|---|---|
| Period | Metadata | 단일 | Pre-1900 (1900년 이전) · Early 20th century (20세기 초) · Mid-century (1945–1970, 미드센추리) · Late 20th century (20세기 후반) · Contemporary (2000년 이후, 동시대) |

#### Style

| 하위 분류 축 | 근거 | 선택 | 태그 |
|---|---|---|---|
| Style | Interpretive | 단일 | Minimalism (미니멀리즘) · Modernism (모더니즘) · Brutalism (브루탈리즘) · Mid-century modern (미드센추리 모던) · Postmodernism (포스트모더니즘) · Art Deco (아르데코) · Wabi-sabi (와비사비) · Vernacular (버내큘러) · Industrial (인더스트리얼) |

※ Style은 가장 낮은 우선순위다. 다른 층위의 태그로 특징이 충분히 설명되지 않을 때만 붙인다.

#### Region

| 하위 분류 축 | 근거 | 선택 | 태그 |
|---|---|---|---|
| Region | Metadata | 단일 | East Asia (동아시아) → Korea (한국), Japan (일본), China (중국) · Europe (유럽) → Nordic (북유럽), Mediterranean (지중해), Western Europe (서유럽) · North America (북미) · Latin America (중남미) · Middle East (중동) · Oceania (오세아니아) |

#### Design Context

| 하위 분류 축 | 근거 | 선택 | 태그 |
|---|---|---|---|
| Project Type | Metadata | 단일 | New build (신축) · Renovation (리노베이션) · Adaptive reuse (용도 변경 재생) · Temporary installation (임시 설치) · Exhibition design (전시 디자인) |

※ 건축가, 디자이너, 브랜드, 장소 이름은 Standard Tags로 만들지 않는다. 출처에 명시된 경우 **Credits 메타데이터**로 기록하며, 검색과 필터링에는 활용한다. (9장 규칙 7, 11장 참고)

---

## 6. 유형별 추가 속성

공통 속성에 더해, 각 유형에서만 분석하는 속성이다. 유형별 추가 속성도 4개 층위 중 하나에 속한다.

| 유형 | 속성 (층위) | 하위 분류 축 | 근거 | 선택 | 태그 |
|---|---|---|---|---|---|
| **Space** | Spatial Configuration (Physical) | Plan Type | Visual | 단일 | Open plan (오픈 플랜) · Cellular (구획형) · Enfilade (엔필레이드) · Courtyard (중정형) |
| | | Section Type | Visual | 복수 (2) | Double-height (복층 높이) · Mezzanine (메자닌) · Level change (단차) · Low ceiling (낮은 천장) |
| | Threshold (Experiential) | Threshold Type | Interpretive | 복수 (2) | Framed opening (프레임된 개구부) · Screen partition (스크린 칸막이) · Layered thresholds (겹겹의 전이 공간) · Seamless transition (경계 없는 전이) |
| **Material** | Pattern (Perceptual) | Natural Pattern | Visual | 단일 | Veined (베인) · Grained (나뭇결) · Speckled (반점) · Striated (줄무늬 결) · Plain (무늬 없음) |
| | | Applied Pattern | Visual | 단일 | Woven (직조) · Geometric pattern (기하 패턴) · Herringbone (헤링본) · Fluted (플루팅) |
| | Format (Physical) | Module | Visual | 단일 | Large-format slab (대형 판재) · Plank (판재) · Small tile (소형 타일) · Mosaic (모자이크) · Seamless (이음 없음) |
| **Graphic** | Typography (Perceptual) | Typeface Class | Visual | 복수 (2) | Serif (세리프) · Grotesque (그로테스크) · Geometric sans (지오메트릭 산스) · Monospace (모노스페이스) · Script (스크립트) · Display (디스플레이) |
| | Composition (Perceptual) | Layout | Visual | 단일 | Grid-based (그리드 기반) · Asymmetric (비대칭) · Centred (중앙 정렬) · Collage (콜라주) |
| | Medium (Contextual) | Format | Visual | 단일 | Poster (포스터) · Editorial (출판·편집) · Signage (사인) · Packaging (패키지) · Identity (아이덴티티) |
| | | Print Technique | Metadata | 단일 | Risograph (리소그래프) · Letterpress (활판 인쇄) · Screen print (실크스크린) · Offset (오프셋) |
| **Object** | Object Category (Contextual) | Category | Visual | 단일 | Seating (좌석) · Table (테이블) · Lighting (조명) · Storage (수납) · Accessory (소품) · Textile (텍스타일) |
| | Construction (Physical) | Visible Joinery | Visual | 단일 | Visible joinery (접합부 노출) · Concealed joinery (접합부 은폐) |
| | | Joinery Technique | Metadata | 복수 (2) | Dovetail (주먹장) · Mortise and tenon (장부 맞춤) · Bentwood (벤트우드) · Welded (용접) |
| **Archive** | Document (Contextual) | Document Type | Visual | 단일 | Plan drawing (평면도) · Section drawing (단면도) · Sketch (스케치) · Photograph (사진) · Publication page (출판물 페이지) · Model photo (모형 사진) |
| | | Reproduction | Visual | 단일 | Black and white (흑백) · Colour (컬러) · Annotated (주석 있음) |
| **Concept** | Abstract Quality (Perceptual) | Quality | Interpretive | 복수 (2) | Rhythm (리듬) · Repetition (반복) · Void (보이드) · Layering (레이어링) · Fragmentation (분절) · Balance (균형) |
| | Source Medium (Contextual) | Medium | Visual | 단일 | Natural phenomenon (자연 현상) · Artwork (미술 작품) · Photography (사진) · Diagram (다이어그램) |

---

## 7. AI 태깅 규칙

PRD 「5. 주요 기능」 Must 2의 규칙을 분류 체계 기준으로 구체화한다.

1. **분석 범위**: Primary Type의 적용 범위 표(4장)에서 ●인 속성을 분석하고, ○인 속성은 이미지에서 뚜렷할 때만 분석한다. –인 속성은 분석하지 않는다.
2. **개수 제한**

   | 구분 | 최대 개수 |
   |---|---|
   | Standard Tags | **15개** |
   | 그중 Experiential 태그 | **2개** |
   | Descriptive Tags | **5개** |

   최소 개수는 없으며, 모든 레퍼런스에서 최대 개수를 채울 필요는 없다. 확인할 수 없는 속성을 개수를 채우기 위해 만들지 않는다.
3. **축별 선택 규칙**: 각 하위 분류 축의 "단일/복수" 규칙과 복수 축의 최대 개수를 지킨다.
4. **단일 축의 대표 특성과 공존**
   - 단일 축에서는 이미지의 **대표적인 특성**(화면에서 가장 넓은 면적을 차지하거나, 가장 먼저 눈에 들어오는 특성)으로 태그 1개를 고른다. 이 태그는 **대표 태그**로 기록한다.
   - 서로 다른 특성이 뚜렷하게 공존하면 이렇게 표현한다.
     1. 축에 혼합을 뜻하는 태그가 있으면 그것을 쓴다. (예: Light/Source의 *Mixed light*, Form/Form Language의 *Mixed*)
     2. 혼합 태그가 없으면 **보조 태그** 1개를 더 붙일 수 있다. 보조 특성이 화면의 약 3분의 1 이상을 차지하거나, 대표 특성과 분명히 대비될 때만 붙인다. (예: Colour/Temperature 대표 *Warm*, 보조 *Cool*)
   - 보조 태그도 Standard Tags 15개 안에 포함한다.
5. **우선순위**: 15개 안에서 아래 순서로 고른다.
   1. Perceptual, Physical의 Visual 태그
   2. 유형별 추가 속성의 Visual 태그
   3. Metadata 태그 (출처에 명시된 경우)
   4. Experiential의 Interpretive 태그 (최대 2개)
   5. Style (가장 낮은 우선순위)
6. **근거 규칙**: Metadata 태그는 출처에 명시된 경우에만 붙이고, 근거가 된 문구나 필드를 기록한다. 관찰 태그(Visual)를 근거로 확인 태그(Metadata)를 만들지 않는다.
7. **추측 금지**: 이미지로 정확히 확인할 수 없는 소재명, 제품명, 건축가, 장소는 태그로 만들지 않는다.
8. **이름은 Credits로**: 출처에 명시된 건축가, 디자이너, 브랜드, 사진가, 장소 이름은 태그가 아니라 Credits 메타데이터로 추출한다. 출처에 없는 이름은 추측해서 만들지 않는다.
9. **목록 밖 태그 금지**: Standard Tags는 이 분류 체계에 있는 태그만 쓴다. 목록에 없는 특징은 Descriptive Tags로 표현한다. (2.3장)
10. **코드 검증**: 개수 제한, 축별 단일/복수 규칙, 보조 태그 조건(단일 축당 1개), 유형별 적용 범위, 목록 밖 태그 여부, 중복 태그는 AI 응답을 받은 뒤 애플리케이션 코드에서도 검증한다. 규칙을 어긴 태그는 저장하지 않고, 필요하면 레퍼런스를 Needs Review로 둔다.
11. **사용자 태그 우선**: 사용자가 직접 수정하거나 추가한 태그는 재분석 때도 유지한다. 분석 도중 사용자가 태그를 고치면, 나중에 도착한 분석 결과가 사용자 수정을 덮어쓰지 않는다.
12. **이미지가 없는 자료**: Metadata 근거 태그와 유형, Credits만 만든다. (3장 "이미지가 없는 자료")
13. **분석 기록**: 분석마다 Taxonomy 버전, 분석 모델, 프롬프트 버전을 기록하고, AI가 처음 붙인 태그 원본을 보관한다. 원본은 AI 태그 수용률(검토 완료한 자료에서 최초 AI Standard Tags 중 수정 없이 유지된 비율) 계산에 쓴다.

---

## 8. 태그 표시와 사용자 편집

레퍼런스 상세 화면에서 태그를 근거별로 나눠 보여준다.

| 묶음 | 포함 | 표시 |
|---|---|---|
| Visual Tags | 근거가 Visual인 Standard Tags | 객관적 관찰 결과로 표시 |
| Interpretive Tags | 근거가 Interpretive인 Standard Tags (Experiential, Style, 해석된 Program 등) | "AI 해석" 표시로 구분 |
| Metadata Tags | 근거가 Metadata인 Standard Tags | "출처 확인" 표시와 근거 문구 |
| Descriptive Tags | AI가 자유롭게 생성한 태그 | 별도 묶음 |

- 단일 축의 보조 태그는 대표 태그 옆에 "보조"로 표시한다.
- 이미지 없이 분석한 자료(Metadata Only)는 Metadata Tags 외의 태그 묶음을 비워 둔다.
- 사용자는 태그를 확인한 뒤 선택적으로 "검토 완료"를 누를 수 있다. 검토 상태는 분석 상태와 별도로 기록한다. (PRD 「4. 사용자와 이용 흐름」)
- Credits(건축가, 디자이너, 브랜드 등)는 태그와 별도로 출처 정보 영역에 표시한다.
- 사용자는 모든 태그를 삭제, 수정, 추가할 수 있지만, 검토나 수정은 필수가 아니다.
- 사용자가 추가하거나 수정한 태그는 생성 주체를 "사용자"로 기록한다.

---

## 9. 검색 규칙

1. **OR와 AND**: 같은 하위 분류 축 안의 여러 선택값은 OR, 서로 다른 하위 분류 축 사이는 AND로 결합한다.
   - 예: Light/Delivery가 *Diffused* 또는 *Indirect*이면서, Light/Brightness가 *Low-key*이고, Material/Material Appearance가 *Wood-like*인 레퍼런스
2. **계층 검색**: 상위 태그로 검색하면 하위 태그가 붙은 레퍼런스도 포함한다. (예: *Stone* → *Marble*, *Travertine* 포함)
3. **유형을 넘나드는 검색**: 공통 속성으로 검색하면 Space, Material, Object 등 서로 다른 유형의 레퍼런스가 함께 검색된다.
4. **한국어·한영 혼용 검색**: 한국어 검색어와 영어 이름은 모두 같은 표준 태그 ID로 바꿔 검색한다. (예: "확산광", "Diffused" → `perceptual.light.delivery.diffused`) 한 검색어에 한국어와 영어가 섞여도(예: "오크 diffused") 말마다 태그로 바꾼 뒤 모두 만족하는 자료를 찾는다. 태그로 바뀌지 않는 말은 제목·출처·메모 등 글에서 찾는다. 사용자 메모와 저장 이유는 입력한 언어 그대로 저장하고 검색한다.
5. **근거 필터**: 필요하면 근거(Visual / Interpretive / Metadata)로 결과를 좁힐 수 있다. (예: 출처에서 확인된 *Travertine*만 보기)
6. **변경된 태그**: 통합된 태그로 검색하면 통합 전 태그가 붙은 레퍼런스도 함께 검색된다.
7. **Credits 검색**: 건축가, 디자이너, 브랜드 등 Credits도 검색과 필터링에 쓴다. 같은 대상의 다른 표기(예: "Tadao Ando", "安藤忠雄", "안도 다다오")는 하나의 대상으로 묶어 함께 검색되게 한다. Credits 조건은 태그 조건과 AND로 결합한다.
8. **보조 태그 포함**: 기본 검색은 대표 태그와 보조 태그를 모두 포함한다. 필요하면 "대표 특성만"으로 좁힐 수 있다.
9. **키워드 검색**: 검색창의 키워드는 제목, Standard Tags(한국어 검색어 포함), Descriptive Tags, URL, 출처, Credits, 사용자 메모에서 찾는다. (PRD 「5. 주요 기능」 Must 2)

---

## 10. 단계형 감각 프로필 (Sensory Profile)

AE/static이 구상해 온 **감각적 특성 중심의 취향 분석**과 향후 공간진단 서비스 연계를 위해, 범주형 태그와 별도로 1~5점 단계형 속성을 정의한다.

### 10.1 원칙

- **이미지 기반 상대 평가**다. 실제 공간의 측정값(조도, 색온도 K 등)이 아니라, 이미지에 보이는 그대로를 기준으로 평가한다.
- 각 점수에는 아래의 판단 기준을 적용한다. 점수 사이 경계가 애매하면 더 가까운 기준을 고른다.
- 판단할 수 없으면 **Unknown**, 해당 레퍼런스에 적용되지 않으면 **N/A**로 둔다.
  - Unknown 예: 이미지가 너무 작거나 흐려 질감을 판단할 수 없음
  - N/A 예: 타이포그래피 포스터의 Visual Openness
  - 이미지가 없는 자료(Link Only)는 모든 속성을 Unknown으로 둔다
- Standard Tags와 **별도의 데이터 필드**로 관리하며, Standard Tags 최대 15개 제한에 포함하지 않는다.
- 평가 일관성을 위해, 각 점수마다 대표 디자이너가 고른 **기준 이미지**를 두는 것을 권장한다. (감각 프로필을 구현하기 전에 결정)

### 10.2 속성과 판단 기준

| 속성 | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| **Visual Density** | 요소 1~2개, 화면 대부분이 여백 | 요소가 적고 여백이 넓다 | 요소와 여백이 균형을 이룬다 | 요소가 많고 여백이 좁다 | 화면 대부분이 요소로 채워지고 중첩된다 |
| **Surface Texture** | 매끈하거나 반사되는 균일한 표면이 지배적 | 대체로 매끈하고 미세한 결이 약간 있다 | 매끈한 면과 질감 있는 면이 섞여 있다 | 눈에 띄는 결이나 요철이 주를 이룬다 | 거칠고 깊은 요철이 지배적이다 |
| **Colour Temperature** | 차가운 색(청색·청회색)이 지배적 | 약간 차가운 쪽 | 중성 (따뜻함과 차가움이 비슷) | 약간 따뜻한 쪽 | 따뜻한 색(황색·적색·갈색)이 지배적 |
| **Light Level** | 대부분 어둡고 일부만 밝다 | 어두운 편이다 | 중간 밝기 | 밝은 편이다 | 전체가 매우 밝고 그림자가 거의 없다 |
| **Light Distribution** | 빛이 매우 국부적이고 강한 빛 웅덩이가 있다 | 국부적인 편이다 | 국부광과 균일광이 섞여 있다 | 대체로 균일하다 | 그림자가 거의 없을 만큼 완전히 균일하다 |
| **Saturation** | 무채색 | 저채도가 지배적 | 중간 채도 | 채도 높은 색이 일부 있다 | 고채도 색이 지배적 |
| **Form Language** | 직교·직선 형태만 있다 | 직선 위주에 곡선이 일부 있다 | 직선과 곡선이 균형을 이룬다 | 곡선 위주다 | 유기적 자유 곡면이 지배적 |
| **Contrast** | 톤·소재·색이 거의 비슷하다 | 대비가 낮다 | 중간 정도의 대비 | 대비가 높다 | 명암·소재·색의 대비가 매우 강하다 |
| **Visual Openness** | 시야가 막힌 닫힌 공간 | 시야가 대체로 막혀 있다 | 시야가 부분적으로 열려 있다 | 시야가 넓게 열려 있다 | 외부와 연결되거나 깊은 투시가 열려 있다 |

### 10.3 유형별 적용

- ● 평가한다
- ○ 해당 요소가 뚜렷할 때만 평가한다
- N/A 평가하지 않는다

| 속성 | Space | Material | Graphic | Object | Archive | Concept |
|---|:-:|:-:|:-:|:-:|:-:|:-:|
| Visual Density | ● | N/A | ● | N/A | ○ | ● |
| Surface Texture | ● | ● | ○ | ● | N/A | ● |
| Colour Temperature | ● | ● | ● | ● | ○ | ● |
| Light Level | ● | ○ | N/A | ○ | ○ | ● |
| Light Distribution | ● | N/A | N/A | ○ | ○ | ● |
| Saturation | ● | ● | ● | ● | ○ | ● |
| Form Language | ● | N/A | ● | ● | ○ | ● |
| Contrast | ● | ○ | ● | ○ | ○ | ● |
| Visual Openness | ● | N/A | N/A | N/A | ○ | ○ |

### 10.4 범주형 태그와의 관계

단계형 속성과 범주형 태그는 같은 특성을 다른 방식으로 담는다. 둘을 함께 기록할 때 서로 모순되지 않도록 아래 대응을 기준으로 삼는다.

| 단계형 속성 | 대응하는 범주형 축 | 예 |
|---|---|---|
| Visual Density | Density / Visual Density | 1~2 ↔ *Sparse*, 4~5 ↔ *Dense*, *Maximal* |
| Light Level | Light / Brightness | 1~2 ↔ *Low-key*, 4~5 ↔ *High-key* |
| Saturation | Colour / Saturation | 1 ↔ *Achromatic*, 2 ↔ *Low saturation* |
| Colour Temperature | Colour / Temperature | 1~2 ↔ *Cool*, 4~5 ↔ *Warm* |
| Form Language | Form / Form Language | 1 ↔ *Orthogonal*, 5 ↔ *Organic* |

---

## 11. 데이터 구조

PRD 「8. 기술 스택」의 데이터 구조 중 분류 체계에 관한 부분을 구체화한다.

| 데이터 | 담는 내용 |
|---|---|
| Layers | 4개 층위, ID |
| Attributes | 속성, ID, 소속 층위, 구분 (공통 / 유형별) |
| Sub-attributes | 하위 분류 축, ID, 소속 속성, 선택 규칙 (단일 / 복수와 최대 개수), 혼합 태그 여부 |
| Tags | ID, 영어 표준 태그명, 소속 축, 상위 태그(하위 태그인 경우), 허용 근거 (Visual / Interpretive / Metadata), 상태 (사용 중 / 사용 중단 / 통합), 통합 대상 태그, 추가된 버전 |
| Tag Synonyms | 한국어 검색어, 영어 동의어 |
| Type Applicability | 유형별로 각 속성을 분석하는지 (● / ○ / –) |
| Reference ↔ Tags | 레퍼런스와 태그 ID의 연결, 대표 / 보조 구분, 실제 근거, 근거 문구(Metadata인 경우), 생성 주체 (AI / 사용자), 분류 체계 버전 |
| Credit Entities | 건축가, 디자이너, 브랜드, 사진가, 장소 등 이름 대상, 대상 구분, 다른 표기(별칭) |
| Reference ↔ Credits | 레퍼런스와 이름 대상의 연결, 역할 (건축가 / 디자이너 / 브랜드 / 사진가 / 장소), 근거 문구 |
| Sensory Dimensions | 단계형 속성 9개와 점수별 판단 기준 |
| Sensory Scores | 레퍼런스별 점수 (1~5 / Unknown / N/A), 평가 주체 (AI / 사용자), 사용 모델, 프롬프트 버전, 분류 체계 버전 |

분석 시도마다의 기록(분석 범위, 이미지 해시값, 분석 모델, 프롬프트 버전, AI 원본 결과 등)은 PRD 「8. 기술 스택」의 Analysis Jobs에 둔다.

### 변경 관리

- 모든 층위, 속성, 축, 태그는 2.2장의 **바뀌지 않는 ID**를 가진다. 이름을 바꾸거나 다른 축으로 옮겨도 ID는 유지된다.
- 태그는 지우지 않고 "사용 중단"이나 "통합" 상태로 바꾼다.
- 분류 체계에는 버전을 매기고, 각 태그 연결과 점수에 어떤 버전으로 분석했는지 기록한다. 버전이 바뀌어도 기존 자료 전체를 자동으로 재분석하지 않고, 사용자가 고른 자료나 변경의 영향을 받는 자료만 필요할 때 재분석한다.
- **버전 규칙**: 태그 목록이나 규칙을 바꾸면 v0.1 → v0.2처럼 버전을 올리고, 14장 변경 이력에 내용을 기록한다. 속성이나 축의 구조를 바꾸는 변경은 재분석이 필요한 레퍼런스의 범위도 함께 기록한다. 실제 운영을 시작할 때 v1.0으로 올린다.

---

## 12. MVP 구현 범위

| 구분 | 내용 |
|---|---|
| **MVP 구현** | 4개 층위 → 속성 → 하위 분류 축 → 태그 → 하위 태그 구조와 ID, 태그별 확인 근거, 유형별 적용 범위, 범주형 자동 태깅 (대표·보조 태그 포함), Visual / Interpretive / Metadata 묶음 표시, Credits 추출과 검색, 한국어 검색어 매핑, 9장의 검색 규칙 |
| **MVP 검증** | 13장의 초기 분류 검증 (실제 레퍼런스 35개 내외) |
| **설계 우선, 구현은 개발 여건에 따라 결정** | 단계형 감각 프로필 (데이터 필드와 판단 기준은 MVP 데이터 구조에 포함) |
| **향후 확장** | 공간진단 서비스 연계, 감각 프로필 기반 취향 분석 |

---

## 13. 초기 분류 검증 (v0.1 → v0.2)

자동 태깅 기능의 첫 버전이 동작하면, 실제 레퍼런스로 v0.1 분류 체계를 검증하고 그 결과로 v0.2를 만든다. 이 검증은 개발 중에 진행하며, MVP 완성 후의 4주 운영 평가(PRD 「3. 목표와 기대효과」)와 구분한다. Nice 기능은 이 검증을 마친 뒤에 착수한다.

### 13.1 검증 표본

실제 레퍼런스 **35개 내외**를 유형과 출처 플랫폼이 고르게 섞이도록 고른다.

| 유형 | 개수 |
|---|---|
| Space | 10 |
| Material | 6 |
| Graphic | 5 |
| Object | 5 |
| Archive | 4 |
| Concept | 5 |

- PRD에 적은 7개 대상 플랫폼과 일반 웹페이지가 모두 1개 이상 포함되게 한다.
- 이미지 없이 저장된 자료(Link Only)도 몇 개 포함해 제한적 분석(Metadata Only)을 확인한다.
- 출처에 소재명, 건축가 등이 명시된 자료를 일부 포함해 Metadata 태그와 Credits 추출도 확인한다.

### 13.2 진행 방법

1. 35개를 자동 태깅한다.
2. 대표 디자이너가 각 레퍼런스의 태그를 검토하고, 빠진 태그, 틀린 태그, 중복된 태그를 표시한다.
3. 같은 35개를 한 번 더 자동 태깅해, 두 번의 결과가 얼마나 일치하는지 비교한다.
4. 미리 정한 검색 질의 10개로 검색해, 결과가 적합한지 대표 디자이너가 판정한다.

### 13.3 검토 항목과 기준

아래 기준은 검증을 시작할 때의 출발값이며, 결과를 보고 함께 조정한다.

| 검토 항목 | 확인하는 것 | 출발 기준 |
|---|---|---|
| 유형별 적용 가능성 | 4장 적용 범위 표의 ● / ○ / –가 실제 자료에 맞는가 | 맞지 않는 칸을 모두 목록으로 정리 |
| 태그 누락 | 디자이너가 직접 추가한 태그 수, 목록에 없어서 표현하지 못한 특징 | 레퍼런스당 추가 태그 평균 2개 이하 |
| 중복 태깅 | 같은 뜻의 태그가 함께 붙거나, 비슷한 태그끼리 혼동되는가 | 혼동된 태그 쌍을 모두 목록으로 정리 |
| 해석의 일관성 | 두 번 태깅한 결과가 얼마나 같은가 | Visual 태그 일치율 80% 이상, Interpretive 태그는 근거별로 따로 집계 |
| 검색 결과의 적합성 | 검색 질의 10개의 결과가 의도에 맞는가 | 질의별 상위 결과 중 적합한 비율 70% 이상 |
| 개수 제한 | 15개 / 5개 / 2개 제한이 너무 많거나 적지 않은가 | 실제 부착 개수의 분포를 보고 판단 |

### 13.4 결과 반영

- 태그 목록 조정: 누락된 태그 추가, 혼동되는 태그 통합, 쓰이지 않는 태그 사용 중단
- 개수 제한 조정: Standard Tags 15개, Descriptive Tags 5개, Experiential 2개를 필요에 따라 조정
- 유형별 적용 범위 표 수정
- 조정 내용은 14장 변경 이력에 기록하고 버전을 v0.2로 올린다.

---

## 14. 변경 이력과 미결 사항

### 14.1 변경 이력

| 버전 | 날짜 | 내용 |
|---|---|---|
| v0.1 (보강) | 2026-12-18 | 2.4 한·영 표시명 추가: 층위·속성·축 한국어 표시명, 표시 방식(기본 한·영 병기), Descriptive Tags 원문·번역 저장, 한영 혼용 검색(9장 4번). 태그 ID와 영어 이름은 그대로 |
| v0.1 | 2026-12-18 | 첫 버전. 4개 층위, 5단계 구조, 확인 근거, 유형별 적용 범위, 단계형 감각 프로필 설계. PRD 최종 검토 결과(이미지 없는 자료의 제한적 분석, 검토 상태, 키워드 검색, 분석 기록) 반영 |

### 14.2 미결 사항

- 각 축의 초기 태그 목록 보강 (13장 검증에서 확인)
- 한국어 검색어와 동의어 목록 보강
- 검증용 검색 질의 10개 선정
- 단계형 감각 프로필의 점수별 기준 이미지 선정
- 단계형 감각 프로필을 MVP에서 실제로 구현할지 여부
