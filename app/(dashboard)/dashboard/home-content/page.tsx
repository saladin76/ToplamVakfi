"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import { ArrowDown, ArrowUp, ExternalLink, Images, Loader2, Plus, RefreshCw, Save, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { errorMessage } from "@/lib/dashboard/client-error-message";
import {
  CONTENT_LOCALES,
  DEFAULT_HOME_CONTENT,
  MAX_FIELD_PHOTOS,
  MAX_HERO_IMAGES,
  MAX_STORIES,
  type FieldPhoto,
  type HomeContentConfig,
  type LocalizedFields,
  type StoryCard,
  type StoryTextField,
} from "@/lib/minbar/site-content";
import { ImageUploadField } from "../_components/ImageUploadField";
import { SiteVideoField } from "../_components/SiteVideoField";
import { ContentTranslationTabs, type TranslationField, type TranslationMap } from "../_components/ContentTranslationTabs";
import { dashDir, dt } from "@/lib/dashboard/i18n";
import {
  FIELD_PHOTO_LABELS,
  FieldPhotosEditor,
  STORY_CARD_LABELS,
  StoryCardsEditor,
  fromListRow,
  toListRow,
  type CampaignOption,
  type ListRow,
} from "./_components/ListEditors";

/**
 * The homepage's editable content, one Save for all of it:
 *  - the slider pictures at the top of the homepage (upload, replace, remove, order);
 *  - the «قصص من الواقع» section: its headings, and the video in its box
 *    (YouTube or an uploaded file);
 *  - the project stories («قصص من مشاريعنا»): the stories page lists them
 *    all, the homepage shows the first and steps through the rest;
 *  - the video box of the stories page («أناس حقيقيون تغيّرت حياتهم»);
 *  - the «من الميدان» photo grid of the achievements page.
 * Anything left empty keeps what the site shows today.
 */

/** The section's own wording; each story's name and text live in the stories list below. */
const SECTION_TEXT_FIELDS = ["title", "lead", "storyTitle", "watch", "caption"] as const satisfies readonly StoryTextField[];
type SectionTextField = (typeof SECTION_TEXT_FIELDS)[number];

const STORY_LABELS: Record<SectionTextField, { label: string; multiline?: boolean }> = {
  get title() { return { label: dt("عنوان القسم") }; },
  get lead() { return { label: dt("وصف القسم"), multiline: true }; },
  get storyTitle() { return { label: dt("العنوان فوق القصة") }; },
  get watch() { return { label: dt("نص زر مشاهدة الفيديو") }; },
  get caption() { return { label: dt("العبارة فوق الفيديو") }; },
};

const STORY_FIELDS: TranslationField[] = SECTION_TEXT_FIELDS.map((name) => ({ name, ...STORY_LABELS[name] }));
const STORY_CARD_KEYS = STORY_CARD_LABELS.map((f) => f.name);
const FIELD_PHOTO_KEYS = FIELD_PHOTO_LABELS.map((f) => f.name);

/** The Arabic master fields plus the other languages, as the tabs edit them. */
function splitText(text: LocalizedFields<StoryTextField>): { ar: Record<string, string>; others: TranslationMap } {
  const ar = Object.fromEntries(SECTION_TEXT_FIELDS.map((f) => [f, text.ar?.[f] ?? ""]));
  const others: TranslationMap = {};
  for (const locale of CONTENT_LOCALES) {
    if (locale === "ar") continue;
    others[locale] = Object.fromEntries(SECTION_TEXT_FIELDS.map((f) => [f, text[locale]?.[f] ?? ""]));
  }
  return { ar, others };
}

function joinText(ar: Record<string, string>, others: TranslationMap): LocalizedFields<StoryTextField> {
  const out: LocalizedFields<StoryTextField> = {};
  const rows: Record<string, Record<string, string>> = { ar, ...others };
  for (const locale of CONTENT_LOCALES) {
    const row = rows[locale] ?? {};
    const kept = Object.fromEntries(SECTION_TEXT_FIELDS.filter((f) => (row[f] ?? "").trim()).map((f) => [f, row[f].trim()]));
    if (Object.keys(kept).length) out[locale] = kept;
  }
  return out;
}

