import React, { useState, useMemo, useRef, useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { VideoCarousel } from "@/components/VideoCarousel";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  ArrowUp,
  Shield,
  Video,
  QrCode,
  Smartphone,
  Layers,
  LogOut,
  Share2,
  FileText,
  Search,
  X,
  Heart,
  User,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { categories } from "@/components/videoCategories";
import type { Category } from "@/components/videoCategories";
import { ContactForm } from "@/components/ContactForm";
import { useFavorites } from "@/hooks/useFavorites";
import { useAllVideoReviews } from "@/hooks/useAllVideoReviews";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { supabase } from "@/integrations/supabase/client";

// Flatten all videos across categories for search, preserving category context
type FlatVideo = {
  id: string;
  name?: string;
  isLandscape?: boolean;
  categoryBadge: string;
};

const allVideos: FlatVideo[] = categories.flatMap((c) =>
  c.videos.map((v) => ({ ...v, categoryBadge: c.badge })),
);

// Unique heading names for autocomplete suggestions
const allHeadingNames = Array.from(
  new Set(
    allVideos
      .map((v) => v.name)
      .filter((n): n is string => Boolean(n && n.trim())),
  ),
).sort();

const Index = () => {
  const { toast } = useToast();
  const { favorites, isFavorite, toggleFavorite } = useFavorites();
  const { summaryFor: ratingSummaryFor, refetch: refetchReviews } =
    useAllVideoReviews();
  const { isAdmin } = useIsAdmin();
  const [activeCategory, setActiveCategory] = useState("Furry Fans");
  const [activeSubCategory, setActiveSubCategory] = useState<string | null>(
    null,
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [searchActive, setSearchActive] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  const isFavoritesCategory = activeCategory === "Favorites";

  const favoritesCategory = useMemo<Category>(
    () => ({
      badge: "Favorites",
      // Attach the original category badge so isFavorite checks resolve correctly
      videos: favorites.map((f) => ({
        ...f.video,
        categoryBadge: f.categoryBadge,
      })) as any,
    }),
    [favorites],
  );

  const activeCategoryData: Category = isFavoritesCategory
    ? favoritesCategory
    : categories.find((c) => c.badge === activeCategory) || categories[0];

  const handleCategoryChange = (badge: string) => {
    setActiveCategory(badge);
    setActiveSubCategory(null);
    // Clear any active search when a category is chosen
    setSearchQuery("");
    setSearchActive(false);
  };

  // Autocomplete suggestions based on current query
  const suggestions = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase();
    return allHeadingNames
      .filter((name) => name.toLowerCase().includes(q))
      .slice(0, 6);
  }, [searchQuery]);

  // Search results: videos whose heading name matches the query
  const searchResults = useMemo(() => {
    if (!searchActive || !searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase();
    return allVideos.filter((v) => v.name?.toLowerCase().includes(q));
  }, [searchQuery, searchActive]);

  // Determine which videos to show based on search or sub-category selection
  const displayVideos = searchActive
    ? searchResults
    : activeCategoryData.subCategories && activeSubCategory
      ? activeCategoryData.subCategories.find(
          (s) => s.name === activeSubCategory,
        )?.videos || []
      : activeCategoryData.videos;

  // Close suggestions when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSearchSubmit = () => {
    if (searchQuery.trim()) {
      setSearchActive(true);
      setShowSuggestions(false);
    }
  };

  const handleClearSearch = () => {
    setSearchQuery("");
    setSearchActive(false);
  };

  const handleSuggestionClick = (name: string) => {
    setSearchQuery(name);
    setSearchActive(true);
    setShowSuggestions(false);
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <div className="min-h-screen bg-background font-sans selection:bg-primary/20">
      {/* Navigation */}
      <nav className="fixed top-0 w-full border-b bg-white z-50">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between relative">
          <Link
            to="/"
            className="flex items-center gap-2 z-10"
            aria-label="The Sharing System home"
          >
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
              <Share2 className="w-5 h-5 text-primary-foreground" />
            </div>
            <span className="font-heading font-bold text-xl tracking-tight">
              The Sharing System
            </span>
          </Link>
          <div className="hidden md:flex absolute left-1/2 -translate-x-1/2 items-center gap-6 text-sm font-medium text-muted-foreground">
            <a
              href="#features"
              className="hover:text-foreground transition-colors"
              onClick={(e) => {
                e.preventDefault();
                document
                  .getElementById("features")
                  ?.scrollIntoView({ behavior: "smooth" });
              }}
            >
              Videos
            </a>
            <a
              href="#pricing"
              className="hover:text-foreground transition-colors"
              onClick={(e) => {
                e.preventDefault();
                document
                  .getElementById("pricing")
                  ?.scrollIntoView({ behavior: "smooth" });
              }}
            >
              Documents
            </a>
          </div>
          <div className="flex items-center gap-2 z-10">
            {isAdmin && (
              <Link
                to="/admin"
                className="flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-sm font-medium text-muted-foreground shadow-sm transition-colors hover:bg-muted hover:text-foreground"
              >
                <Shield className="h-4 w-4" />
                <span className="hidden sm:inline">Admin</span>
              </Link>
            )}
            <Link
              to="/profile"
              className="flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-sm font-medium text-muted-foreground shadow-sm transition-colors hover:bg-muted hover:text-foreground"
            >
              <User className="h-4 w-4" />
              <span className="hidden sm:inline">My Profile</span>
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-sm font-medium text-muted-foreground shadow-sm transition-colors hover:bg-muted hover:text-foreground"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="pt-32 pb-20 md:pt-48 md:pb-32 px-4">
        <div className="container mx-auto max-w-5xl text-center">
          <h1 className="font-heading text-5xl md:text-7xl font-extrabold tracking-tight mb-8 text-balance leading-[1.1]">
            Copy. Paste. <span className="text-primary">Send.</span>
          </h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto leading-snug font-bold">
            The Get to Know Life's Abundance Sharing System
          </p>
          <p className="text-xl font-medium text-primary mb-10 max-w-2xl mx-auto leading-snug">
            Simple. Authentic. Effective.
          </p>

          {/* Hero Video */}
          <div className="mb-8 max-w-4xl mx-auto rounded-2xl shadow-2xl border overflow-hidden aspect-video bg-muted relative">
            <iframe
              className="absolute inset-0 w-full h-full"
              src="https://www.youtube.com/embed/XULghgQLD-g?rel=0"
              title="YouTube video player"
              frameBorder="0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            ></iframe>
          </div>

          <div className="flex flex-row items-center justify-center gap-3 md:gap-4 mb-12">
            <Button
              asChild
              size="lg"
              className="rounded-full px-4 md:px-8 text-sm md:text-base font-semibold w-auto"
            >
              <a
                href="https://storage.googleapis.com/msgsndr/t98o5EUsVoAcuQFdUFRq/media/5733d6eb-48ec-46ab-bf89-e9391dbcd4f9.pdf"
                target="_blank"
                rel="noopener noreferrer"
              >
                <FileText className="mr-2 w-4 h-4" />
                System Overview
              </a>
            </Button>
          </div>
        </div>
      </section>

      {/* Bento Grid Features Section */}
      <section id="features" className="py-20 bg-secondary/80">
        <div className="container mx-auto px-4 max-w-6xl">
          <div className="text-center mb-16">
            <h2 className="font-heading text-5xl md:text-5xl font-bold mb-4">
              <span className="text-primary">Get to Know</span>
              <br />
              Life's Abundance Video Library
            </h2>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
              We naturally share things we love. It's how we communicate. That's
              exacltly why this system works. Just copy, paste, and send — no
              pressure, just share.{" "}
            </p>
          </div>

          <div className="space-y-8 mb-20 px-4 md:px-12">
            {/* Search input (above category buttons) */}
            <div className="flex justify-center">
              <div ref={searchContainerRef} className="relative w-full sm:w-64">
                <div className="relative flex items-center">
                  <Search className="absolute left-3 w-4 h-4 text-muted-foreground pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setSearchActive(false);
                      setShowSuggestions(true);
                    }}
                    onFocus={() => setShowSuggestions(true)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleSearchSubmit();
                      }
                    }}
                    placeholder="Search videos..."
                    className="w-full pl-9 pr-8 py-2 text-sm rounded-full border border-input bg-background focus:outline-hidden focus:ring-2 focus:ring-primary/40 focus:border-primary transition-colors"
                  />
                  {searchQuery && (
                    <button
                      onClick={handleClearSearch}
                      className="absolute right-2 w-6 h-6 flex items-center justify-center rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                      aria-label="Clear search"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Autocomplete suggestions */}
                {showSuggestions && suggestions.length > 0 && (
                  <div className="absolute top-full left-0 right-0 mt-2 bg-background border border-border rounded-xl shadow-lg z-20 overflow-hidden">
                    {suggestions.map((name, i) => (
                      <button
                        key={i}
                        onClick={() => handleSuggestionClick(name)}
                        className="w-full text-left px-4 py-2 text-sm hover:bg-primary/10 transition-colors flex items-center gap-2"
                      >
                        <Search className="w-3 h-3 text-muted-foreground" />
                        {name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Main category buttons */}
            <div className="flex flex-wrap items-center justify-center gap-2 md:gap-4">
              {categories.map((category, i) => (
                <button
                  key={i}
                  onClick={() => handleCategoryChange(category.badge)}
                  className={`px-4 py-2 text-sm font-medium rounded-full transition-colors ${
                    !searchActive && activeCategory === category.badge
                      ? "bg-primary text-primary-foreground"
                      : "bg-primary/10 text-primary hover:bg-primary/20"
                  }`}
                >
                  {category.badge}
                </button>
              ))}
              <button
                onClick={() => handleCategoryChange("Favorites")}
                className={`px-4 py-2 text-sm font-medium rounded-full transition-colors flex items-center gap-1.5 ${
                  !searchActive && isFavoritesCategory
                    ? "bg-youtube text-youtube-foreground"
                    : "bg-youtube/10 text-youtube hover:bg-youtube/20"
                }`}
              >
                <Heart
                  className={`w-3.5 h-3.5 ${isFavoritesCategory ? "fill-current" : ""}`}
                />
                Favorites
                {favorites.length > 0 && (
                  <span className="ml-1 text-xs opacity-80">
                    ({favorites.length})
                  </span>
                )}
              </button>
            </div>

            {/* Sub-category buttons (only for Real Experiences and Why Switch, hidden during search) */}
            {!searchActive && activeCategoryData.subCategories && (
              <div className="flex flex-wrap justify-center gap-2 md:gap-3">
                <button
                  onClick={() => setActiveSubCategory(null)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-full transition-colors ${
                    activeSubCategory === null
                      ? "bg-primary/80 text-primary-foreground"
                      : "bg-primary/5 text-primary/70 hover:bg-primary/15"
                  }`}
                >
                  All
                </button>
                {activeCategoryData.subCategories.map((sub, i) => (
                  <button
                    key={i}
                    onClick={() => setActiveSubCategory(sub.name)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-full transition-colors ${
                      activeSubCategory === sub.name
                        ? "bg-primary/80 text-primary-foreground"
                        : "bg-primary/5 text-primary/70 hover:bg-primary/15"
                    }`}
                  >
                    {sub.name}
                  </button>
                ))}
              </div>
            )}

            <div className="flex flex-col gap-6">
              {searchActive && (
                <div className="text-center text-sm text-muted-foreground">
                  {searchResults.length > 0
                    ? `Showing ${searchResults.length} result${searchResults.length !== 1 ? "s" : ""} for "${searchQuery}"`
                    : `No videos found for "${searchQuery}"`}
                </div>
              )}
              <VideoCarousel
                displayVideos={displayVideos}
                searchActive={searchActive}
                activeCategory={activeCategory}
                activeCategoryData={activeCategoryData}
                activeSubCategory={activeSubCategory}
                searchQuery={searchQuery}
                searchResults={searchResults}
                isFavoritesCategory={isFavoritesCategory}
                favoritesCount={favorites.length}
                toast={toast}
                isFavorite={isFavorite}
                toggleFavorite={toggleFavorite}
                ratingSummaryFor={ratingSummaryFor}
                onReviewsChanged={refetchReviews}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:auto-rows-[300px]">
            {/* Large Card */}
            <Card className="md:col-span-2 border-none shadow-lg overflow-hidden relative bg-white group">
              <CardHeader className="relative z-10">
                <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mb-4">
                  <Video className="w-6 h-6 text-primary" />
                </div>
                <CardTitle className="font-heading text-2xl">
                  Let the Videos Do the Talking
                </CardTitle>
                <CardDescription className="text-base">
                  We created the Get to Know Life's Abundance Video Library to
                  make sharing simple and easy. The library has five categories:
                  The Furry Fan Videos, Real Experience Videos, Why Switch
                  Videos, Genuine Opportunity Videos, and The Pet Professional
                  Corner Videos. Each one is designed to help people get to know
                  Life's Abundance a little better in a simple, natural way.
                </CardDescription>
              </CardHeader>
              <div className="absolute bottom-0 right-0 w-3/4 h-3/4 bg-gradient-to-tl from-primary/5 to-transparent rounded-tl-3xl border-t border-l border-primary/10 transition-transform duration-500 group-hover:scale-105 origin-bottom-right" />
            </Card>

            {/* Medium Card 1 */}
            <Card className="border-none shadow-md overflow-hidden bg-white flex flex-col justify-center">
              <CardHeader className="pb-2 flex flex-col items-center text-center">
                <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center mb-3">
                  <QrCode className="w-5 h-5 text-blue-600" />
                </div>
                <CardTitle className="font-heading text-xl">
                  YouTube Video Library
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col items-center justify-center pb-6 pt-2 gap-2">
                <img
                  src="https://storage.googleapis.com/msgsndr/t98o5EUsVoAcuQFdUFRq/media/cbd2e9f6-833e-4509-8f18-a0f1cc4ef595.png"
                  alt="YouTube Video Library QR Code"
                  className="w-28 h-28 object-contain rounded-xl shadow-xs border border-border/50"
                />
                <p className="text-sm text-muted-foreground mt-1 text-center">
                  Scan the QR code or{" "}
                  <a
                    href="https://www.youtube.com/channel/UCRvmakXG_FARO4K6E7n4r6Q"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline"
                  >
                    click this link
                  </a>
                  .
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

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
            {/* Bank-grade Security */}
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

            {/* Integrations */}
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

            {/* Mobile Optimized */}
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
            <Dialog>
              <DialogTrigger asChild>
                <Button
                  size="lg"
                  variant="secondary"
                  className="rounded-full px-8 text-base font-semibold text-primary hover:bg-white/90"
                >
                  Contact Us
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                  <DialogTitle>Contact Us</DialogTitle>
                </DialogHeader>
                <ContactForm />
              </DialogContent>
            </Dialog>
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
            <a href="#" className="hover:text-foreground">
              Contact
            </a>
          </div>
          <p className="text-sm text-muted-foreground">
            © {new Date().getFullYear()} The Sharing System. All rights
            reserved.
          </p>
        </div>
      </footer>
    </div>
  );
};

export default Index;
