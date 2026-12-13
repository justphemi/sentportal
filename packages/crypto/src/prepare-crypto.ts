import sodium from "libsodium-wrappers-sumo";

// libsodium loads a small webassembly module before it can be used.
// we wait for it once when the app or the api starts, and after that
// every function in this package is synchronous, which keeps bulk
// encryption and decryption fast.

let isReady = false;

// call once at startup and wait for it
export async function prepareCrypto(): Promise<void> {
  await sodium.ready;
  isReady = true;
}

// every other file gets libsodium through here, so forgetting
// prepareCrypto() fails loudly instead of misbehaving quietly
export function useSodium(): typeof sodium {
  if (!isReady) {
    throw new Error("crypto is not ready yet: call prepareCrypto() once at startup");
  }
  return sodium;
}
