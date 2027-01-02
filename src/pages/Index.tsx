import { useState, useMemo, useRef, useEffect, useCallback } from "react";
import { getRouteApi, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { categories, groupByTitle } from "@/components/videoCategories";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { VideoCarousel } from "@/components/VideoCarousel";
import { BundleSelectionBar } from "@/components/BundleSelectionBar";
import { ShareDialog } from "@/components/ShareDialog";
import { HomeLowerSections } from "@/components/HomeLowerSections";
import { ShareVideoExperiences } from "@/components/ShareVideoExperiences";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Video, QrCode, Search, X } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { LibraryCategoryPicker } from "@/components/LibraryCategoryPicker";
import { useLibraryCategorySelection } from "@/hooks/useLibraryCategorySelection";
import { ContactForm } from "@/components/ContactForm";
import { useFavorites } from "@/hooks/useFavorites";
import { useAllVideoReviews } from "@/hooks/useAllVideoReviews";
import { useBundleSelection } from "@/hooks/useBundleSelection";
import { ShareContactProvider } from "@/hooks/useShareContact";
import { getContactShareTargetFn } from "@/lib/contacts.functions";
import { useWatchedVideos } from "@/hooks/useWatchedVideos";
import { useYouTubeCompletion } from "@/hooks/useYouTubeIframe";
import { SiteHeader } from "@/components/SiteHeader";
import { AnnouncementAutoPopup } from "@/components/AnnouncementBell";
import { WelcomeBackBanner } from "@/components/WelcomeBackBanner";
import { PromotionBanner } from "@/components/PromotionBanner";
import { PromotionClaimedDialog } from "@/components/PromotionClaimedDialog";
import { usePromotionClaim } from "@/hooks/usePromotionClaim";
import { useAllVideosWatchedTrigger } from "@/hooks/useAllVideosWatchedTrigger";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { MemberContestLeaderboardCard } from "@/components/MemberContestLeaderboardCard";
import { PagesLibrary } from "@/components/PagesLibrary";
import { bundleContentsLabel, isLibraryPageId } from "@/lib/library-pages";

// Flatten all videos across categories for search, preserving category context
type FlatVideo = {
  id: string;
  name?: string;
  num?: number;
  isLandscape?: boolean;
  categoryBadge: string;
};

const allVideos: FlatVideo[] = (() => {
  // Flatten every category's main video list, then deduplicate by `num` so
  // a video that appears in more than one category's main list (e.g. #53
  // "Companion Supplement" is in both Real Experiences and Why Switch) only
  // shows up once in search results. The first occurrence wins.
  const seen = new Set<number>();
  const out: FlatVideo[] = [];
  for (const c of categories) {
    for (const v of c.videos) {
      if (v.special) continue; // special cards aren't real YouTube videos
      if (v.num != null && seen.has(v.num)) continue;
      if (v.num != null) seen.add(v.num);
      out.push({ ...v, categoryBadge: c.badge });
    }
  }
  return out;
})();

// Unique heading names for autocomplete suggestions
const allHeadingNames = Array.from(
  new Set(
    allVideos
      .map((v) => v.name)
      .filter((n): n is string => Boolean(n && n.trim())),
  ),
).sort();

const libraryRouteApi = getRouteApi("/_authenticated/");

