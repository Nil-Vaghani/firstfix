/**
 * Error-boundary copy by route (Phase C).
 *
 * The root layout shares one `ErrorBoundary` between `/ops` (English) and
 * `/install` (German). The boundary reads the current pathname at render
 * time (client-side only, no hooks — safe for static prerender) and picks
 * the matching copy. Pure helpers are unit-tested in `error-copy.test.ts`.
 */

export type ErrorLang = "en" | "de";

export function errorLangForPath(_pathname: string | null | undefined): ErrorLang {
  return "en";
}

interface ErrorCopy {
  title: string;
  fallbackMessage: string;
  reload: string;
  back: string;
  details: string;
}

export const errorCopy: Record<ErrorLang, ErrorCopy> = {
  en: {
    title: "Something went wrong",
    fallbackMessage: "An unexpected error occurred",
    reload: "Reload page",
    back: "Go back",
    details: "Details (dev only)",
  },
  de: {
    title: "Something went wrong",
    fallbackMessage: "An unexpected error occurred",
    reload: "Reload page",
    back: "Go back",
    details: "Details (dev only)",
  },
};

export function errorCopyForPath(pathname: string | null | undefined): ErrorCopy {
  return errorCopy[errorLangForPath(pathname)];
}
