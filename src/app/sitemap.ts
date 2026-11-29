import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/seo/site";

export const dynamic = "force-static";

/** 페이지는 게임 화면 하나뿐이다(통계·도움말은 같은 페이지 안의 화면). */
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: absoluteUrl(""), changeFrequency: "weekly", priority: 1 }];
}
