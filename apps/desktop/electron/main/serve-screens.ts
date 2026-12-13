import { net, protocol } from "electron";
import { existsSync } from "node:fs";
import { join, normalize, sep } from "node:path";
import { pathToFileURL } from "node:url";

// in the installed app the screens are static files in the "out" folder.
// they're served on app://sentportal/ rather than file://, so page links
// like /devices/ work the same as they do in development.

export const screensScheme = "app";
export const screensAddress = `${screensScheme}://sentportal`;

// must run before the app is ready: tells electron app:// is a normal,
// secure scheme (so fetch, storage and relative links behave)
export function declareScreensScheme(): void {
  protocol.registerSchemesAsPrivileged([
    { scheme: screensScheme, privileges: { standard: true, secure: true, supportFetchAPI: true } },
  ]);
}

// answers app:// requests from the built screens folder
export function serveBuiltScreens(screensFolder: string): void {
  protocol.handle(screensScheme, (request) => {
    const requestedPath = decodeURIComponent(new URL(request.url).pathname);
    let filePath = normalize(join(screensFolder, requestedPath));

    // never serve anything outside the screens folder, whatever the url says
    if (!filePath.startsWith(screensFolder + sep) && filePath !== screensFolder) {
      return new Response("not found", { status: 404 });
    }

    // a page like /devices/ is the file /devices/index.html
    if (requestedPath.endsWith("/") || !existsSync(filePath)) {
      filePath = join(filePath, "index.html");
    }
    if (!existsSync(filePath)) {
      return new Response("not found", { status: 404 });
    }
    return net.fetch(pathToFileURL(filePath).toString());
  });
}
