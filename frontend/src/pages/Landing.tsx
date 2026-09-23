import { CTA } from "../components/landing/CTA";
import { CategoryPills } from "../components/landing/CategoryPills";
import { CurriculumPreview } from "../components/landing/CurriculumPreview";
import { Footer } from "../components/landing/Footer";
import { Header } from "../components/landing/Header";
import { Hero } from "../components/landing/Hero";
import { HowItWorks } from "../components/landing/HowItWorks";
import { Playground } from "../components/landing/Playground";

export function Landing() {
  return (
    <main className="gauntlex-page overflow-x-hidden bg-bg">
      <Header />
      <Hero />
      <div className="relative z-10 -mt-4 mb-10 px-4 sm:px-6 lg:px-8">
        <CategoryPills />
      </div>
      <HowItWorks />
      <Playground />
      <CurriculumPreview />
      <CTA />
      <Footer />
    </main>
  );
}
