"use client";

import type { ReactNode } from "react";
import { enabledSizes } from "@/core/config";
import { NONE } from "@/core/grid";
import { boardExtent } from "@/ui/board/geometry";
import { SvgBoard } from "@/ui/board/SvgBoard";
import appStyles from "@/ui/app/App.module.css";
import {
  ChartIcon,
  CheckIcon,
  CrossIcon,
  EyeIcon,
  FitIcon,
  HelpIcon,
  LineIcon,
  MoonIcon,
  PauseIcon,
  ReplayIcon,
  ResetIcon,
  UndoIcon,
  SidebarIcon,
  SizeIcon,
  SunIcon,
  SystemIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from "@/ui/icons/Icons";
import { DEVELOPER_EMAIL, DEVELOPER_SITE_LABEL, DEVELOPER_SITE_URL } from "./contact";
import { clueColorExamples, ruleExamples, type ExampleBoard } from "./examples";
import styles from "./HelpView.module.css";

// 예시 보드는 바뀌지 않으므로 모듈을 불러올 때 한 번만 만든다
const RULE_EXAMPLES = ruleExamples();
const CLUE_EXAMPLES = clueColorExamples();

/** 크기 메뉴 설명의 범위: "5×5~30×30" (활성 크기의 처음과 끝, §8) */
const SIZES = enabledSizes();
const sizeRange =
  SIZES.length > 1
    ? `${SIZES[0]}×${SIZES[0]}~${SIZES.at(-1)}×${SIZES.at(-1)}`
    : `${SIZES[0]}×${SIZES[0]}`;

/**
 * 도움말 화면 (§3.10): 게임 규칙, 조작, 숫자 색, 버튼 설명, 개발자 연락처.
 * 예시 보드는 게임 보드와 같은 SvgBoard를 읽기 전용으로 쓰고, 버튼 설명은 실제 버튼과 같은 아이콘을 쓴다.
 * 폭·간격은 통계 화면과 같다(--size-content에서 멈추고 가운데).
 */
export function HelpView() {
  return (
    <article className={styles.help} aria-labelledby="help-heading">
      <h2 id="help-heading" className={`${appStyles.viewTitle} ${styles.title}`}>
        도움말
      </h2>

      <section className={styles.section} aria-labelledby="help-rules">
        <h3 id="help-rules" className={styles.sectionTitle}>
          규칙
        </h3>
        <ol className={styles.rules}>
          <li>점과 점 사이에 선을 그어 하나의 닫힌 루프를 만듭니다.</li>
          <li>루프는 갈라지거나 교차하지 않습니다. 모든 점에는 선이 0개 또는 2개 연결됩니다.</li>
          <li>루프는 정확히 하나여야 합니다. 떨어진 루프가 둘 이상이면 정답이 아닙니다.</li>
          <li>숫자가 있는 칸은 네 변 중 선이 그어진 변의 개수가 숫자와 같아야 합니다.</li>
          <li>숫자가 없는 칸에는 제약이 없습니다.</li>
        </ol>
        <p className={styles.note}>
          모든 퍼즐은 정답이 정확히 하나이며, 추측 없이 논리만으로 풀 수 있습니다.
        </p>
        <ul className={styles.examples} aria-label="규칙 예시">
          {RULE_EXAMPLES.map((ex) => (
            <Example key={ex.key} example={ex} verdict />
          ))}
        </ul>
      </section>

      <section className={styles.section} aria-labelledby="help-controls">
        <h3 id="help-controls" className={styles.sectionTitle}>
          조작
        </h3>
        <p className={styles.note}>
          보드 아래의 토글로 그릴 표시를 고릅니다. 변(점과 점 사이) 근처 아무 곳이나 누르면 가장
          가까운 변이 선택됩니다.
        </p>
        <ul className={styles.items}>
          <Item icon={<LineIcon />} name="선 그리기">
            빈 변을 누르면 선을 긋습니다.
          </Item>
          <Item icon={<CrossIcon />} name="X 그리기">
            빈 변을 누르면 X를 표시합니다. X는 “여기에는 선이 없다”는 메모일 뿐이며 정답 판정에
            영향을 주지 않습니다.
          </Item>
        </ul>
        <p className={styles.note}>
          이미 선이나 X가 있는 변을 누르면 모드와 상관없이 지워집니다. 선을 X로 바꾸려면 지운 뒤
          다시 누릅니다.
        </p>
      </section>

      <section className={styles.section} aria-labelledby="help-clues">
        <h3 id="help-clues" className={styles.sectionTitle}>
          숫자 색
        </h3>
        <p className={styles.note}>
          숫자 색은 그 칸 주변에 그은 선의 개수를 알려 줍니다. 충족은 “이 칸은 선이 다 찼다”는 뜻일
          뿐 정답이라는 뜻은 아닙니다.
        </p>
        <ul className={styles.examples} aria-label="숫자 색 예시">
          {CLUE_EXAMPLES.map((ex) => (
            <Example key={ex.key} example={ex} />
          ))}
        </ul>
      </section>

      <section className={styles.section} aria-labelledby="help-buttons">
        <h3 id="help-buttons" className={styles.sectionTitle}>
          버튼
        </h3>
        <ul className={styles.items}>
          <Item icon={<SizeIcon n={5} />} name="크기 메뉴">
            메뉴에서 크기({sizeRange})를 고르면 그 크기의 새 게임을 시작합니다. 난이도는 쉬움, 입력
            모드는 선 그리기로 돌아갑니다.
          </Item>
          <Item chip="쉬움 · 어려움" name="난이도">
            쉬움은 기본 추론만으로, 어려움은 더 깊은 추론이 있어야 풀립니다. 고르면 그 난이도로 새
            게임을 시작합니다.
          </Item>
          <Item chip="새 게임" primary name="새 게임">
            같은 크기·난이도로 새 퍼즐을 시작합니다.
          </Item>
          <Item icon={<PauseIcon />} name="일시정지">
            시간을 멈추고 보드를 잠급니다. “계속하기”를 누르면 이어서 풉니다.
          </Item>
          <Item icon={<UndoIcon />} name="되돌리기">
            마지막으로 그리거나 지운 선·X를 하나씩 취소합니다. 초기화도 되돌릴 수 있습니다(시간은
            그대로). 키보드에서는 Ctrl+Z(⌘+Z)입니다.
          </Item>
          <Item icon={<EyeIcon />} name="정답 확인">
            한 번 더 확인한 뒤 정답 선을 보여 주고 퍼즐을 끝냅니다. 그 퍼즐은 클리어로 세지
            않습니다. 다시 풀려면 “다시 풀기”를 누릅니다.
          </Item>
          <Item icon={<ResetIcon />} name="초기화">
            한 번 더 확인한 뒤 같은 퍼즐의 선·X를 모두 지우고 시간을 0으로 되돌립니다.
          </Item>
          <Item icon={<ReplayIcon />} name="다시 풀기">
            클리어했거나 정답을 본 퍼즐에서 초기화 자리에 나옵니다. 같은 퍼즐을 처음부터 새로
            풉니다. 새 시도로 보고 플레이·클리어 횟수를 다시 셉니다.
          </Item>
          <Item
            icons={[<ZoomOutIcon key="o" />, <ZoomInIcon key="i" />, <FitIcon key="f" />]}
            name="축소·확대·맞춤"
          >
            칸이 작아 누르기 어려운 화면(작은 화면의 10×10, 큰 크기 등)에서만 보드 아래에 나옵니다.
            두 손가락으로 벌리거나 마우스 휠로도 확대하고, 확대한 보드는 끌어서 옮깁니다. 맞춤은
            보드 전체를 다시 보여 줍니다.
          </Item>
          <Item icon={<ChartIcon />} name="통계">
            크기·난이도별 플레이 횟수와 클리어 횟수를 봅니다.
          </Item>
          <Item icon={<HelpIcon />} name="도움말">
            이 화면입니다.
          </Item>
          <Item
            icons={[<SunIcon key="l" />, <MoonIcon key="d" />, <SystemIcon key="s" />]}
            name="테마"
          >
            라이트·다크·자동(기기 설정을 따름) 중에서 고릅니다.
          </Item>
          <Item icon={<SidebarIcon />} name="메뉴 접기/펼치기">
            넓은 화면에서 왼쪽 메뉴를 아이콘만 보이게 접거나 다시 펼칩니다.
          </Item>
        </ul>
        <p className={styles.note}>
          진행 중인 퍼즐에 선이나 X가 있을 때 새 게임·크기·난이도를 바꾸면 한 번 확인합니다.
          통계·도움말을 보는 동안 시간은 멈추고, 게임 화면으로 돌아오면 이어서 풉니다.
        </p>
      </section>

      <section className={styles.section} aria-labelledby="help-developer">
        <h3 id="help-developer" className={styles.sectionTitle}>
          개발자
        </h3>
        <p className={styles.note}>
          문의나 의견은 이메일로 보내 주세요:{" "}
          <a className={styles.link} href={`mailto:${DEVELOPER_EMAIL}`}>
            {DEVELOPER_EMAIL}
          </a>
        </p>
        <p className={styles.note}>
          개발자 사이트:{" "}
          <a
            className={styles.link}
            href={DEVELOPER_SITE_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            {DEVELOPER_SITE_LABEL}
          </a>
        </p>
      </section>
    </article>
  );
}

function Example({ example: ex, verdict = false }: { example: ExampleBoard; verdict?: boolean }) {
  const { width, height } = boardExtent(ex.grid);
  return (
    <li className={styles.example}>
      <figure className={styles.figure}>
        <div className={styles.board} style={{ aspectRatio: `${width} / ${height}` }}>
          <SvgBoard
            grid={ex.grid}
            clues={ex.clues}
            clueStatuses={ex.clueStatuses}
            edges={ex.edges}
            status={ex.status}
            hoverEdge={NONE}
            hoverKind="line"
          />
        </div>
        <figcaption className={styles.caption}>
          {verdict && (
            <span className={ex.ok ? styles.ok : styles.bad}>
              {ex.ok ? (
                <CheckIcon className={styles.mark} />
              ) : (
                <CrossIcon className={styles.mark} />
              )}
              <span>{ex.ok ? "정답" : "오답"}</span>
            </span>
          )}
          <span>{ex.caption}</span>
        </figcaption>
      </figure>
    </li>
  );
}

function Item({
  icon,
  icons,
  chip,
  primary = false,
  name,
  children,
}: {
  icon?: ReactNode;
  icons?: ReactNode[];
  /** 아이콘 없이 글자만 있는 버튼: 버튼 모양의 글자로 보여준다 */
  chip?: string;
  primary?: boolean;
  name: string;
  children: ReactNode;
}) {
  const glyphs = icons ?? (icon ? [icon] : []);
  return (
    <li className={styles.item}>
      <span className={`${styles.key} ${primary ? styles.keyPrimary : ""}`} aria-hidden="true">
        {chip ??
          glyphs.map((g, i) => (
            <span key={i} className={styles.icon}>
              {g}
            </span>
          ))}
      </span>
      <span className={styles.itemText}>
        <strong className={styles.itemName}>{name}</strong>
        <span className={styles.itemDesc}>{children}</span>
      </span>
    </li>
  );
}
