# HANDOFF · Monomint.Tools (LeakFinder · N빵 정산)

1. **인계**: 햄찌 초안 → 소피1(저장소 주인)·여왕1 · 2026-12-21 (소피는 2027-01-08부터 빠짐)
2. **지금 상태**: main `a68d4a8` · LeakFinder 화면 pill v2.2.0(`index.html`·`guide.html`, `tools/qa.py` `VERSION`) · N빵 정산 `split-bill/` pill v1.0.1(`SPLIT_VERSION`) · 공개·Pages 켜짐
3. **끝낸 것**: N빵 정산 계산기(#10)와 가이드 영어 링크 수정(#12), 쿠팡 와우 해지 죽은 링크 교체(#11), 듀엣 절감 3원칙·Explore(Haiku)(#13), 공용 스킬 경량판 2종(`.claude/skills`, #14)
4. **하다 만 것**: 없음 (이 문서 PR 말고 열린 PR 0건, 남은 `claude/*` 브랜치는 옛 작업 기록용)
5. **다음 할 일**: ① `CLAUDE.md` §6의 낡은 문구(“진단기 한 개만”·pill `v2.1.0`)를 지금 기준(LeakFinder v2.2.0 + `split-bill/` v1.0.1)으로 맞추기 ② 고장·죽은 해지 링크 신고가 오면 그것만 수리
6. **주의**: pill을 올리면 `tools/qa.py`의 `VERSION`(LeakFinder) 또는 `SPLIT_VERSION`(N빵)과 README 제목을 같은 커밋에서 맞춥니다(CHANGELOG 없음). 점수식·등급 경계(S 88+ · A 78+ · B 64+ · C 48+)와 30초 퀵 진단 기본 화면은 제품 계약이라 되돌리지 않습니다. 입력값은 `localStorage`·`#s=` 해시 밖으로 내보내지 않습니다.
7. **검증**: `node split-bill/tests/calc.test.js` · `python3 tools/qa.py` (CI `.github/workflows/ci.yml`과 같은 순서, 배포 후 `python3 tools/qa.py --live`)
8. **노션 인계서**: 「운영 규칙 (협업 브릿지)」 아래 「소피 인수인계 · 12-20」
