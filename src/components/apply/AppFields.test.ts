import { describe, expect, it } from "vitest";
import { appDraft, switchKind } from "./AppFields";

const site = { name: "WaterBuddy", url: "https://waterbuddy.com", desc: "Drink more water", category: "Health", quote: "Hi" };

describe("website and app details on Apply", () => {
  it("starts the app empty, and brings the website's details back", () => {
    const toApp = switchKind(appDraft(null, site.url), true, site);
    expect(toApp.details).toMatchObject({ name: "", url: "", desc: "", category: "", quote: "" });
    const typed = { name: "Mela", url: "https://apps.apple.com/in/app/id1548466041", desc: "Recipes", category: "", quote: "" };
    const back = switchKind({ ...toApp.app, apple: typed.url, icon: "https://x/i.png" }, false, typed);
    expect(back.details).toMatchObject(site);
    expect(back.app).toMatchObject({ only: false, apple: "", icon: "" });
    expect(switchKind(back.app, true, site).details).toMatchObject({ ...typed, apple: typed.url, icon: "https://x/i.png" });
  });
  it("keeps the other choice's details in a saved draft", () => {
    const { app } = switchKind(appDraft(null, site.url), true, site);
    expect(appDraft(JSON.parse(JSON.stringify(app)), "").other).toMatchObject(site);
  });
});
