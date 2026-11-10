import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowUp, Shield, Smartphone, Layers, Share2 } from "lucide-react";

// Lower sections of the home page: Sharing System Training video, the
// "Share Your Experience" pricing/guides grid, the CTA band, and the footer.
// Extracted so the Index route file stays manageable.

export const HomeLowerSections = ({
  onContactOpen,
}: {
  onContactOpen: () => void;
}) => {
  return (
    <>
      {/* Sharing System Training Section */}
      <section className="py-20 px-4">
        <div className="container mx-auto max-w-5xl text-center">
          <h2 className="font-heading text-5xl md:text-5xl font-bold mb-12">
            Sharing System <span className="text-primary">Training</span>
          </h2>
          <div className="mb-8 max-w-4xl mx-auto rounded-2xl shadow-2xl border overflow-hidden aspect-video bg-muted relative">
            <iframe
              className="absolute inset-0 w-full h-full"
              src="https://www.youtube.com/embed/v78JTL5Utpo?rel=0"
              title="Sharing System Training"
              frameBorder="0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            ></iframe>
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-24 bg-secondary/80">
        <div className="container mx-auto px-4 max-w-5xl">
          <div className="text-center mb-16">
            <h2 className="font-heading text-5xl md:text-5xl font-bold mb-4">
              <span className="text-primary">Share</span> Your Experience.
            </h2>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto mb-8">
              The strength of our sharing system comes from authentic stories.
              Every testimonial helps educate, inspire, and support others who
              are learning about Life's Abundance.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <Card className="border-none shadow-md overflow-hidden bg-white">
              <CardHeader>
                <div className="w-10 h-10 rounded-lg bg-emerald-100 flex items-center justify-center mb-3">
                  <Shield className="w-5 h-5 text-emerald-600" />
                </div>
                <CardTitle className="font-heading text-xl">
                  Compliance Guides
                </CardTitle>
                <div className="text-sm text-muted-foreground pt-2">
                  <ul className="list-disc pl-5 space-y-1.5">
                    <li>
                      <a
                        href="https://storage.googleapis.com/msgsndr/t98o5EUsVoAcuQFdUFRq/media/da972237-98cc-43d9-97f6-f1e6987c60cb.pdf"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary hover:underline"
                      >
                        Product Guidelines
                      </a>
                    </li>
                    <li>
                      <a
                        href="https://storage.googleapis.com/msgsndr/t98o5EUsVoAcuQFdUFRq/media/198f7c38-1255-4d75-bbf8-650668419aed.pdf"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary hover:underline"
                      >
                        Opportunity Guidelines
                      </a>
                    </li>
                  </ul>
                </div>
              </CardHeader>
            </Card>

            <Card className="border-none shadow-md overflow-hidden bg-white">
              <CardHeader>
                <div className="w-10 h-10 rounded-lg bg-purple-100 flex items-center justify-center mb-3">
                  <Layers className="w-5 h-5 text-purple-600" />
                </div>
                <CardTitle className="font-heading text-xl">
                  Release Forms
                </CardTitle>
                <div className="text-sm text-muted-foreground pt-2">
                  <ul className="list-disc pl-5 space-y-1.5">
                    <li>
                      <a
                        href="https://storage.googleapis.com/msgsndr/t98o5EUsVoAcuQFdUFRq/media/eccb818d-ad62-4044-a738-5b00c944d3b2.pdf"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary hover:underline"
                      >
                        Video Release Form
                      </a>
                    </li>
                  </ul>
                </div>
              </CardHeader>
            </Card>

            <Card className="border-none shadow-md overflow-hidden bg-white">
              <CardHeader>
                <div className="w-10 h-10 rounded-lg bg-orange-100 flex items-center justify-center mb-3">
                  <Smartphone className="w-5 h-5 text-orange-600" />
                </div>
                <CardTitle className="font-heading text-xl">
                  System Overview
                </CardTitle>
                <div className="text-sm text-muted-foreground pt-2">
                  <ul className="list-disc pl-5 space-y-1.5">
                    <li>
                      <a
                        href="https://storage.googleapis.com/msgsndr/t98o5EUsVoAcuQFdUFRq/media/5733d6eb-48ec-46ab-bf89-e9391dbcd4f9.pdf"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary hover:underline"
                      >
                        System Overview
                      </a>
                    </li>
                  </ul>
                </div>
              </CardHeader>
            </Card>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-24 bg-primary text-primary-foreground">
        <div className="container mx-auto px-4 max-w-4xl text-center">
          <h2 className="font-heading text-5xl md:text-5xl font-bold mb-6">
            You've Got This.
          </h2>
          <p className="text-primary-foreground/80 text-xl mb-10 max-w-2xl mx-auto">
            You will grow with your efforts.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Button
              size="lg"
              variant="secondary"
              className="rounded-full px-8 text-base font-semibold text-primary hover:bg-white/90"
              onClick={onContactOpen}
            >
              Contact Us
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
            <span className="font-heading font-bold text-lg">
              The Sharing System
            </span>
          </div>
          <div className="flex gap-6 text-sm text-muted-foreground">
            <a href="#" className="hover:text-foreground">
              Privacy
            </a>
            <a href="#" className="hover:text-foreground">
              Terms
            </a>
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
