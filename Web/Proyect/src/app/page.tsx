import { SiteHeader } from "@/components/layout";
import { ForthcomingSection, HeroSection } from "@/components/sections";

const FORTHCOMING_ID = "section-02";

export default function Page() {
  return (
    <>
      <SiteHeader />
      <main>
        <HeroSection scrollTargetId={FORTHCOMING_ID} />
        <ForthcomingSection id={FORTHCOMING_ID} />
      </main>
    </>
  );
}
