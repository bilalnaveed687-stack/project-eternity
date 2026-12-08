/**
 * Resolves a public asset path relative to the app's base URI so the exact same build
 * works identically on localhost, Android Capacitor APK, and GitHub Pages subpaths!
 */
export function assetUrl(path: string): string {
  if (/^(https?:|blob:|data:)/i.test(path)) return path;
  const clean = path.replace(/^\/+/, "");
  if (typeof document !== "undefined" && document.baseURI) {
    return new URL(clean, document.baseURI).href;
  }
  return `./${clean}`;
}
