import { useState } from "react";
import {
  Clock,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  ImageOff,
  KeyRound,
  MapPin,
  Newspaper,
  Phone,
  ShoppingBag,
  Star,
} from "lucide-react";
import type { SearchResultsPayload } from "../types";

interface SearchResultsCardProps {
  results: SearchResultsPayload;
}

function safeHref(raw?: string | null): string | null {
  if (!raw || typeof raw !== "string") return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

const VERTICAL_META: Record<
  SearchResultsPayload["vertical"],
  { label: string; icon: typeof Globe; accentClass: string }
> = {
  web: {
    label: "Live Web Search · Brave",
    icon: Globe,
    accentClass: "text-blue-500",
  },
  images: {
    label: "Real Web Images · Brave",
    icon: ImageIcon,
    accentClass: "text-cyan-500",
  },
  news: {
    label: "Latest News · Brave",
    icon: Newspaper,
    accentClass: "text-amber-500",
  },
  products: {
    label: "Product Listings · Brave",
    icon: ShoppingBag,
    accentClass: "text-emerald-500",
  },
  local: {
    label: "Local Places · Brave",
    icon: MapPin,
    accentClass: "text-rose-500",
  },
};

function ImageResultTile({
  img,
  query,
}: {
  img: SearchResultsPayload["images"][number];
  query: string;
}) {
  const [failed, setFailed] = useState(false);
  const [triedOriginal, setTriedOriginal] = useState(false);
  const pageHref = safeHref(img.url);
  const thumbSrc = safeHref(img.thumbnailUrl);
  const origHref = safeHref(img.imageUrl);
  const activeSrc = !triedOriginal ? thumbSrc ?? origHref : origHref;

  if (!pageHref && !origHref) return null;

  return (
    <div className="group flex flex-col rounded-lg border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#070d1a] overflow-hidden hover:border-blue-500/60 transition-colors">
      <a
        href={origHref ?? pageHref!}
        target="_blank"
        rel="noopener noreferrer"
        title="Open original image"
        className="block aspect-[4/3] w-full bg-slate-200/70 dark:bg-[#0f1830] overflow-hidden"
      >
        {activeSrc && !failed ? (
          <img
            src={activeSrc}
            alt={img.title || query}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => {
              if (!triedOriginal && origHref && origHref !== activeSrc) {
                setTriedOriginal(true);
              } else {
                setFailed(true);
              }
            }}
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-1 px-2 text-center text-slate-500 dark:text-slate-400">
            <ImageOff className="w-5 h-5 opacity-70" />
            <span className="text-[10px]">Preview unavailable</span>
          </div>
        )}
      </a>

      <div className="p-2 flex-1 flex flex-col justify-between gap-1.5">
        <div className="space-y-0.5">
          <div className="text-[11px] font-medium text-slate-800 dark:text-slate-100 line-clamp-1">
            {img.title || img.source}
          </div>
          <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
            {img.source}
          </div>
        </div>
        <div className="flex items-center gap-2 pt-1 border-t border-slate-200/80 dark:border-[#1d2842] text-[10px] font-medium">
          {origHref && (
            <a
              href={origHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 text-blue-600 dark:text-blue-400 hover:underline"
            >
              <span>Image</span>
              <ExternalLink className="w-2.5 h-2.5 shrink-0" />
            </a>
          )}
          {pageHref && (
            <a
              href={pageHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 hover:underline truncate"
            >
              <span>Source</span>
              <ExternalLink className="w-2.5 h-2.5 shrink-0" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

export function SearchResultsCard({ results }: SearchResultsCardProps) {
  const meta = VERTICAL_META[results.vertical] ?? VERTICAL_META.web;
  const Icon = meta.icon;

  if (!results.configured) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] p-4 space-y-2.5">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-500/12 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <KeyRound className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900 dark:text-white">
              Brave Search API is not connected yet
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Requested {results.vertical} search for &ldquo;{results.query}&rdquo;
            </div>
          </div>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          {results.setupInstructions ||
            "Add your Brave Search API key as BRAVE_API_KEY in Settings > Secrets, then refresh or restart the app to enable live web, image, news, product, and local search."}
        </p>
      </div>
    );
  }

  const totalCount =
    results.vertical === "images"
      ? results.images.length
      : results.vertical === "news"
      ? results.news.length
      : results.vertical === "products"
      ? results.products.length
      : results.vertical === "local"
      ? results.local.length || results.web.length
      : results.web.length;

  return (
    <div className="rounded-xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 border-b border-slate-200 dark:border-[#1d2842]">
        <div className="flex items-center gap-2 min-w-0">
          <Icon className={`w-4 h-4 shrink-0 ${meta.accentClass}`} />
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
              {meta.label}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              &ldquo;{results.query}&rdquo; · {totalCount} result{totalCount === 1 ? "" : "s"}
              {results.cached ? " · cached" : ""}
            </div>
          </div>
        </div>
        {results.vertical === "images" && (
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            External web photos (not AI-generated)
          </span>
        )}
      </div>

      {results.spellcheck && (
        <div className="px-3.5 py-2 border-b border-slate-200 dark:border-[#1d2842] bg-slate-50/70 dark:bg-[#080f1f] text-[11px] text-slate-600 dark:text-slate-300">
          Showing results for{" "}
          <span className="font-semibold text-slate-900 dark:text-white">
            {results.spellcheck.corrected}
          </span>{" "}
          <span className="text-slate-500 dark:text-slate-400">
            (corrected from &ldquo;{results.spellcheck.original}&rdquo;)
          </span>
        </div>
      )}

      {!results.error && results.vertical === "web" && results.answerContext && results.answerContext.length > 0 && (
        <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-[#1d2842] bg-blue-50/40 dark:bg-blue-950/15 space-y-1.5">
          <div className="text-[10px] font-semibold uppercase tracking-wide text-blue-700 dark:text-blue-300">
            Brave Answers Grounding · {results.answerContext.length} verified source{results.answerContext.length === 1 ? "" : "s"}
          </div>
          <div className="space-y-1.5">
            {results.answerContext.slice(0, 2).map((ctx, idx) => {
              const href = safeHref(ctx.url);
              if (!href) return null;
              return (
                <div key={`ans-${href}-${idx}`} className="text-[11px] leading-relaxed text-slate-700 dark:text-slate-300">
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-blue-600 dark:text-blue-400 hover:underline mr-1.5"
                  >
                    {ctx.title}
                  </a>
                  <span className="line-clamp-2 text-slate-600 dark:text-slate-400">
                    {ctx.snippet}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {results.error && (
        <div className="px-3.5 py-3 text-xs text-rose-600 dark:text-rose-400 bg-rose-50/60 dark:bg-rose-950/20">
          {results.error}
        </div>
      )}

      {!results.error && totalCount === 0 && (
        <div className="px-3.5 py-4 text-xs text-slate-500 dark:text-slate-400">
          No live results were returned for this query.
        </div>
      )}

      {/* REAL IMAGE SEARCH */}
      {!results.error && results.vertical === "images" && results.images.length > 0 && (
        <div className="p-3 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
          {results.images.map((img, i) => (
            <ImageResultTile
              key={`${img.url}-${img.thumbnailUrl}-${i}`}
              img={img}
              query={results.query}
            />
          ))}
        </div>
      )}

      {/* NEWS SEARCH */}
      {!results.error && results.vertical === "news" && results.news.length > 0 && (
        <div className="divide-y divide-slate-200 dark:divide-[#1d2842]">
          {results.news.map((item, i) => {
            const href = safeHref(item.url);
            const thumb = safeHref(item.thumbnail);
            if (!href) return null;
            return (
              <a
                key={`${href}-${i}`}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-start gap-3 px-3.5 py-3 hover:bg-slate-50 dark:hover:bg-[#10182b] transition-colors"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white leading-snug line-clamp-2 hover:text-blue-600 dark:hover:text-blue-400">
                    {item.title}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {item.publisher && <span className="font-medium">{item.publisher}</span>}
                    {item.age && (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {item.age}
                      </span>
                    )}
                  </div>
                  {item.description && (
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                      {item.description}
                    </p>
                  )}
                </div>
                {thumb && (
                  <img
                    src={thumb}
                    alt=""
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 rounded-lg object-cover shrink-0 border border-slate-200 dark:border-[#1d2842]"
                  />
                )}
              </a>
            );
          })}
        </div>
      )}

      {/* PRODUCT SEARCH */}
      {!results.error && results.vertical === "products" && results.products.length > 0 && (
        <div className="p-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {results.products.map((prod, i) => {
            const href = safeHref(prod.url);
            const thumb = safeHref(prod.thumbnail);
            if (!href) return null;
            return (
              <a
                key={`${href}-${i}`}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="flex gap-3 p-2.5 rounded-lg border border-slate-200 dark:border-[#1d2842] bg-slate-50/70 dark:bg-[#070d1a] hover:border-blue-500/60 transition-colors"
              >
                {thumb && (
                  <img
                    src={thumb}
                    alt={prod.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 rounded-md object-cover shrink-0 border border-slate-200 dark:border-[#1d2842] bg-white"
                  />
                )}
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white line-clamp-2 leading-snug">
                    {prod.title}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                      {prod.price || "Price on site"}
                    </span>
                    {prod.merchant && (
                      <span className="text-slate-500 dark:text-slate-400 truncate">
                        {prod.merchant}
                      </span>
                    )}
                    {prod.availability && (
                      <span className="text-slate-500 dark:text-slate-400">
                        · {prod.availability}
                      </span>
                    )}
                  </div>
                  {prod.description && (
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">
                      {prod.description}
                    </p>
                  )}
                </div>
              </a>
            );
          })}
        </div>
      )}

      {/* LOCAL / BUSINESS SEARCH */}
      {!results.error && results.vertical === "local" && (
        <div className="divide-y divide-slate-200 dark:divide-[#1d2842]">
          {results.local.map((place, i) => {
            const href = safeHref(place.url);
            return (
              <div key={`${place.name}-${i}`} className="px-3.5 py-3 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {href ? (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-semibold text-slate-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 inline-flex items-center gap-1"
                    >
                      <span>{place.name}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  ) : (
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      {place.name}
                    </div>
                  )}
                  {(place.rating != null || place.priceRange) && (
                    <div className="flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                      {place.rating != null && (
                        <span className="inline-flex items-center gap-0.5 font-medium">
                          <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                          {place.rating.toFixed(1)}
                          {place.ratingCount != null ? ` (${place.ratingCount})` : ""}
                        </span>
                      )}
                      {place.priceRange && <span>{place.priceRange}</span>}
                    </div>
                  )}
                </div>
                {place.address && (
                  <div className="text-[11px] text-slate-600 dark:text-slate-300 flex items-start gap-1.5">
                    <MapPin className="w-3 h-3 shrink-0 mt-0.5 text-slate-400" />
                    <span>{place.address}</span>
                  </div>
                )}
                {(place.hours || place.phone) && (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {place.hours && (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {place.hours}
                      </span>
                    )}
                    {place.phone && (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="w-3 h-3" />
                        {place.phone}
                      </span>
                    )}
                  </div>
                )}
                {place.description && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                    {place.description}
                  </p>
                )}
              </div>
            );
          })}

          {results.web.length > 0 && (
            <div className="divide-y divide-slate-200 dark:divide-[#1d2842]">
              {results.web.slice(0, results.local.length > 0 ? 3 : 6).map((item, i) => {
                const href = safeHref(item.url);
                if (!href) return null;
                return (
                  <a
                    key={`lweb-${href}-${i}`}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block px-3.5 py-2.5 hover:bg-slate-50 dark:hover:bg-[#10182b] transition-colors space-y-0.5"
                  >
                    <div className="text-xs font-medium text-blue-600 dark:text-blue-400 line-clamp-1">
                      {item.title}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                      {item.hostname}
                    </div>
                    {item.description && (
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">
                        {item.description}
                      </p>
                    )}
                  </a>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* WEB SEARCH */}
      {!results.error && results.vertical === "web" && results.web.length > 0 && (
        <div className="divide-y divide-slate-200 dark:divide-[#1d2842]">
          {results.web.map((item, i) => {
            const href = safeHref(item.url);
            const thumb = safeHref(item.thumbnail);
            if (!href) return null;
            return (
              <a
                key={`${href}-${i}`}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-start gap-3 px-3.5 py-2.5 hover:bg-slate-50 dark:hover:bg-[#10182b] transition-colors"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="text-xs font-semibold text-blue-600 dark:text-blue-400 line-clamp-1 flex items-center gap-1">
                    <span className="truncate">{item.title}</span>
                    <ExternalLink className="w-3 h-3 shrink-0 opacity-70" />
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 text-[10px] text-slate-500 dark:text-slate-400">
                    <span className="truncate">{item.hostname}</span>
                    {item.age && <span>· {item.age}</span>}
                  </div>
                  {item.description && (
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                      {item.description}
                    </p>
                  )}
                </div>
                {thumb && (
                  <img
                    src={thumb}
                    alt=""
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-md object-cover shrink-0 border border-slate-200 dark:border-[#1d2842]"
                  />
                )}
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
}
