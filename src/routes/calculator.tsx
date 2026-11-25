import { createFileRoute } from "@tanstack/react-router";
import { CalculatorPage } from "@/pages/CalculatorPage";

export const Route = createFileRoute("/calculator")({
  head: () => ({
    meta: [
      { title: "Dog Food Calculator — The Sharing System" },
      {
        name: "description",
        content:
          "Estimate your dog's daily calories, feeding cost, and autoship schedule.",
      },
      {
        property: "og:title",
        content: "Dog Food Calculator — The Sharing System",
      },
      {
        property: "og:description",
        content:
          "Estimate your dog's daily calories, feeding cost, and autoship schedule.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CalculatorPage,
});
