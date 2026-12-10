import "server-only";
import { prisma } from "@/lib/prisma";

/**
 * The blog category that feeds the «الأخبار والشراكات» page (`/news`).
 *
 * The dashboard has no screen for blog categories, so the newsroom's category
 * is made here, once, the first time an editor opens the blog editor: then
 * «الأخبار والشراكات» is in its «تصنيف المقال» list, and a post filed under it
 * shows on the news page. Only ever adds the category; never changes or
 * removes one.
 */

/** Slugs and names that already mean "the newsroom" (matched by `listNews`). */
export const NEWS_CATEGORY_KEYS = ["news", "akhbar", "الأخبار", "اخبار", "الأخبار والشراكات"];

const NEWS_CATEGORY = {
  name: "الأخبار والشراكات",
  slug: "news",
  translations: [
    { locale: "en", name: "News & partnerships", slug: "news" },
    { locale: "tr", name: "Haberler ve ortaklıklar", slug: "haberler" },
    { locale: "sq", name: "Lajme dhe partneritete", slug: "lajme" },
  ],
};

export async function findNewsCategoryId(): Promise<string | null> {
  const row = await prisma.postCategory.findFirst({
    where: { OR: [{ slug: { in: NEWS_CATEGORY_KEYS } }, { name: { in: NEWS_CATEGORY_KEYS } }] },
    select: { id: true },
  });
  return row?.id ?? null;
}

/** The newsroom category's id, creating it if no category means "news" yet. */
export async function ensureNewsCategory(): Promise<string | null> {
  try {
    const existing = await findNewsCategoryId();
    if (existing) return existing;
    const created = await prisma.postCategory.create({
      data: {
        name: NEWS_CATEGORY.name,
        slug: NEWS_CATEGORY.slug,
        translations: { create: NEWS_CATEGORY.translations },
      },
      select: { id: true },
    });
    return created.id;
  } catch (e) {
    /* Two editors opening the blog at once: the second create hits the unique
       name; the category exists either way. */
    console.error("ensureNewsCategory:", e);
    return findNewsCategoryId().catch(() => null);
  }
}
