/** Public site metadata used for link previews and document head. */
export const SITE_NAME = "Gauntlex";
export const SITE_TAGLINE = "Real skills. Built by you.";
export const SITE_MOTTO = "Build. Learn. Prove.";
export const SITE_DESCRIPTION =
  "Project-based coding education on the 01-edu curriculum. One task at a time — with an AI guide, server-side tests, and oral-style audits.";
export const SITE_SHORT_DESCRIPTION =
  "AI-guided, project-based learning on the 01-edu curriculum. Build. Learn. Prove.";
export const SITE_KEYWORDS =
  "Gauntlex, coding education, 01-edu, project-based learning, AI guide, programming curriculum";
export const SITE_LOCALE = "en_GB";
export const SITE_THEME_COLOR = "#080B14";

export function siteUrl(raw: string | undefined = import.meta.env.VITE_SITE_URL): string {
  const value = String(raw ?? "").trim().replace(/\/$/, "");
  return value || "https://gauntlex.vercel.app";
}

export function absoluteAsset(path: string, base = siteUrl()): string {
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

export const sharePreview = {
  title: `${SITE_NAME} — ${SITE_TAGLINE}`,
  description: SITE_DESCRIPTION,
  imagePath: "/og-image.png",
  imageAlt: "Gauntlex logo with the tagline Real skills. Built by you.",
  imageWidth: 1200,
  imageHeight: 630,
  twitterCard: "summary_large_image" as const,
};
