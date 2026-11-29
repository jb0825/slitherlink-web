import { App } from "@/ui/app/App";
import { faqs, jsonLdScript, RULES, SITE_DESCRIPTION } from "@/seo/site";

export default function Home() {
  return (
    <>
      {/* 구조화 데이터: 검색 엔진·AI 답변 엔진이 앱 정보와 자주 묻는 질문을 읽는다 */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript() }} />
      <App />
      {/* 게임은 JavaScript가 필요하다. JS를 끈 사용자·크롤러에게는 소개와 규칙을 보여준다 */}
      <noscript>
        <section lang="ko">
          <h2>슬리더 링크 (Slitherlink)</h2>
          <p>{SITE_DESCRIPTION}</p>
          <p>이 게임을 플레이하려면 JavaScript를 켜 주세요.</p>
          <h3>규칙</h3>
          <ol>
            {RULES.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ol>
          <h3>자주 묻는 질문</h3>
          <dl>
            {faqs().map((f) => (
              <div key={f.question}>
                <dt>{f.question}</dt>
                <dd>{f.answer}</dd>
              </div>
            ))}
          </dl>
        </section>
      </noscript>
    </>
  );
}
