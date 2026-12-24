"use client";

import Link from "next/link";
import { Fragment, useEffect, useMemo, useState, type MouseEvent } from "react";
import { IconChevronRight, IconSearch, IconX } from "@/app/components/icons/icon-set";
import { useLocale } from "@/app/components/misc/locale";
import type { MessageKey, TranslateFn } from "@/lib/i18n/translate";
import type { LocaleCode } from "@/lib/locale-storage";
import { localizedGroupLabel, localizedMenuItem } from "@/lib/nav-i18n";
import { sectionHref } from "@/lib/nav-path";
import {
  GUIDE_RECIPE_IDS,
  GUIDE_TOPICS,
  foldForSearch,
  guidePortalFor,
  navGroupOf,
  visibleGuideRecipes,
  type GuidePortal,
  type GuideRecipeDef,
  type GuideRecipeId,
  type GuideRecipeText,
} from "@/lib/user-guide";
import { guideRecipesEn } from "@/messages/sections/guide-en";
import { guideRecipesFr } from "@/messages/sections/guide-fr";

const RECIPE_TEXT: Record<LocaleCode, Record<GuideRecipeId, GuideRecipeText>> = {
  en: guideRecipesEn,
  fr: guideRecipesFr,
};

const ANCHOR_PREFIX = "guide-";

type GuidePanelProps = {
  pathPrefix: string;
  permissions: readonly string[];
  /** The signed-in account type: agents and owners get their own recipes and menu names. */
  userType?: string | null;
};

function anchorId(id: GuideRecipeId): string {
  return `${ANCHOR_PREFIX}${id}`;
}

/** The recipe named in the address (`#guide-sell-bike`), so a guide can be shared as a link. */
function recipeIdFromHash(): GuideRecipeId | null {
  if (typeof window === "undefined") {
    return null;
  }
  const id = decodeURIComponent(window.location.hash.slice(1)).replace(ANCHOR_PREFIX, "");
  return (GUIDE_RECIPE_IDS as readonly string[]).includes(id) ? (id as GuideRecipeId) : null;
}

/** Renders `**label**` as bold: the guide's way of naming what is on screen. */
function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split("**").map((part, index) =>
        index % 2 === 1 ? <strong key={index}>{part}</strong> : <Fragment key={index}>{part}</Fragment>,
      )}
    </>
  );
}

function searchableText(text: GuideRecipeText): string {
  return foldForSearch(
    [text.title, text.summary, ...(text.before ?? []), ...text.steps, text.result ?? "", ...(text.tips ?? [])]
      .join(" ")
      .replaceAll("**", ""),
  );
}

/** "People & access › Users" for staff; agents and owners have a flat menu, so just "Riders". */
function menuPath(recipe: GuideRecipeDef, portal: GuidePortal, t: TranslateFn): string {
  const label = localizedMenuItem(recipe.section, t).label;
  const group = portal === "staff" ? navGroupOf(recipe.section) : null;
  return group ? `${localizedGroupLabel(group, t)} › ${label}` : label;
}

