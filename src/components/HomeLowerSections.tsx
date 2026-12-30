import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { ArrowUp, Share2 } from "lucide-react";

// Lower sections of the home page: the CTA band and the footer.
// Extracted so the Index route file stays manageable.

export const HomeLowerSections = ({
  onContactOpen,
}: {
  onContactOpen: () => void;
}) => {
  return (
    <>
      {/* CTA Section */}
      <section className="py-24 bg-primary text-primary-foreground">
        <div className="container mx-auto px-4 max-w-4xl text-center">
          <h2 className="font-heading text-5xl md:text-5xl font-bold mb-6">
            You've Got This.
          </h2>
          <p className="text-primary-foreground/80 text-xl mb-10 max-w-2xl mx-auto">
            Got questions, need account assistance, technical support, or have
            feedback? We're here to help.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Button
              size="lg"
              variant="secondary"
              className="rounded-full px-8 text-base font-semibold text-primary hover:bg-white/90"
              onClick={onContactOpen}
            >
              Message Us
            </Button>
            <Button
              size="lg"
              variant="secondary"
              className="rounded-full px-8 text-base font-semibold text-primary hover:bg-white/90 group"
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            >
              <ArrowUp className="mr-2 w-5 h-5 group-hover:-translate-y-1 transition-transform" />
              Back to Top
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 border-t bg-background">
        <div className="container mx-auto px-4 flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-2">
            <Share2 className="w-5 h-5 text-primary" />
            <div className="flex flex-col leading-tight">
              <span className="font-heading font-bold text-lg">
                The Sharing System
              </span>
              <span className="text-[11px] text-muted-foreground">
                A Healthy Endeavors company
              </span>
            </div>
          </div>
          <div className="flex gap-6 text-sm text-muted-foreground">
            <Link to="/privacy" className="hover:text-foreground">
              Privacy
            </Link>
            <Link to="/terms" className="hover:text-foreground">
              Terms
            </Link>
            <button
              type="button"
              className="hover:text-foreground transition-colors"
              onClick={onContactOpen}
            >
              Contact
            </button>
          </div>
          <p className="text-sm text-muted-foreground">
            © {new Date().getFullYear()} The Sharing System. All rights
            reserved.
          </p>
        </div>
      </footer>
    </>
  );
};
