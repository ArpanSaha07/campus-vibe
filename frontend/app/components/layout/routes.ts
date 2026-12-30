/**
 * Pages that bring their own top bar on a phone: the event page has a back
 * button over its photo; notifications, the planner, the legal pages, my events,
 * the profile and the settings have a title row.
 */
export function hidesPhoneHeader(pathname: string): boolean {
  return (
    /^\/events\/[^/]+$/.test(pathname) ||
    pathname === "/notifications" ||
    pathname === "/terms-of-service" ||
    pathname === "/privacy-policy" ||
    pathname === "/my-events" ||
    isUnder(pathname, "/profile") ||
    pathname.startsWith("/planner")
  );
}

/** Pages whose own bar sits where the tab bar would, or that are a full screen. */
export function hidesTabBar(pathname: string): boolean {
  return /^\/events\/[^/]+$/.test(pathname) || pathname === "/notifications";
}

/** Whether a menu link is where the person is now, including pages under it. */
export function isUnder(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