/** Help: step-by-step recipes for the work this account can do, grouped by topic and searchable. */
export function GuidePanel({ pathPrefix, permissions, userType }: GuidePanelProps) {
  const { t, locale } = useLocale();
  const texts = RECIPE_TEXT[locale] ?? guideRecipesEn;
  const portal = guidePortalFor(userType);
  const recipes = useMemo(() => visibleGuideRecipes(permissions, portal), [permissions, portal]);
  const visibleIds = useMemo(() => new Set<GuideRecipeId>(recipes.map((recipe) => recipe.id)), [recipes]);

  const [query, setQuery] = useState("");
  const [openIds, setOpenIds] = useState<ReadonlySet<GuideRecipeId>>(() => {
    const fromHash = recipeIdFromHash();
    return new Set(fromHash ? [fromHash] : []);
  });

  // A shared link opens on its recipe.
  useEffect(() => {
    const fromHash = recipeIdFromHash();
    if (fromHash) {
      document.getElementById(anchorId(fromHash))?.scrollIntoView({ block: "start" });
    }
  }, []);

  const folded = foldForSearch(query.trim());
  const searching = folded !== "";
  const matches = useMemo(
    () => (searching ? recipes.filter((recipe) => searchableText(texts[recipe.id]).includes(folded)) : recipes),
    [folded, recipes, searching, texts],
  );

  const setOpen = (id: GuideRecipeId, open: boolean) => {
    setOpenIds((current) => {
      if (current.has(id) === open) {
        return current;
      }
      const next = new Set(current);
      if (open) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  };

  const goToRecipe = (event: MouseEvent<HTMLAnchorElement>, id: GuideRecipeId) => {
    event.preventDefault();
    setQuery("");
    setOpen(id, true);
    window.history.replaceState(null, "", `#${anchorId(id)}`);
    requestAnimationFrame(() => {
      document.getElementById(anchorId(id))?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  if (recipes.length === 0) {
    return (
      <div className="revenue-screen guide-screen">
        <p className="revenue-caption">{t("guide.empty")}</p>
      </div>
    );
  }

  return (
    <div className="revenue-screen guide-screen">
      <p className="revenue-caption">{t("guide.lead")}</p>

      <div className="guide-search" role="search">
        <label className="data-table-search guide-search-field">
          <IconSearch size={16} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("guide.searchPlaceholder")}
            aria-label={t("guide.searchLabel")}
            autoComplete="off"
          />
        </label>
        {query ? (
          <button type="button" className="btn ghost btn-sm" onClick={() => setQuery("")}>
            <IconX size={14} aria-hidden="true" />
            {t("guide.clearSearch")}
          </button>
        ) : null}
        <span className="guide-count" aria-live="polite">
          {matches.length === 1 ? t("guide.countOne") : t("guide.countMany", { count: matches.length })}
        </span>
      </div>

      {searching && matches.length === 0 ? (
        <p className="revenue-caption" role="status">
          {t("guide.noMatch", { q: query.trim() })}
        </p>
      ) : null}

      {GUIDE_TOPICS.map((topic) => {
        const inTopic = matches.filter((recipe) => recipe.topic === topic);
        if (inTopic.length === 0) {
          return null;
        }
        const headingId = `guide-topic-${topic}`;
        return (
          <section key={topic} className="card panel guide-topic" aria-labelledby={headingId}>
            <h2 id={headingId} className="guide-topic-title">
              {t(`guide.topics.${topic}` as MessageKey)}
            </h2>
            <div className="guide-recipes">
              {inTopic.map((recipe) => {
                const text = texts[recipe.id];
                const screen = localizedMenuItem(recipe.section, t).label;
                const related = (recipe.related ?? []).filter((id) => visibleIds.has(id));
                return (
                  <details
                    key={recipe.id}
                    id={anchorId(recipe.id)}
                    className="guide-recipe"
                    open={searching || openIds.has(recipe.id)}
                    onToggle={(event) => {
                      // While searching every match is shown open; remember only what the reader opens when browsing.
                      if (!searching) {
                        setOpen(recipe.id, event.currentTarget.open);
                      }
                    }}
                  >
                    <summary className="guide-recipe-summary">
                      <IconChevronRight className="guide-recipe-chevron" size={16} aria-hidden />
                      <h3 className="guide-recipe-title">{text.title}</h3>
                      <span className="guide-recipe-lead">{text.summary}</span>
                    </summary>

                    <div className="guide-recipe-body">
                      <div className="guide-recipe-where">
                        <p>
                          <span className="guide-label">{t("guide.menu")}</span> <strong>{menuPath(recipe, portal, t)}</strong>
                        </p>
                        <Link className="btn btn-sm" href={sectionHref(pathPrefix, recipe.section)}>
                          {t("guide.open", { screen })}
                        </Link>
                      </div>

                      {text.before?.length ? (
                        <div className="guide-block">
                          <h4>{t("guide.before")}</h4>
                          <ul>
                            {text.before.map((line) => (
                              <li key={line}>
                                <Rich text={line} />
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}

                      <div className="guide-block">
                        <h4>{t("guide.steps")}</h4>
                        <ol className="guide-steps">
                          {text.steps.map((line) => (
                            <li key={line}>
                              <Rich text={line} />
                            </li>
                          ))}
                        </ol>
                      </div>

                      {text.result ? (
                        <div className="guide-block guide-result">
                          <h4>{t("guide.result")}</h4>
                          <p>
                            <Rich text={text.result} />
                          </p>
                        </div>
                      ) : null}

                      {text.tips?.length ? (
                        <div className="guide-block">
                          <h4>{t("guide.tips")}</h4>
                          <ul>
                            {text.tips.map((line) => (
                              <li key={line}>
                                <Rich text={line} />
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}

                      {related.length > 0 ? (
                        <p className="guide-related">
                          <span className="guide-label">{t("guide.related")}</span>
                          {related.map((id) => (
                            <a key={id} href={`#${anchorId(id)}`} onClick={(event) => goToRecipe(event, id)}>
                              {texts[id].title}
                            </a>
                          ))}
                        </p>
                      ) : null}
                    </div>
                  </details>
                );
              })}
            </div>
          </section>
        );
      })}

      <p className="revenue-caption guide-footnote">{t("guide.missingButton")}</p>
    </div>
  );
}
