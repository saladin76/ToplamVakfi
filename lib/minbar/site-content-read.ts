import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import { messagesFor } from "@/i18n/locale-messages";
import { listProjects } from "./projects";
import { FIELD_PHOTOS } from "./achievements";
import {
  CONTENT_LOCALES,
  parseHomeContent,
  parsePartners,
  pickText,
  storyCardView,
  type FieldPhoto,
  type FieldPhotoView,
  type HomeContentConfig,
  type StoryCard,
  type StoryCardView,
  type PartnerItem,
  type PartnersConfig,
  type PartnerView,
} from "./site-content";

/**
 * Server reads of the dashboard-edited site content (`site-content.ts`).
 * A database that is down yields the defaults: the pages still render as they
 * did before anything was edited.
 */

async function readSettings(): Promise<{ homeContent: unknown; partners: unknown }> {
  try {
    const row = await prisma.globalSettings.findFirst({
      orderBy: { createdAt: "asc" },
      select: { homeContent: true, partners: true },
    });
    return { homeContent: row?.homeContent ?? null, partners: row?.partners ?? null };
  } catch (e) {
    console.error("site-content read:", e);
    return { homeContent: null, partners: null };
  }
}

export async function readHomeContent(): Promise<HomeContentConfig> {
  return parseHomeContent((await readSettings()).homeContent);
}

export async function readPartnersConfig(): Promise<PartnersConfig | null> {
  return parsePartners((await readSettings()).partners);
}

/** Cached under the homepage tag: the dashboard's Save refreshes every page that shows it. */
export const readHomeContentCached = unstable_cache(readHomeContent, ["tv-home-content"], { revalidate: 60, tags: ["minbar-home"] });
export const readPartnersConfigCached = unstable_cache(readPartnersConfig, ["tv-partners"], { revalidate: 60, tags: ["minbar-home"] });

const DEFAULT_PARTNER_KEYS = ["p1", "p2", "p3", "p4", "p5", "p6", "p7"] as const;

/** Today's partners from the translations, in the editable shape (the dashboard's starting list). */
export function defaultPartnerItems(): PartnerItem[] {
  return DEFAULT_PARTNER_KEYS.map((key) => {
    const text: PartnerItem["text"] = {};
    for (const locale of CONTENT_LOCALES) {
      const partner = ((messagesFor(locale).partner ?? {}) as Record<string, unknown>)[key] as Record<string, string> | undefined;
      if (partner?.name) text[locale] = { name: partner.name, text: partner.text ?? "", country: partner.country ?? "" };
    }
    return { id: key, logo: null, url: null, text };
  });
}

/** The partners as the public pages draw them, in this language. */
export async function readPartnerViews(locale: string): Promise<PartnerView[]> {
  const config = await readPartnersConfigCached();
  const items = config?.items.length ? config.items : defaultPartnerItems();
  return items.map((item) => ({
    id: item.id,
    name: pickText(item.text, locale, "name") ?? "",
    text: pickText(item.text, locale, "text") ?? "",
    country: pickText(item.text, locale, "country") ?? "",
    logo: item.logo,
    url: item.url,
  }));
}

// ── Project stories and the «من الميدان» grid ─────────────────────────────────

type ProjectRef = { slug: string; image: string | null };

/**
 * The published campaigns these stories and photos link to, by id, with this
 * language's slug and the campaign's own photo. One cached list read, not a
 * query per card; a campaign switched off or deleted simply drops its link.
 */
async function projectRefs(ids: Array<string | null>, locale: string): Promise<Map<string, ProjectRef>> {
  const wanted = new Set(ids.filter((id): id is string => Boolean(id)));
  const refs = new Map<string, ProjectRef>();
  if (!wanted.size) return refs;
  try {
    for (const project of await listProjects(locale)) {
      if (wanted.has(project.id)) refs.set(project.id, { slug: project.slug, image: project.image ?? null });
    }
  } catch (e) {
    console.error("site-content projectRefs:", e);
  }
  return refs;
}

/**
 * «قصص من مشاريعنا» as the dashboard lists them, in this language. Empty when
 * the dashboard has none: each page then shows its own translated story.
 */
export async function readStoryCards(locale: string, content?: HomeContentConfig): Promise<StoryCardView[]> {
  const cards = (content ?? (await readHomeContentCached())).stories ?? [];
  if (!cards.length) return [];
  const refs = await projectRefs(cards.map((card) => card.campaignId), locale);
  return cards
    .map((card) => storyCardView(card, locale, card.campaignId ? refs.get(card.campaignId) ?? null : null))
    .filter((card): card is StoryCardView => card !== null);
}

/** Today's «من الميدان» photos from the translations, in the editable shape (the dashboard's starting list). */
export function defaultFieldPhotos(): FieldPhoto[] {
  return FIELD_PHOTOS.map((photo) => {
    const text: FieldPhoto["text"] = {};
    for (const locale of CONTENT_LOCALES) {
      const field = ((messagesFor(locale).tvImpact ?? {}) as Record<string, unknown>).field as Record<string, string> | undefined;
      if (field?.[photo.id]) text[locale] = { caption: field[photo.id] };
    }
    return { id: photo.id, image: photo.image, text, campaignId: null };
  });
}

/** The «من الميدان» grid as the achievements page draws it, in this language. */
export async function readFieldPhotoViews(locale: string): Promise<FieldPhotoView[]> {
  const stored = (await readHomeContentCached()).fieldPhotos;
  const photos = stored ?? defaultFieldPhotos();
  const refs = await projectRefs(photos.map((photo) => photo.campaignId), locale);
  return photos
    .filter((photo): photo is FieldPhoto & { image: string } => Boolean(photo.image))
    .map((photo) => ({
      id: photo.id,
      image: photo.image,
      caption: pickText(photo.text, locale, "caption") ?? "",
      projectSlug: photo.campaignId ? refs.get(photo.campaignId)?.slug ?? null : null,
    }));
}

/** The stories page's own translated story, in the editable shape (the dashboard's starting list). */
export function defaultStoryCards(): StoryCard[] {
  const text: StoryCard["text"] = {};
  for (const locale of CONTENT_LOCALES) {
    const story = (((messagesFor(locale).tvStories ?? {}) as Record<string, unknown>).story1 ?? {}) as Record<string, string>;
    if (story.title) text[locale] = { title: story.title, text: story.text ?? "", tag: story.tag ?? "" };
  }
  return [{ id: "s1", text, image: null, campaignId: null }];
}

/** The homepage content with the site's own stories and photos filled in where nothing is saved yet. */
export function withContentDefaults(content: HomeContentConfig): HomeContentConfig {
  return {
    ...content,
    stories: content.stories ?? defaultStoryCards(),
    fieldPhotos: content.fieldPhotos ?? defaultFieldPhotos(),
  };
}
