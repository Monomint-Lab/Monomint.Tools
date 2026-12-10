# Monomint.Tools — LeakFinder (고정비·구독 누수 진단기)

`https://monomint-lab.github.io/Monomint.Tools/`

구독·통신비·배달·카페·카드 연회비·보험·멤버십을 체크하면 월/연/5년·10년 기회비용이
바로 나오는 무료 도구. 서버·로그인·DB 없이 100% 브라우저 JavaScript로 동작하고,
입력값은 `localStorage`에만 남는다. 결과는 URL 해시(`#s=`)로 공유한다.

## 파일

| 파일 | 역할 |
| --- | --- |
| `index.html` | 진단기 (입력·결과·실행 플랜·체크리스트) |
| `guide.html` | SEO·애드센스 대비 가이드 (사례 3·비교표·FAQ 6, FAQPage JSON-LD) |
| `app.js` | 계산·SVG 차트·링크/이미지 공유 |
| `style.css` | 페이지 레이아웃 (토큰·셸은 `assets/brand.css`) |
| `assets/brand.css` | MonoMint 디자인 시스템 (Web-Arcade와 동일, v1.9.1) |
| `sitemap.xml` · `robots.txt` | 검색엔진 |

요금 기본값은 2026년 12월 공시 기준이며, 가정값(재약정 −8,000원, 자동차보험 −10%,
실손 −15%)은 화면에 "가정"으로 표시한다. 기회비용은 연 7% 월 복리 가정이며 투자 권유가 아니다.

## 이전 도구

2026-12-11 이전의 `promo_copy.html`·`quote_mate.html`·`review_reply.html`(AI 문구 도구)은
이 진단기로 전면 교체되며 저장소에서 제거되었다.
