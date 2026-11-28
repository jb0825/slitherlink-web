// 퍼즐 생성 Web Worker (AGENTS.md §5.4). 메인 스레드는 client.ts의 래퍼로만 사용한다.

import { handleMessage } from "./protocol";

self.addEventListener("message", (event: MessageEvent<unknown>) => {
  self.postMessage(handleMessage(event.data));
});