export default function HomeContentPage() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(0);
  const [config, setConfig] = useState<HomeContentConfig>(structuredClone(DEFAULT_HOME_CONTENT));
  const [arText, setArText] = useState<Record<string, string>>({});
  const [otherText, setOtherText] = useState<TranslationMap>({});
  const [placeholders, setPlaceholders] = useState<Record<string, string>>({});
  const [campaigns, setCampaigns] = useState<CampaignOption[]>([]);
  const [storyRows, setStoryRows] = useState<ListRow[]>([]);
  const [photoRows, setPhotoRows] = useState<ListRow[]>([]);

  const load = async () => {
    setLoading(true);
    try {
      const [{ data }, list] = await Promise.all([
        axios.get("/api/site-content"),
        axios.get("/api/campaigns/all").catch(() => ({ data: [] })),
      ]);
      const home = data.home as HomeContentConfig;
      setConfig(home);
      const { ar, others } = splitText(home.story.text);
      setArText(ar);
      setOtherText(others);
      setPlaceholders(data.storyDefaults ?? {});
      setStoryRows((home.stories ?? []).map((card) => toListRow(card, STORY_CARD_KEYS)));
      setPhotoRows((home.fieldPhotos ?? []).map((photo) => toListRow(photo, FIELD_PHOTO_KEYS)));
      setCampaigns((list.data as Array<{ id: string; title: string }>).map((c) => ({ id: c.id, title: c.title })));
    } catch (e) {
      toast({ title: dt("تعذّر التحميل"), description: errorMessage(e, dt("حدث خطأ غير متوقع")), variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const trackUpload = (busy: boolean) => setUploading((n) => Math.max(0, n + (busy ? 1 : -1)));

  const setHero = (images: string[]) => setConfig((c) => ({ ...c, heroImages: images }));
  const moveHero = (index: number, delta: number) => {
    const next = [...config.heroImages];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setHero(next);
  };

  const setStory = (patch: Partial<HomeContentConfig["story"]>) => setConfig((c) => ({ ...c, story: { ...c.story, ...patch } }));

  const save = async () => {
    setSaving(true);
    try {
      const value: HomeContentConfig = {
        ...config,
        heroImages: config.heroImages.filter(Boolean),
        /* The story's own name, text, picture and project now live in `stories`. */
        story: { ...config.story, text: joinText(arText, otherText), image: null, campaignId: null },
        stories: storyRows.map((row) => fromListRow(row, STORY_CARD_KEYS) as StoryCard),
        fieldPhotos: photoRows.map((row) => fromListRow(row, FIELD_PHOTO_KEYS) as FieldPhoto),
      };
      const { data } = await axios.put("/api/site-content", { section: "home", value });
      const home = data.home as HomeContentConfig;
      setConfig(home);
      setStoryRows((home.stories ?? []).map((card) => toListRow(card, STORY_CARD_KEYS)));
      setPhotoRows((home.fieldPhotos ?? []).map((photo) => toListRow(photo, FIELD_PHOTO_KEYS)));
      toast({ title: dt("تم الحفظ"), description: dt("تظهر التغييرات في الموقع خلال لحظات.") });
    } catch (e) {
      toast({ title: dt("تعذّر الحفظ"), description: errorMessage(e, dt("حدث خطأ غير متوقع")), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <div className="space-y-6" dir={dashDir()}>
      <PageHeader
        title={dt("محتوى الصفحة الرئيسية")}
        description={dt("صور السلايدر، قسم «قصص من الواقع» وفيديوه، قصص المشاريع، فيديو صفحة القصص، وصور «من الميدان». ما يُترك فارغًا يبقى كما هو في الموقع.")}
        icon={Images}
        actions={
          <>
            <Button variant="outline" asChild>
              <a href="/ar" target="_blank" rel="noreferrer">
                <ExternalLink className="h-4 w-4 ms-2" />
                {dt("معاينة")}
              </a>
            </Button>
            <Button variant="outline" onClick={() => void load()} disabled={saving}>
              <RefreshCw className="h-4 w-4 ms-2" />
              {dt("تحديث")}
            </Button>
            <Button onClick={save} disabled={saving || uploading > 0}>
              {saving ? <Loader2 className="h-4 w-4 ms-2 animate-spin" /> : <Save className="h-4 w-4 ms-2" />}
              {dt("حفظ")}
            </Button>
          </>
        }
      />

      {/* ── Slider ─────────────────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle>{dt("صور السلايدر الرئيسي")}</CardTitle>
          <CardDescription>
            {dt("الصور التي تتبدّل أعلى الصفحة الرئيسية، بالترتيب الظاهر هنا. بلا صور يعرض الموقع صور المشاريع كما هو الآن.")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {config.heroImages.map((src, index) => (
            <div key={`${index}-${src}`} className="flex flex-wrap items-end gap-3 rounded-xl border p-3">
              <ImageUploadField
                label={dt("الصورة {0}", [index + 1])}
                value={src}
                onChange={(url) => {
                  const next = [...config.heroImages];
                  next[index] = url;
                  setHero(next);
                }}
                onUploadingChange={trackUpload}
                previewClass="w-56 h-32"
              />
              <div className="flex gap-1">
                <Button type="button" variant="outline" size="icon" onClick={() => moveHero(index, -1)} disabled={index === 0} aria-label={dt("للأعلى")}>
                  <ArrowUp className="h-4 w-4" />
                </Button>
                <Button type="button" variant="outline" size="icon" onClick={() => moveHero(index, 1)} disabled={index === config.heroImages.length - 1} aria-label={dt("للأسفل")}>
                  <ArrowDown className="h-4 w-4" />
                </Button>
                <Button type="button" variant="outline" size="icon" onClick={() => setHero(config.heroImages.filter((_, i) => i !== index))} aria-label={dt("حذف")}>
                  <Trash2 className="h-4 w-4 text-red-600" />
                </Button>
              </div>
            </div>
          ))}
          {config.heroImages.length < MAX_HERO_IMAGES ? (
            <Button type="button" variant="outline" onClick={() => setHero([...config.heroImages, ""])}>
              <Plus className="h-4 w-4 ms-2" />
              {dt("إضافة صورة")}
            </Button>
          ) : null}
        </CardContent>
      </Card>

      {/* ── Featured story ─────────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle>{dt("قسم «قصص من الواقع» في الصفحة الرئيسية")}</CardTitle>
          <CardDescription>{dt("عناوين القسم والفيديو بجانب القصة. القصص نفسها تُدار في «قصص من مشاريعنا» أدناه.")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-4 md:grid-cols-2">
            {STORY_FIELDS.map((field) => (
              <div key={field.name} className={field.multiline ? "space-y-2 md:col-span-2" : "space-y-2"}>
                <Label>{field.label} ({dt("العربية")})</Label>
                {field.multiline ? (
                  <Textarea
                    rows={3}
                    value={arText[field.name] ?? ""}
                    placeholder={placeholders[field.name] ?? ""}
                    onChange={(e) => setArText((t) => ({ ...t, [field.name]: e.target.value }))}
                  />
                ) : (
                  <Input
                    value={arText[field.name] ?? ""}
                    placeholder={placeholders[field.name] ?? ""}
                    onChange={(e) => setArText((t) => ({ ...t, [field.name]: e.target.value }))}
                  />
                )}
              </div>
            ))}
          </div>
          <ContentTranslationTabs fields={STORY_FIELDS} value={otherText} onChange={setOtherText} requiredField="storyTitle" source={arText} itemLabel="story" />

          <div className="grid gap-5 md:grid-cols-2">
            <SiteVideoField label={dt("فيديو القصة")} value={config.story.video} onChange={(video) => setStory({ video })} />
            <ImageUploadField label={dt("صورة غلاف الفيديو")} value={config.story.videoCover ?? ""} onChange={(url) => setStory({ videoCover: url || null })} onUploadingChange={trackUpload} previewClass="w-56 h-36" />
          </div>
        </CardContent>
      </Card>

      {/* ── Project stories ────────────────────────────────────────────── */}
      <StoryCardsEditor rows={storyRows} onChange={setStoryRows} campaigns={campaigns} max={MAX_STORIES} onUploadingChange={trackUpload} />

      {/* ── Stories page video ─────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle>{dt("فيديو «أناس حقيقيون تغيّرت حياتهم»")}</CardTitle>
          <CardDescription>{dt("الفيديو في صفحة القصص: رابط يوتيوب يُشغَّل داخل المربع، وصورة الغلاف. زر «قناتنا على يوتيوب» يبقى يفتح القناة.")}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5 md:grid-cols-2">
          <SiteVideoField
            label={dt("رابط فيديو يوتيوب")}
            allowUpload={false}
            value={config.storiesVideo.url ? { kind: "youtube", url: config.storiesVideo.url } : null}
            onChange={(video) => setConfig((c) => ({ ...c, storiesVideo: { ...c.storiesVideo, url: video?.url ?? null } }))}
          />
          <ImageUploadField
            label={dt("صورة الغلاف")}
            value={config.storiesVideo.cover ?? ""}
            onChange={(url) => setConfig((c) => ({ ...c, storiesVideo: { ...c.storiesVideo, cover: url || null } }))}
            onUploadingChange={trackUpload}
            previewClass="w-56 h-36"
          />
        </CardContent>
      </Card>

      {/* ── «من الميدان» ───────────────────────────────────────────────── */}
      <FieldPhotosEditor rows={photoRows} onChange={setPhotoRows} campaigns={campaigns} max={MAX_FIELD_PHOTOS} onUploadingChange={trackUpload} />

      <div className="flex justify-end pb-6">
        <Button onClick={save} disabled={saving || uploading > 0} size="lg">
          {saving ? <Loader2 className="h-4 w-4 ms-2 animate-spin" /> : <Save className="h-4 w-4 ms-2" />}
          {dt("حفظ")}
        </Button>
      </div>
    </div>
  );
}
