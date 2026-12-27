import { createFileRoute } from "@tanstack/react-router";

import Index from "../../pages/Index";

export const Route = createFileRoute("/_authenticated/")({
  // `?contact=<id>` arrives from the contact manager's Share button: the
  // library then attributes whatever the member shares to that contact.
  // `?bundle=<pageId>` arrives when the member chose "make this part of a
  // larger bundle" outside the library (the calculator in Calc Stats): the
  // library opens in build mode with that page already in the bundle.
  validateSearch: (
    search: Record<string, unknown>,
  ): { contact?: string; bundle?: string } => {
    const contact = search.contact;
    const bundle = search.bundle;
    return {
      ...(typeof contact === "string" && contact ? { contact } : {}),
      ...(typeof bundle === "string" && bundle ? { bundle } : {}),
    };
  },
  head: () => ({
    meta: [
      { title: "The Sharing System — Video Library" },
      {
        name: "description",
        content:
          "The Get to Know Life's Abundance Sharing System — copy, paste, and share videos.",
      },
      { property: "og:title", content: "The Sharing System — Video Library" },
      {
        property: "og:description",
        content:
          "The Get to Know Life's Abundance Sharing System — copy, paste, and share videos.",
      },
      { property: "og:type", content: "website" },
    ],
  }),
  component: Index,
});
