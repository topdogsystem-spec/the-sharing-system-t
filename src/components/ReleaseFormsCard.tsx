// Release Forms card: shows the Video Release Form link plus a "Share Release
// Form" button. Premium/admin members can enter a recipient name and mint a
// shareable link that, when signed, is recorded in their Shared Release Forms
// stats card and the admin dashboard.

import { useState } from "react";
import { Loader2, Share2, Copy, Check } from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";

import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useIsPremium } from "@/hooks/useIsPremium";
import { mintReleaseFormShare } from "@/lib/release-form-shares.functions";
import { trackReleaseFormShared } from "@/lib/tracking";

export function ReleaseFormsCard() {
  const { isPremium, loaded } = useIsPremium();
  const mintShare = useServerFn(mintReleaseFormShare);
  const [showShare, setShowShare] = useState(false);
  const [recipientName, setRecipientName] = useState("");
  const [minting, setMinting] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const canShare = isPremium && loaded;

  async function handleShare() {
    if (minting) return;
    setMinting(true);
    try {
      const token = await mintShare({
        data: { recipientName: recipientName.trim() || undefined },
      });
      const origin =
        typeof window !== "undefined" ? window.location.origin : "";
      const url = `${origin}/video-release?t=${token}`;
      setShareUrl(url);
      trackReleaseFormShared({
        recipientName: recipientName.trim() || undefined,
      });
      toast.success("Release form link created — copy and share it.");
    } catch {
      toast.error("Could not create the release form link.");
    } finally {
      setMinting(false);
    }
  }

  async function copyLink() {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast.success("Link copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy the link.");
    }
  }

  return (
    <Card className="border-none shadow-md overflow-hidden bg-white">
      <CardHeader>
        <div className="w-10 h-10 rounded-lg bg-purple-100 flex items-center justify-center mb-3">
          <Share2 className="w-5 h-5 text-purple-600" />
        </div>
        <CardTitle className="font-heading text-xl">Release Forms</CardTitle>
        <div className="text-sm text-muted-foreground pt-2">
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <a
                href="/video-release"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline"
              >
                Video Release Form
              </a>
            </li>
          </ul>

          {/* Share Release Form — premium only */}
          {canShare && (
            <div className="mt-4 list-none">
              {!showShare && !shareUrl && (
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={() => setShowShare(true)}
                >
                  <Share2 className="mr-2 h-4 w-4" />
                  Share Release Form
                </Button>
              )}

              {showShare && !shareUrl && (
                <div className="space-y-2">
                  <Input
                    placeholder="Recipient name (optional)"
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    className="text-sm"
                  />
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      className="flex-1"
                      onClick={() => void handleShare()}
                      disabled={minting}
                    >
                      {minting ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <Share2 className="mr-2 h-4 w-4" />
                      )}
                      Create link
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setShowShare(false);
                        setRecipientName("");
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              )}

              {shareUrl && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 rounded-md border border-input bg-background p-2">
                    <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
                      {shareUrl}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void copyLink()}
                      className="shrink-0"
                    >
                      {copied ? (
                        <Check className="h-4 w-4 text-primary" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full"
                    onClick={() => {
                      setShareUrl(null);
                      setShowShare(false);
                      setRecipientName("");
                    }}
                  >
                    Create another link
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </CardHeader>
    </Card>
  );
}
