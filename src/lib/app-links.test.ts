import { describe, expect, it } from "vitest";
import { siteInstallKey } from "./application-install-id";
import { appFor, isApp, isAppOnly, parseAppLink, storeLinks, storeNames, trackedStoreUrl, worksFor } from "./app-links";
import { readPlayPage } from "./app-page";
import { findListedStartup } from "./listed-startup";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148 Safari/604.1";
const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/140.0 Mobile Safari/537.36";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/140.0 Safari/537.36";
const APPLE = "https://apps.apple.com/app/id123";
const PLAY = "https://play.google.com/store/apps/details?id=com.quick.chess";

describe("app store links", () => {
  it("cleans the links people paste", () => {
    expect(parseAppLink("https://apps.apple.com/in/app/water-buddy/id123?mt=8")?.url).toBe("https://apps.apple.com/in/app/id123");
    expect(parseAppLink("apps.apple.com/app/id123")?.url).toBe(APPLE);
    expect(parseAppLink(`${PLAY}&hl=en&utm_source=x`)?.url).toBe(PLAY);
  });
  it("refuses anything that isn't one app's page", () => {
    for (const bad of ["", "waterbuddy.app", "https://apps.apple.com/us/developer/x/id9", "https://play.google.com/store/apps", "https://play.google.com/store/apps/details?id=nodots", "https://apps.apple.com.evil.com/app/id123", "javascript:alert(1)"]) expect(parseAppLink(bad)).toBeNull();
  });
  it("knows apps with and without a website", () => {
    expect(isAppOnly(PLAY)).toBe(true);
    expect(isAppOnly("https://waterbuddy.app")).toBe(false);
    expect(isApp({ website_url: "https://waterbuddy.app", app_store_url: APPLE })).toBe(true);
    expect(isApp({ website_url: "https://waterbuddy.app" })).toBe(false);
    expect(storeNames(storeLinks({ website_url: PLAY, app_store_url: APPLE, play_store_url: PLAY }))).toBe("App Store and Google Play");
  });
  it("opens the store on a matching phone and the website elsewhere", () => {
    const water = { website_url: "https://waterbuddy.app", app_store_url: APPLE };
    expect(appFor(water, IPHONE)?.url).toBe(APPLE);
    expect(appFor(water, ANDROID)).toBeNull();
    expect(appFor(water, MAC)).toBeNull();
    expect(worksFor(water, ANDROID)).toBe(true);
  });
  it("keeps a Google Play only app away from iPhones", () => {
    const chess = { website_url: PLAY, play_store_url: PLAY };
    expect(appFor(chess, ANDROID)?.url).toBe(PLAY);
    expect(appFor(chess, MAC)?.url).toBe(PLAY);
    expect(worksFor(chess, IPHONE)).toBe(false);
    expect(worksFor(chess, MAC)).toBe(true);
  });
  it("tells two apps in the same store apart", () => {
    const other = PLAY.replace("quick", "slow");
    expect(siteInstallKey(PLAY)).not.toBe(siteInstallKey(other));
    expect(siteInstallKey(PLAY)).toBe(siteInstallKey(`${PLAY}&hl=en`));
    const list = [{ name: "Slow", website_url: other }, { name: "Quick", website_url: PLAY }];
    expect(findListedStartup(`${PLAY}&hl=de`, list)?.name).toBe("Quick");
    expect(findListedStartup(PLAY.replace("quick", "none"), list)).toBeNull();
  });
  it("tells Google Play where the install came from", () => {
    expect(new URL(trackedStoreUrl(parseAppLink(PLAY)!, "bar")).searchParams.get("referrer")).toBe("utm_source=startupbar&utm_medium=bar");
    expect(trackedStoreUrl(parseAppLink(APPLE)!, "bar")).toBe(APPLE);
  });
  it("reads the name and icon from a Google Play page", () => {
    const html = `<meta property="og:title" content="Quick &amp; Chess - Apps on Google Play"><meta property="og:image" content="https://play-lh.googleusercontent.com/abc">`;
    expect(readPlayPage(html)).toEqual({ name: "Quick & Chess", icon: "https://play-lh.googleusercontent.com/abc=s256" });
    expect(readPlayPage("<html></html>")).toBeNull();
  });
});
