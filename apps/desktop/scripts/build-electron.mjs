// bundles the electron main process and the preload script into single
// files, with our workspace packages and libsodium included, so the
// packaged app doesn't depend on node_modules layout
import { build } from "esbuild";

const shared = {
  bundle: true,
  platform: "node",
  target: "node22",
  format: "cjs",
  sourcemap: true,
  external: ["electron"],
  logLevel: "warning",
  // the api address is baked in when building installers, since an
  // installed app has no environment of its own to read it from
  define: {
    "process.env.SENTPORTAL_BUILT_API_URL": JSON.stringify(process.env.SENTPORTAL_API_URL ?? ""),
  },
};

await build({ ...shared, entryPoints: ["electron/main/start-app.ts"], outfile: "dist-electron/main.cjs" });
await build({ ...shared, entryPoints: ["electron/preload/expose-bridge.ts"], outfile: "dist-electron/preload.cjs" });
console.log("electron files built");
