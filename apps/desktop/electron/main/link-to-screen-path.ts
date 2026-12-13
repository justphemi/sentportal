// kept free of electron imports so it can be tested on its own

// the link scheme that opens the app, e.g. sentportal://devices
export const linkScheme = "sentportal";

// turns sentportal://devices/abc into the screen path /devices/abc/.
// anything that isn't one of our links is ignored.
export function linkToScreenPath(link: string): string | null {
  if (!link.startsWith(`${linkScheme}://`)) {
    return null;
  }
  const rest = link.slice(`${linkScheme}://`.length).replace(/^\/+/, "").split(/[?#]/)[0] ?? "";
  // only plain path characters; nothing that could escape the app's own pages
  if (!/^[a-z0-9\-/]*$/i.test(rest)) {
    return null;
  }
  return `/${rest.replace(/\/+$/, "")}/`.replace(/^\/\/$/, "/");
}
