import { hidesPhoneHeader, hidesTabBar, isUnder } from "@/app/components/layout/routes";
import { activeChatId } from "@/app/lib/planner";

describe("which bars a page shows on a phone", () => {
  it.each([
    // path, header hidden, tab bar hidden
    ["/", false, false],
    ["/events", false, false],
    ["/events/12", true, true],
    ["/clubs/chess", true, false],
    ["/create-club", true, true],
    ["/create-club/sent", false, false],
    ["/notifications", true, true],
    ["/planner", true, false],
    ["/terms-of-service", true, false],
    ["/privacy-policy", true, false],
    ["/planner/c-1", true, false],
    ["/you", true, false],
    ["/my-events", true, false],
    ["/my-calendar", true, false],
    ["/my-clubs", true, false],
    ["/profile", true, false],
    ["/profile/edit/interests", true, false],
    ["/clubs", false, false],
  ])("%s", (path, header, tabs) => {
    expect(hidesPhoneHeader(path)).toBe(header);
    expect(hidesTabBar(path)).toBe(tabs);
  });

  it("matches a section and its pages, not a name that starts the same", () => {
    expect(isUnder("/clubs/chess", "/clubs")).toBe(true);
    expect(isUnder("/clubs-old", "/clubs")).toBe(false);
  });

  it("reads the open chat from the address", () => {
    expect(activeChatId("/planner/c-1")).toBe("c-1");
    expect(activeChatId("/planner")).toBeNull();
  });
});
