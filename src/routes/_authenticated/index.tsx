import { createFileRoute } from "@tanstack/react-router";

import Index from "../../pages/Index";

export const Route = createFileRoute("/_authenticated/")({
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
