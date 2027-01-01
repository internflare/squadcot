import { MarketingNav, MarketingHero } from "@/polymet/components/marketing-hero";
import { MarketingFeatures, MarketingAudience } from "@/polymet/components/marketing-features";
import { MarketingInternflare, MarketingHow, MarketingCta, MarketingFooter } from "@/polymet/components/marketing-closing";

export function MarketingHomePage() {
  return (
    <div className="min-h-screen scroll-smooth bg-background text-foreground">
      <MarketingNav />
      <main>
        <MarketingHero />
        <MarketingFeatures />
        <MarketingAudience />
        <MarketingInternflare />
        <MarketingHow />
        <MarketingCta />
      </main>
      <MarketingFooter />
    </div>
  );
}
