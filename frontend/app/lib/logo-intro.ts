/** The day the logo last wrote itself in this browser, so it plays at most once a day. */
export const LOGO_INTRO_KEY = "cv_logo_intro_day";

/**
 * Runs in <head>, before the first paint, which no component can: plays the logo
 * animation on the first page of the day. The day is saved as it starts, so a
 * refresh halfway through does not start it again. With storage blocked it never
 * plays, since it would then play on every page load.
 */
export const START_LOGO_INTRO = `try{const d=new Date().toDateString();if(localStorage.getItem("${LOGO_INTRO_KEY}")!==d){localStorage.setItem("${LOGO_INTRO_KEY}",d);document.documentElement.dataset.logoIntro=""}}catch{}`;
