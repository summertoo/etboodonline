export type NewsCategory = "game-release" | "ai-daily" | "hot-news";

export const newsCategoryMeta: Record<
  NewsCategory,
  {
    label: { zh: string; en: string };
    badgeClassName: string;
  }
> = {
  "game-release": {
    label: { zh: "游戏上线", en: "Game Release" },
    badgeClassName: "bg-orange-50 text-orange-700",
  },
  "ai-daily": {
    label: { zh: "AI 日报", en: "AI Daily" },
    badgeClassName: "bg-orange-50 text-orange-700",
  },
  "hot-news": {
    label: { zh: "热点新闻", en: "Hot News" },
    badgeClassName: "bg-rose-50 text-rose-700",
  },
};
