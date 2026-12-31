"use client";

import "@/app/globals.css";
import LoadError, { type LoadErrorProps } from "@/app/components/ui/LoadError";

/**
 * The last resort, when the frame around the pages broke. It replaces the root
 * layout, so it brings its own document, and none of the providers: nothing
 * here may ask who is signed in.
 */
export default function GlobalError(props: LoadErrorProps) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col antialiased">
        <title>CampusVibe</title>
        <LoadError {...props} />
      </body>
    </html>
  );
}
