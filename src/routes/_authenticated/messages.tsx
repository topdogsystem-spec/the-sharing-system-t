import { createFileRoute } from "@tanstack/react-router";
import { MessagesInbox } from "@/components/MessagesInbox";

export const Route = createFileRoute("/_authenticated/messages")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Messages & Notifications — The Sharing System" },
      {
        name: "description",
        content: "Your support conversations and announcements in one inbox.",
      },
      {
        property: "og:title",
        content: "Messages & Notifications — The Sharing System",
      },
      {
        property: "og:description",
        content: "Your support conversations and announcements in one inbox.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MessagesInbox,
});
