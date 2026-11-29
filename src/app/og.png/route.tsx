import { ImageResponse } from "next/og";

// 공유 미리보기 이미지 (1200×630). 빌드 때 정적 파일 out/og.png로 만든다.
// opengraph-image 파일 규칙은 확장자 없는 파일을 내보내 정적 호스팅에서 Content-Type이 틀어질 수 있어
// 라우트 핸들러로 만들고 메타데이터(layout.tsx)에서 직접 가리킨다.
// 한글 글꼴을 싣지 않도록 이미지 안 글자는 영문만 쓴다(설명은 alt·메타데이터가 맡는다).
export const dynamic = "force-static";

const size = { width: 1200, height: 630 };

// 5×5 예시 보드: 정답 루프의 칸 안쪽 영역(1, 구멍·대각선 접촉 없음)과 힌트를 보여줄 칸(1)
const INSIDE = ["01100", "01110", "11010", "01010", "00000"];
const SHOW = ["01010", "10001", "00100", "10001", "01010"];

const CELL = 84;
const N = 5;
const BG = "#f6f5f1";
const INK = "#2b2a28";
const LINE = "#2f5fd0";

function inside(r: number, c: number) {
  return r >= 0 && c >= 0 && r < N && c < N && INSIDE[r][c] === "1";
}

/** 칸 둘레에서 루프가 지나가는 변의 개수 (= 힌트) */
function clue(r: number, c: number) {
  const me = inside(r, c);
  return [inside(r - 1, c), inside(r + 1, c), inside(r, c - 1), inside(r, c + 1)].filter(
    (v) => v !== me,
  ).length;
}

export function GET() {
  const edges: { x: number; y: number; w: number; h: number }[] = [];
  const t = 8;
  for (let r = 0; r <= N; r++)
    for (let c = 0; c < N; c++)
      if (inside(r - 1, c) !== inside(r, c))
        edges.push({ x: c * CELL, y: r * CELL - t / 2, w: CELL, h: t });
  for (let r = 0; r < N; r++)
    for (let c = 0; c <= N; c++)
      if (inside(r, c - 1) !== inside(r, c))
        edges.push({ x: c * CELL - t / 2, y: r * CELL, w: t, h: CELL });

  const board = N * CELL;
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0 88px",
        background: BG,
        color: INK,
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        <div style={{ fontSize: 88, fontWeight: 700, color: LINE }}>Slitherlink</div>
        <div style={{ fontSize: 32 }}>Logic loop puzzle · unique solution</div>
        <div style={{ fontSize: 30, opacity: 0.7 }}>5×5 to 30×30 · Easy / Hard · Free</div>
      </div>
      <div style={{ display: "flex", position: "relative", width: board, height: board }}>
        {edges.map((e, i) => (
          <div
            key={`e${i}`}
            style={{
              position: "absolute",
              left: e.x,
              top: e.y,
              width: e.w,
              height: e.h,
              background: LINE,
              borderRadius: 4,
            }}
          />
        ))}
        {Array.from({ length: (N + 1) * (N + 1) }, (_, i) => (
          <div
            key={`d${i}`}
            style={{
              position: "absolute",
              left: (i % (N + 1)) * CELL - 6,
              top: Math.floor(i / (N + 1)) * CELL - 6,
              width: 12,
              height: 12,
              borderRadius: 6,
              background: INK,
            }}
          />
        ))}
        {SHOW.flatMap((row, r) =>
          [...row].map((ch, c) =>
            ch === "0" ? null : (
              <div
                key={`c${r}-${c}`}
                style={{
                  position: "absolute",
                  left: c * CELL,
                  top: r * CELL,
                  width: CELL,
                  height: CELL,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 48,
                  fontWeight: 700,
                }}
              >
                {clue(r, c)}
              </div>
            ),
          ),
        )}
      </div>
    </div>,
    size,
  );
}
