// Renders a chat/reply message body. Admin-authored messages may contain
// HTML from the rich-text editor; member replies are always plain text.
// `allowHtml` gates HTML rendering so a member can never inject markup.

import { cn } from "@/lib/utils";

const looksLikeHtml = (s: string) => /<[a-z!/][^>]*>/i.test(s);

export function MessageBody({
  body,
  className,
  allowHtml = false,
}: {
  body: string;
  className?: string;
  allowHtml?: boolean;
}) {
  if (allowHtml && looksLikeHtml(body)) {
    return (
      <div
        className={cn(
          "[&_p]:my-3 [&_p:empty]:min-h-[1.25em] [&_p:first-child]:mt-0 [&_p:last-child]:mb-0 [&_ul]:my-0 [&_ol]:my-0 [&_ul]:list-disc [&_ol]:list-decimal [&_li]:ml-5 [&_a]:underline [&_img]:max-w-full [&_img]:rounded-lg [&_h1]:text-base [&_h1]:font-bold [&_h1]:my-1 [&_h2]:text-sm [&_h2]:font-semibold [&_h2]:my-1 [&_h3]:text-sm [&_h3]:font-semibold [&_h3]:my-1 [&_iframe]:aspect-video [&_iframe]:w-full [&_iframe]:max-w-full [&_iframe]:rounded-lg",
          className,
        )}
        dangerouslySetInnerHTML={{ __html: body }}
      />
    );
  }
  return <p className={cn("whitespace-pre-wrap", className)}>{body}</p>;
}
