export const SITE = "https://mirfad.me";
export const ACCOUNT = SITE + "/account";
export const LOGIN = SITE + "/login";

function parsed(raw: string) {
  if (raw.length > 4096 || /[\u0000-\u0020\\]/u.test(raw)) return null;
  try {
    const url = new URL(raw);
    return url.protocol === "https:" && !url.username && !url.password ? url : null;
  } catch { return null; }
}

export type Navigation = "internal" | "microsoft" | "blocked";

export function decideNavigation(raw: string): Navigation {
  if (raw === "about:blank") return "internal";
  const url = parsed(raw);
  if (!url) return "blocked";
  if (url.origin === SITE) {
    if (/^\/api\/(?:v1\/)?auth\/microsoft\/start\/?$/u.test(url.pathname)) return "microsoft";
    return "internal";
  }
  if (url.origin === "https://login.microsoftonline.com") return "microsoft";
  return "blocked";
}

// Validate the shape, not the signature. The API still verifies the badge and staff permissions.
export function badgeDestination(raw: string): string | null {
  const url = parsed(raw);
  if (!url || url.origin !== SITE || url.pathname !== "/attendance/scan" || url.search ||
      !/^#[0-9a-f]{32}\.[A-Za-z0-9_-]{43}$/u.test(url.hash)) return null;
  return SITE + "/attendance/scan" + url.hash;
}

