"use client";

import { useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { miaPath } from "@/lib/minbar/routes";
import { ORG } from "@/lib/minbar/org";
import { cssImage } from "@/lib/minbar/image-url";
import InnerBanner from "@/components/minbar/about/InnerBanner";
import type { StoryCardView } from "@/lib/minbar/site-content";

/**
 * Stories  `ToplamVakfi-design/Toplum Vakfı Stories.dc.html`: photo banner, a
 * feature card pointing to the foundation's YouTube channel beside a video
 * thumbnail, then "stories from our projects": the stories the dashboard lists
 * (`/dashboard/home-content`), each card linking to its project.
 *
 * With none listed, the one translated story shows, linking to the live
 * project the route found (`project`) with that project's own photograph, or
 * to the projects list. Styles: `.fd-sr-*` in `styles/minbar/pages/about.css`.
 */

const PLAY = <path d="M8 5.5v13l10.5-6.5z" />;

export default function StoriesPage({
  project,
  stories = [],
  video,
}: {
  project: { slug: string; image: string | null } | null;
  /** The dashboard's project stories, in order; empty shows the translated story. */
  stories?: StoryCardView[];
  /** The video box: a YouTube embed address and a cover, both from the dashboard. */
  video?: { embed: string | null; cover: string | null };
}) {
  const [playing, setPlaying] = useState(false);
  const locale = useLocale();
  const t = useTranslations("tvStories");
  const tAbout = useTranslations("about");
  const youtube = ORG.social.youtube;

  const fallbackImage = "url('/toplum/hero-bg-800.webp')";
  const cards = stories.length
    ? stories.map((story) => ({
        id: story.id,
        title: story.title,
        text: story.text,
        tag: story.tag,
        href: story.projectSlug ? miaPath("projectDetail", locale, story.projectSlug) : miaPath("projects", locale),
        image: story.image ? cssImage(story.image, 1000) : fallbackImage,
      }))
    : [
        {
          id: "story1",
          title: t("story1.title"),
          text: t("story1.text"),
          tag: t("story1.tag"),
          href: project ? miaPath("projectDetail", locale, project.slug) : miaPath("projects", locale),
          image: project?.image ? cssImage(project.image, 1000) : fallbackImage,
        },
      ];

  return (
    <div className="fd-page fd-p-stories">
      <InnerBanner crumbs={[{ label: tAbout("home"), href: miaPath("home", locale) }, { label: t("title") }]} crumbLabel={tAbout("crumbLabel")} title={t("title")} />

      <div className="fd-main">
        <div className="fd-wrap">
          <article className="fd-card fd-sr-hero">
            <div>
              <span className="fd-script">{t("script")}</span>
              <h2>{t("heading")}</h2>
              <p>{t("text")}</p>
              <a className="fd-pill" href={youtube} target="_blank" rel="noopener noreferrer">
                <span className="fd-pill-ico" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="currentColor">
                    {PLAY}
                  </svg>
                </span>
                {t("youtubeCta")}
              </a>
            </div>
            {video?.embed && playing ? (
              /* The video plays inside the box; the channel button stays above. */
              <div className="fd-sr-video fd-sr-video--playing">
                <iframe
                  src={video.embed}
                  title={t("videoLabel")}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              </div>
            ) : video?.embed ? (
              <button
                type="button"
                className="fd-sr-video"
                onClick={() => setPlaying(true)}
                aria-label={t("videoLabel")}
                style={{ backgroundImage: video.cover ? cssImage(video.cover, 1000) : "url('/toplum/hero-bg-800.webp')" }}
              >
                <span className="fd-sr-play" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="currentColor">
                    {PLAY}
                  </svg>
                </span>
              </button>
            ) : (
              <a
                className="fd-sr-video"
                href={youtube}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t("videoLabel")}
                style={{ backgroundImage: video?.cover ? cssImage(video.cover, 1000) : "url('/toplum/hero-bg-800.webp')" }}
              >
                <span className="fd-sr-play" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="currentColor">
                    {PLAY}
                  </svg>
                </span>
              </a>
            )}
          </article>

          <section className="fd-sec" aria-labelledby="fd-sr-projects">
            <h2 id="fd-sr-projects" className="fd-h2">
              {t("projectsTitle")}
            </h2>
            <p className="fd-sub">{t("projectsSub")}</p>
            {cards.map((card, index) => (
              /* Alternating sides down the page, as a list of stories reads. */
              <article key={card.id} className={index % 2 ? "fd-card fd-sr-proj fd-sr-proj--flip" : "fd-card fd-sr-proj"}>
                <div className="fd-sr-proj-text">
                  <h3>{card.title}</h3>
                  {card.text ? <p>{card.text}</p> : null}
                  <Link className="fd-pill" href={card.href}>
                    <span className="fd-pill-ico" aria-hidden="true">
                      <span className="fd-arrow">←</span>
                    </span>
                    {t("story1.cta")}
                  </Link>
                </div>
                <div className="fd-sr-proj-img" role="img" aria-label={card.title} style={{ backgroundImage: card.image }}>
                  {card.tag ? <span className="fd-tag">{card.tag}</span> : null}
                </div>
              </article>
            ))}
          </section>
        </div>
      </div>
    </div>
  );
}