const Index = () => {
  const { toast } = useToast();
  const { isAdmin, isContributor } = useIsAdmin();
  const navigate = useNavigate();
  // Set when the member arrived from a contact's Share button.
  // `bundle` is set when they chose "make this part of a larger bundle" from
  // the contact manager's calculator — the page opens already in the bundle.
  const { contact: contactParam, bundle: bundleParam } =
    libraryRouteApi.useSearch();
  const fetchContactTarget = useServerFn(getContactShareTargetFn);
  const [shareContact, setShareContact] = useState<{
    id: string;
    name: string;
  } | null>(null);

  useEffect(() => {
    if (!contactParam) {
      setShareContact(null);
      return;
    }
    let cancelled = false;
    fetchContactTarget({ data: { contactId: contactParam } })
      .then((target) => {
        if (!cancelled) setShareContact(target);
      })
      .catch(() => {
        if (!cancelled) setShareContact(null);
      });
    return () => {
      cancelled = true;
    };
  }, [contactParam, fetchContactTarget]);
  const {
    favorites,
    isFavorite,
    toggleFavorite,
    loaded: favoritesLoaded,
  } = useFavorites();
  const { isWatched, toggleWatched, watched } = useWatchedVideos();
  const {
    justClaimed,
    dismissJustClaimed,
    status: promotionStatus,
  } = usePromotionClaim(watched);
  useAllVideosWatchedTrigger(watched);
  const { summaryFor: ratingSummaryFor, refetch: refetchReviews } =
    useAllVideoReviews();
  const {
    phase,
    selectedIds,
    selectedPageIds,
    copyingBundle,
    ackMessage,
    copiedNotice,
    pageTitle,
    setPageTitle,
    startFromVideo,
    startFromPage,
    startBuildFromPage,
    declinePrompt,
    acceptPrompt,
    toggleSelect,
    togglePageSelect,
    exitBundle,
    handleCopyBundle,
    openShareDialog,
    shareDialog: bundleShareDialog,
    closeShareDialog,
    shareContactPrompt,
  } = useBundleSelection(toast, shareContact);

  // Arrived with ?bundle=<pageId> (the member chose "make this part of a
  // larger bundle" from the contact manager's calculator): open the library in
  // build mode with that page already in the bundle, scrolled to the Pages
  // library so they can add more items. Runs once per page load.
  const seededBundleRef = useRef(false);
  useEffect(() => {
    if (!bundleParam || seededBundleRef.current) return;
    if (!isLibraryPageId(bundleParam)) return;
    seededBundleRef.current = true;
    startBuildFromPage(bundleParam);
    // The Pages library mounts a beat later (it waits on the admin/contributor
    // check), so look for it a few times instead of scrolling once and missing.
    let tries = 0;
    const scrollToPages = () => {
      const section = document.getElementById("pages");
      if (section) {
        section.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      if (tries++ < 20) window.setTimeout(scrollToPages, 150);
    };
    scrollToPages();
  }, [bundleParam, startBuildFromPage]);
  const {
    activeCategory,
    activeCategoryData,
    availableCategoryBadges,
    isFavoritesCategory,
    savedDefault,
    saveDefault,
    defaultNote,
    selectCategory,
  } = useLibraryCategorySelection({
    favorites,
    favoritesLoaded,
    isAdmin,
  });

  const [activeSubCategory, setActiveSubCategory] = useState<string | null>(
    null,
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [searchActive, setSearchActive] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const carouselRef = useRef<HTMLDivElement>(null);
  const heroIframeRef = useRef<HTMLIFrameElement | null>(null);
  // Gate the hero video's Watched checkbox on real playback (same pattern as
  // the video library) so members can't pre-check without finishing the video.
  const [heroViewed, setHeroViewed] = useState(false);
  useYouTubeCompletion(
    heroIframeRef,
    "XULghgQLD-g",
    () => setHeroViewed(true),
    true,
  );

  const handleCategoryChange = (badge: string) => {
    selectCategory(badge);
    setActiveSubCategory(null);
    setSearchQuery("");
    setSearchActive(false);
  };

  const suggestions = useMemo(() => {
    if (!searchQuery.trim())
      return [] as { key: string; label: string; query: string }[];
    const q = searchQuery.toLowerCase().trim();
    const results: { key: string; label: string; query: string }[] = [];
    // Number matches — if the query is (or starts with #) a number, suggest
    // videos by their library number (e.g. "53" → "#53 — Companion Supplement").
    const numQuery = q.replace(/^#/, "");
    if (numQuery !== "" && /^\d+$/.test(numQuery)) {
      const num = parseInt(numQuery, 10);
      for (const v of allVideos) {
        if (v.num === num) {
          const label = v.name ? `#${v.num} — ${v.name}` : `#${v.num}`;
          results.push({
            key: `num-${v.id}-${v.num}`,
            label,
            query: String(v.num),
          });
        }
      }
    }
    // Name matches (existing behavior)
    for (const name of allHeadingNames) {
      if (name.toLowerCase().includes(q)) {
        results.push({ key: `name-${name}`, label: name, query: name });
      }
    }
    return results.slice(0, 6);
  }, [searchQuery]);

  const searchResults = useMemo(() => {
    if (!searchActive || !searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase().trim();
    // Number search — if the query (optionally prefixed with #) is a pure
    // number, match videos by their library number instead of by name.
    const numQuery = q.replace(/^#/, "");
    if (numQuery !== "" && /^\d+$/.test(numQuery)) {
      const num = parseInt(numQuery, 10);
      return allVideos.filter((v) => v.num === num);
    }
    return allVideos.filter((v) => v.name?.toLowerCase().includes(q));
  }, [searchQuery, searchActive]);

  const displayVideos = groupByTitle(
    searchActive
      ? searchResults
      : activeCategoryData.subCategories && activeSubCategory
        ? activeCategoryData.subCategories.find(
            (s) => s.name === activeSubCategory,
          )?.videos || []
        : activeCategoryData.videos,
  );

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

  /**
   * Jump from a Share Video Experiences review to the owning category so the
   * user can find the video by its number badge. Switches category only — no
   * auto-scroll to the specific video.
   */
  const handleJumpToVideo = useCallback(
    (youtubeId: string) => {
      let ownerBadge: string | null = null;
      for (const c of categories) {
        if (c.videos.some((v) => v.id === youtubeId)) {
          ownerBadge = c.badge;
          break;
        }
        if (
          c.subCategories?.some((s) => s.videos.some((v) => v.id === youtubeId))
        ) {
          ownerBadge = c.badge;
          break;
        }
      }
      if (ownerBadge) {
        selectCategory(ownerBadge);
        setActiveSubCategory(null);
        setSearchQuery("");
        setSearchActive(false);
        // Scroll the carousel into view so the user can start navigating.
        carouselRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }
    },
    [selectCategory],
  );

  return (
    <div className="min-h-screen bg-background font-sans selection:bg-primary/20">
      {/* Navigation */}
      <SiteHeader />
      <WelcomeBackBanner />
      <PromotionBanner watched={watched} claimed={promotionStatus.claimed} />
      <AnnouncementAutoPopup />

      {/* Hero Section — hidden once the member marks the overview video watched */}
      {!isWatched("XULghgQLD-g") && (
        <section className="pt-40 pb-20 md:pt-56 md:pb-32 px-4">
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
            <div className="mb-6 max-w-4xl mx-auto rounded-2xl shadow-2xl border overflow-hidden aspect-video bg-muted relative">
              <iframe
                ref={heroIframeRef}
                className="absolute inset-0 w-full h-full"
                src="https://www.youtube.com/embed/XULghgQLD-g?rel=0&enablejsapi=1"
                title="YouTube video player"
                frameBorder="0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              ></iframe>
            </div>

            {/* Watched checkbox for the hero video — gated on full playback */}
            <div className="mb-12 flex items-center justify-center gap-1.5">
              <Checkbox
                checked={isWatched("XULghgQLD-g")}
                disabled={!heroViewed}
                onCheckedChange={() => {
                  if (!heroViewed) return;
                  toggleWatched("XULghgQLD-g", "Sharing System Overview");
                }}
                aria-label="Watched"
              />
              <span
                className={`font-medium text-[10px] ${heroViewed ? "text-primary" : "text-muted-foreground"}`}
              >
                Watched
              </span>
              <span className="text-sm text-muted-foreground ml-1.5">
                — After viewing this entire video, check the box to remove it
                from view.
              </span>
            </div>
          </div>
        </section>
      )}

      {/* Bento Grid Features Section */}
      <section id="features" className="py-20 bg-secondary/80">
        <div className="container mx-auto px-4 max-w-6xl">
          {/* Holiday Sharing Contest standings for members — names only, no counts,
              with the prize for each segment so the incentive stays visible. */}
          <div className="mb-10">
            <MemberContestLeaderboardCard />
          </div>

          <div className="text-center mb-8">
            <h2 className="font-heading text-3xl sm:text-4xl md:text-5xl font-bold mb-4">
              <span className="text-primary">Sharing System</span> Library
            </h2>
            <p className="text-muted-foreground text-sm md:text-lg max-w-2xl mx-auto">
              We naturally share things we love. It's how we communicate. That's
              exacltly why this system works. Just copy, paste, and send — no
              pressure, just share.{" "}
            </p>
          </div>

          <div className="space-y-8 mb-10 px-4 md:px-12">
            {/* Category dropdown + search + submit — one row */}
            <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-start sm:justify-center sm:gap-3">
              {/* Category dropdown; watched progress sits under the name.
                  On mobile this sits last (below search), so it carries
                  order-3 and the submit button order-1. */}
              <LibraryCategoryPicker
                activeCategory={activeCategory}
                activeCategoryData={activeCategoryData}
                availableCategoryBadges={availableCategoryBadges}
                savedDefault={savedDefault}
                defaultNote={defaultNote}
                isFavoritesCategory={isFavoritesCategory}
                watched={watched}
                onCategoryChange={handleCategoryChange}
                onSaveDefault={saveDefault}
              />

              {/* Search input */}
              <div
                ref={searchContainerRef}
                className="relative order-2 w-full sm:order-2 sm:w-64"
              >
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
                    {suggestions.map((s) => (
                      <button
                        key={s.key}
                        onClick={() => handleSuggestionClick(s.query)}
                        className="w-full text-left px-4 py-2 text-sm hover:bg-primary/10 transition-colors flex items-center gap-2"
                      >
                        <Search className="w-3 h-3 text-muted-foreground" />
                        {s.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Submit a Video */}
              <Button
                asChild
                size="sm"
                className="order-1 h-9 rounded-full px-4 sm:order-3"
              >
                <Link to="/submit-video">
                  <Video className="mr-2 h-4 w-4" />
                  Submit a Video
                </Link>
              </Button>
            </div>
            {/* Sub-category buttons */}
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

            <div ref={carouselRef} className="flex flex-col gap-6 scroll-mt-24">
              {shareContact && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/10 px-3 py-2">
                  <p className="text-sm font-medium">
                    Sharing to{" "}
                    <span className="font-bold">{shareContact.name}</span> —
                    everything you copy is saved to their contact card.
                  </p>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => navigate({ to: "/", search: {} })}
                  >
                    <X className="mr-1 h-3.5 w-3.5" />
                    Stop
                  </Button>
                </div>
              )}
              {searchActive && (
                <div className="text-center text-sm text-muted-foreground">
                  {searchResults.length > 0
                    ? `Showing ${searchResults.length} result${searchResults.length !== 1 ? "s" : ""} for "${searchQuery}"`
                    : `No videos found for "${searchQuery}"`}
                </div>
              )}
              <ShareContactProvider contact={shareContact}>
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
                  selectMode={phase === "build"}
                  selectedIds={selectedIds}
                  onToggleSelect={toggleSelect}
                  bundlePhase={phase}
                  onStartBundleFromVideo={startFromVideo}
                  isWatched={isWatched}
                  onToggleWatched={toggleWatched}
                />
              </ShareContactProvider>
            </div>
          </div>

          <div className="mx-auto w-full max-w-3xl">
            <ShareVideoExperiences onJumpToVideo={handleJumpToVideo} />
          </div>
        </div>
      </section>

      {/* Pages library — the second library, below the videos. Sharing Plus
          only, and for now limited to admins and calculator contributors.
          Wrapped in the same contact provider as the videos: a page shared
          from a contact's Share button has to land on that contact's card,
          exactly like a video does. */}
      {(isAdmin || isContributor) && (
        <ShareContactProvider contact={shareContact}>
          <PagesLibrary
            toast={toast}
            isFavorite={isFavorite}
            toggleFavorite={toggleFavorite}
            bundlePhase={phase}
            selectedPageIds={selectedPageIds}
            onTogglePageSelect={togglePageSelect}
            onStartBundleFromPage={startFromPage}
          />
        </ShareContactProvider>
      )}

      <HomeLowerSections onContactOpen={() => setContactOpen(true)} />

      {/* Admin bundle footer — prompt (Yes/No) after first Copy Page, then
          build mode with the Copy Bundle Link button. */}
      {phase !== "idle" && (
        <BundleSelectionBar
          phase={phase}
          selectedCount={selectedIds.length + selectedPageIds.length}
          breakdown={bundleContentsLabel(selectedIds, selectedPageIds)}
          copying={copyingBundle}
          ackMessage={ackMessage}
          copiedNotice={copiedNotice}
          pageTitle={pageTitle}
          onPageTitleChange={setPageTitle}
          onAccept={acceptPrompt}
          onDecline={declinePrompt}
          onExit={exitBundle}
          onCopy={handleCopyBundle}
          onShare={openShareDialog}
        />
      )}

      {/* YouTube-style share dialog (Text / Email / Copy) for the Sharing Plus
          Link bundle flow. Opens at the END of the flow — after the rep
          finalizes their video selections (or chooses "No" for a single
          video). Closing it moves to the naming phase. */}
      <ShareDialog
        open={bundleShareDialog !== null}
        onOpenChange={(v) => {
          if (!v) closeShareDialog();
        }}
        url={bundleShareDialog?.url ?? ""}
        videoName={bundleShareDialog?.name}
        // Last screen: "Add this person to your contacts?" — so a one-off send
        // never lands in the Contact Manager (and its Videos Sent list) unless
        // the member says yes. Omitted when the link already belongs to a
        // contact the member picked.
        contactPrompt={
          bundleShareDialog ? (shareContactPrompt ?? undefined) : undefined
        }
      />

      <Dialog open={contactOpen} onOpenChange={setContactOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Contact Us</DialogTitle>
          </DialogHeader>
          <ContactForm />
        </DialogContent>
      </Dialog>
      <PromotionClaimedDialog
        result={justClaimed}
        onClose={dismissJustClaimed}
      />
    </div>
  );
};

export default Index;
