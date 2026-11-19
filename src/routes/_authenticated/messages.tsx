import { createFileRoute } from "@tanstack/react-router";
import { MessagesInbox } from "@/components/MessagesInbox";

export const Route = createFileRoute("/_authenticated/messages")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "My Messages — The Sharing System" },
      {
        name: "description",
        content: "Replies to your support questions and comments.",
      },
      { property: "og:title", content: "My Messages — The Sharing System" },
      {
        property: "og:description",
        content: "Replies to your support questions and comments.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MessagesInbox,
});
