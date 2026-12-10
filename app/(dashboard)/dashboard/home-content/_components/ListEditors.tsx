"use client";

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CONTENT_LOCALES, type LocalizedFields } from "@/lib/minbar/site-content";
import { ImageUploadField } from "../../_components/ImageUploadField";
import { ContentTranslationTabs, type TranslationField, type TranslationMap } from "../../_components/ContentTranslationTabs";
import { dt } from "@/lib/dashboard/i18n";

/**
 * The two list editors of the homepage-content page: the project stories
 * («قصص من مشاريعنا») and the «من الميدان» photo grid. Each entry is a picture,
 * an optional linked project, and its wording in Arabic plus the other
 * languages. Add, remove and reorder; the page's one Save stores them.
 */

/** One entry as the form edits it: Arabic master fields plus the other languages. */
export type ListRow = { id: string; image: string; campaignId: string; ar: Record<string, string>; others: TranslationMap };

export type CampaignOption = { id: string; title: string };

export function toListRow(
  entry: { id: string; image: string | null; campaignId: string | null; text: LocalizedFields<string> },
  fields: readonly string[]
): ListRow {
  const others: TranslationMap = {};
  for (const locale of CONTENT_LOCALES) {
    if (locale === "ar") continue;
    others[locale] = Object.fromEntries(fields.map((f) => [f, entry.text[locale]?.[f] ?? ""]));
  }
  return {
    id: entry.id,
    image: entry.image ?? "",
    campaignId: entry.campaignId ?? "",
    ar: Object.fromEntries(fields.map((f) => [f, entry.text.ar?.[f] ?? ""])),
    others,
  };
}

export function fromListRow(row: ListRow, fields: readonly string[]) {
  const text: LocalizedFields<string> = {};
  const all: Record<string, Record<string, string>> = { ar: row.ar, ...row.others };
  for (const locale of CONTENT_LOCALES) {
    const kept = Object.fromEntries(fields.filter((f) => (all[locale]?.[f] ?? "").trim()).map((f) => [f, all[locale][f].trim()]));
    if (Object.keys(kept).length) text[locale] = kept;
  }
  return { id: row.id, image: row.image || null, campaignId: row.campaignId || null, text };
}

const newId = (prefix: string) => `${prefix}${Date.now().toString(36)}`;

