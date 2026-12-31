/**
 * Pages that bring their own top bar on a phone: the event and club pages have a
 * back button over their photo; notifications, the planner, the legal pages, my events,
 * my clubs, the profile and the settings have a title row.
 */
export function hidesPhoneHeader(pathname: string): boolean {
  return (
    /^\/(events|clubs)\/[^/]+$/.test(pathname) ||
    pathname === "/create-club" ||
    pathname === "/notifications" ||
    pathname === "/terms-of-service" ||
    pathname === "/privacy-policy" ||
    pathname === "/you" ||
    pathname === "/my-events" ||
    pathname === "/my-clubs" ||
    isUnder(pathname, "/profile") ||
    pathname.startsWith("/planner")
  );
}

/** Pages whose own bar sits where the tab bar would, or that are a full screen. */
export function hidesTabBar(pathname: string): boolean {
  return (
    /^\/events\/[^/]+$/.test(pathname) ||
    pathname === "/create-club" ||
    pathname === "/notifications"
  );
}

/** Whether a menu link is where the person is now, including pages under it. */
export function isUnder(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
