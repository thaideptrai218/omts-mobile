import { describe, expect, it } from "vitest";

import { homeOnLaunch } from "@/utils/launchPath";

const at = (pathname: string, search = "", hash = "") => homeOnLaunch({ pathname, search, hash });

describe("homeOnLaunch", () => {
  it("leaves a launch on the home screen alone", () => {
    expect(at("/")).toBeNull();
    expect(at("/zapps/1234567890")).toBeNull();
    expect(at("/zapps/1234567890/", "?env=TESTING")).toBeNull();
  });

  it("sends a link to a screen inside Zalo to the home screen and keeps Zalo's parameters", () => {
    expect(at("/zapps/1234567890/account/work-invitations", "?env=TESTING&plan=abc")).toBe("/zapps/1234567890/?env=TESTING&plan=abc");
    expect(at("/zapps/1234567890/manage/work-plans/", "?plan=abc", "#x")).toBe("/zapps/1234567890/?plan=abc#x");
  });

  it("sends a screen path to the home screen outside Zalo too", () => {
    expect(at("/notifications")).toBe("/");
    expect(at("/manage/work-plans", "?plan=abc")).toBe("/?plan=abc");
  });
});