function CampaignSelect({ value, campaigns, onChange, emptyLabel }: { value: string; campaigns: CampaignOption[]; onChange: (id: string) => void; emptyLabel: string }) {
  return (
    <Select value={value || "none"} onValueChange={(v) => onChange(v === "none" ? "" : v)}>
      <SelectTrigger>
        <SelectValue placeholder={emptyLabel} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="none">{emptyLabel}</SelectItem>
        {campaigns.map((c) => (
          <SelectItem key={c.id} value={c.id}>
            {c.title}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function RowTools({ index, count, onMove, onRemove, confirmText }: { index: number; count: number; onMove: (delta: number) => void; onRemove: () => void; confirmText: string }) {
  return (
    <div className="flex gap-1">
      <Button type="button" variant="outline" size="icon" onClick={() => onMove(-1)} disabled={index === 0} aria-label={dt("للأعلى")}>
        <ArrowUp className="h-4 w-4" />
      </Button>
      <Button type="button" variant="outline" size="icon" onClick={() => onMove(1)} disabled={index === count - 1} aria-label={dt("للأسفل")}>
        <ArrowDown className="h-4 w-4" />
      </Button>
      <Button
        type="button"
        variant="outline"
        size="icon"
        onClick={() => {
          if (window.confirm(confirmText)) onRemove();
        }}
        aria-label={dt("حذف")}
      >
        <Trash2 className="h-4 w-4 text-red-600" />
      </Button>
    </div>
  );
}

function useListOps(rows: ListRow[], onChange: (rows: ListRow[]) => void) {
  return {
    update: (index: number, patch: Partial<ListRow>) => onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row))),
    move: (index: number, delta: number) => {
      const target = index + delta;
      if (target < 0 || target >= rows.length) return;
      const next = [...rows];
      [next[index], next[target]] = [next[target], next[index]];
      onChange(next);
    },
    remove: (index: number) => onChange(rows.filter((_, i) => i !== index)),
  };
}

// ── «قصص من مشاريعنا» ─────────────────────────────────────────────────────────

export const STORY_CARD_LABELS: TranslationField[] = [
  { name: "title", get label() { return dt("اسم المشروع ومكانه"); } },
  { name: "text", get label() { return dt("نص القصة"); }, multiline: true },
  { name: "tag", get label() { return dt("الوسم على الصورة (اختياري)"); } },
];

export function StoryCardsEditor({
  rows,
  onChange,
  campaigns,
  max,
  onUploadingChange,
}: {
  rows: ListRow[];
  onChange: (rows: ListRow[]) => void;
  campaigns: CampaignOption[];
  max: number;
  onUploadingChange: (busy: boolean) => void;
}) {
  const { update, move, remove } = useListOps(rows, onChange);
  return (
    <Card>
      <CardHeader>
        <CardTitle>{dt("قصص من مشاريعنا")}</CardTitle>
        <CardDescription>
          {dt("كل القصص تظهر في صفحة القصص بهذا الترتيب. الصفحة الرئيسية تعرض القصة الأولى، ويتنقّل الزائر بين البقية بالأسهم. القصة غير المكتوبة بلغة لا تظهر في تلك اللغة.")}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {rows.map((row, index) => (
          <div key={row.id} className="space-y-4 rounded-xl border p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-sky-50 text-sm font-black text-sky-700">{index + 1}</span>
                <b className="text-sm">{row.ar.title || dt("قصة جديدة")}</b>
                {index === 0 ? <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">{dt("تظهر أولًا في الصفحة الرئيسية")}</span> : null}
              </div>
              <RowTools index={index} count={rows.length} onMove={(d) => move(index, d)} onRemove={() => remove(index)} confirmText={dt("حذف هذه القصة؟")} />
            </div>
            <div className="grid gap-4 md:grid-cols-[auto_1fr]">
              <ImageUploadField label={dt("صورة القصة")} value={row.image} onChange={(url) => update(index, { image: url })} onUploadingChange={onUploadingChange} previewClass="w-48 h-32" />
              <div className="space-y-3">
                <div className="space-y-1">
                  <Label>{dt("اسم المشروع ومكانه")} ({dt("العربية")})</Label>
                  <Input value={row.ar.title ?? ""} onChange={(e) => update(index, { ar: { ...row.ar, title: e.target.value } })} />
                </div>
                <div className="space-y-1">
                  <Label>{dt("نص القصة")} ({dt("العربية")})</Label>
                  <Textarea rows={3} value={row.ar.text ?? ""} onChange={(e) => update(index, { ar: { ...row.ar, text: e.target.value } })} />
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="space-y-1">
                    <Label>{dt("الوسم على الصورة (اختياري)")} ({dt("العربية")})</Label>
                    <Input value={row.ar.tag ?? ""} onChange={(e) => update(index, { ar: { ...row.ar, tag: e.target.value } })} />
                  </div>
                  <div className="space-y-1">
                    <Label>{dt("المشروع المرتبط")}</Label>
                    <CampaignSelect value={row.campaignId} campaigns={campaigns} onChange={(id) => update(index, { campaignId: id })} emptyLabel={dt("بلا مشروع (زر «ادعم» يفتح كل المشاريع)")} />
                  </div>
                </div>
                <p className="text-xs text-slate-500">{dt("بلا صورة تُعرض صورة المشروع المرتبط.")}</p>
              </div>
            </div>
            <ContentTranslationTabs fields={STORY_CARD_LABELS} value={row.others} onChange={(others) => update(index, { others })} requiredField="title" source={row.ar} itemLabel="story" />
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          disabled={rows.length >= max}
          onClick={() => onChange([...rows, toListRow({ id: newId("s"), image: null, campaignId: null, text: {} }, STORY_CARD_LABELS.map((f) => f.name))])}
        >
          <Plus className="h-4 w-4 ms-2" />
          {dt("إضافة قصة")}
        </Button>
      </CardContent>
    </Card>
  );
}

// ── «من الميدان» ─────────────────────────────────────────────────────────────

export const FIELD_PHOTO_LABELS: TranslationField[] = [{ name: "caption", get label() { return dt("اللافتة: المشروع ومكانه وعامه"); } }];

export function FieldPhotosEditor({
  rows,
  onChange,
  campaigns,
  max,
  onUploadingChange,
}: {
  rows: ListRow[];
  onChange: (rows: ListRow[]) => void;
  campaigns: CampaignOption[];
  max: number;
  onUploadingChange: (busy: boolean) => void;
}) {
  const { update, move, remove } = useListOps(rows, onChange);
  return (
    <Card>
      <CardHeader>
        <CardTitle>{dt("«من الميدان» (صور المشاريع)")}</CardTitle>
        <CardDescription>
          {dt("شبكة الصور في صفحة «أثرنا». لكل صورة لافتة باسم المشروع ومكانه وعامه، ويمكن ربطها بمشروع فتفتح صفحته عند الضغط.")}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 xl:grid-cols-2">
          {rows.map((row, index) => (
            <div key={row.id} className="space-y-3 rounded-xl border p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-sky-50 text-sm font-black text-sky-700">{index + 1}</span>
                <RowTools index={index} count={rows.length} onMove={(d) => move(index, d)} onRemove={() => remove(index)} confirmText={dt("حذف هذه الصورة من «من الميدان»؟")} />
              </div>
              <ImageUploadField label={dt("الصورة")} value={row.image} onChange={(url) => update(index, { image: url })} onUploadingChange={onUploadingChange} previewClass="w-56 h-36" />
              <div className="space-y-1">
                <Label>{dt("اللافتة: المشروع ومكانه وعامه")} ({dt("العربية")})</Label>
                <Input value={row.ar.caption ?? ""} placeholder={dt("مثال: سقيا الماء — غزة 2025")} onChange={(e) => update(index, { ar: { ...row.ar, caption: e.target.value } })} />
              </div>
              <div className="space-y-1">
                <Label>{dt("المشروع المرتبط (اختياري)")}</Label>
                <CampaignSelect value={row.campaignId} campaigns={campaigns} onChange={(id) => update(index, { campaignId: id })} emptyLabel={dt("بلا رابط")} />
              </div>
              <ContentTranslationTabs fields={FIELD_PHOTO_LABELS} value={row.others} onChange={(others) => update(index, { others })} requiredField="caption" source={row.ar} itemLabel="photo caption" />
            </div>
          ))}
        </div>
        <Button
          type="button"
          variant="outline"
          disabled={rows.length >= max}
          onClick={() => onChange([...rows, toListRow({ id: newId("f"), image: null, campaignId: null, text: {} }, FIELD_PHOTO_LABELS.map((f) => f.name))])}
        >
          <Plus className="h-4 w-4 ms-2" />
          {dt("إضافة صورة")}
        </Button>
      </CardContent>
    </Card>
  );
}
