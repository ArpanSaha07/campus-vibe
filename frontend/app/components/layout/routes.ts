/** One long form to finish or leave. */
const isFormPage = (pathname: string) =>
  pathname === "/create-club" ||
  pathname === "/create-event" ||
  /^\/admin\/drafts\/[^/]+$/.test(pathname) ||
  /^\/manage\/[^/]+\/events\/(drafts\/)?[^/]+\/edit$/.test(pathname);

/**
 * Pages that bring their own top bar on a phone: the event, club and about pages have
 * a back button over their photo; notifications, the planner, the legal pages, my events,
 * my calendar, my clubs, the club dashboard, admin, the profile and the settings have a title row.
 */
export function hidesPhoneHeader(pathname: string): boolean {
  return (
    /^\/(events|clubs)\/[^/]+$/.test(pathname) ||
    isFormPage(pathname) ||
    pathname === "/notifications" ||
    pathname === "/about" ||
    pathname === "/terms-of-service" ||
    pathname === "/privacy-policy" ||
    pathname === "/you" ||
    pathname === "/my-events" ||
    pathname === "/my-calendar" ||
    pathname === "/my-clubs" ||
    pathname === "/invitations" ||
    pathname === "/admin" ||
    isUnder(pathname, "/manage") ||
    isUnder(pathname, "/profile") ||
    pathname.startsWith("/planner")
  );
}

/** Pages whose own bar sits where the tab bar would, or that are a full screen. */
export function hidesTabBar(pathname: string): boolean {
  return (
    /^\/events\/[^/]+$/.test(pathname) ||
    isFormPage(pathname) ||
    pathname === "/notifications"
  );
}

/** Whether a menu link is where the person is now, including pages under it. */
export function isUnder(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
