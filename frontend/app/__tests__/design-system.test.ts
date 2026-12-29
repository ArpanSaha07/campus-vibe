import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

// One set of colours, fonts and corners, declared once in globals.css. These
// read the source so that a second look cannot grow back page by page.

const APP = join(__dirname, "..");

const files = readdirSync(APP, { recursive: true, encoding: "utf8" })
  .filter((name) => /\.tsx?$/.test(name) && !name.includes("__tests__"))
  .map((name) => ({ name, source: readFileSync(join(APP, name), "utf8") }));

const css = readFileSync(join(APP, "globals.css"), "utf8");

function offenders(pattern: RegExp): string[] {
  return files.flatMap(({ name, source }) =>
    [...source.matchAll(pattern)].map((match) => `${relative(APP, join(APP, name))}: ${match[0]}`),
  );
}

const UTILITY =
  "(?:bg|text|border|ring|outline|fill|stroke|divide|accent|placeholder|decoration|shadow|from|via|to)";

describe("design system", () => {
  it("uses no stock Tailwind colour", () => {
    const stock =
      "(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\\d+";
    expect(offenders(new RegExp(`\\b${UTILITY}-${stock}`, "g"))).toEqual([]);
  });

  it("writes no colour as a raw hex in a class", () => {
    expect(offenders(new RegExp(`\\b${UTILITY}-\\[#[0-9a-fA-F]+\\]`, "g"))).toEqual([]);
  });

  it("uses only colours that globals.css declares", () => {
    const declared = new Set([...css.matchAll(/--color-([a-z]+-[a-z0-9-]+):/g)].map((m) => m[1]));
    const used = new Set(
      files.flatMap(({ source }) =>
        [
          ...source.matchAll(
            new RegExp(`\\b${UTILITY}-((?:night|haze|neon|lavender|berry|ink|mist)-[a-z0-9-]+)`, "g"),
          ),
        ].map((m) => m[1]),
      ),
    );
    expect([...used].filter((color) => !declared.has(color))).toEqual([]);
  });

  it("leaves a field's focus border to globals.css, so it never gets a second one", () => {
    expect(offenders(/\bfocus(?:-within|-visible)?:(?:outline|ring|border)[\w-]*/g)).toEqual([]);
  });

  it("uses only the two faces", () => {
    expect(
      offenders(
        /(?<!-)\bfont-(?!sans\b|display\b|normal\b|medium\b|semibold\b|bold\b|black\b)[a-z]+\b(?=[^\n]*["'`])/g,
      ),
    ).toEqual([]);
  });
});
