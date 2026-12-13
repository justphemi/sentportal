import { describe, expect, it } from "vitest";
import { linkToScreenPath } from "../main/link-to-screen-path";

describe("sentportal:// links", () => {
  it("turns a link into a page path", () => {
    expect(linkToScreenPath("sentportal://devices")).toBe("/devices/");
    expect(linkToScreenPath("sentportal://transcripts/abc-123/")).toBe("/transcripts/abc-123/");
    expect(linkToScreenPath("sentportal://")).toBe("/");
    expect(linkToScreenPath("sentportal://devices?x=1#top")).toBe("/devices/");
  });

  it("ignores anything that isn't one of our plain links", () => {
    expect(linkToScreenPath("https://example.com")).toBeNull();
    expect(linkToScreenPath("sentportal://../../etc")).toBeNull();
    expect(linkToScreenPath("sentportal://devices/<script>")).toBeNull();
    expect(linkToScreenPath("sentportal://a%2F..")).toBeNull();
  });
});
