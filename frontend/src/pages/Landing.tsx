import { CTA } from "../components/landing/CTA";
import { CurriculumPreview } from "../components/landing/CurriculumPreview";
import { Footer } from "../components/landing/Footer";
import { Header } from "../components/landing/Header";
import { Hero } from "../components/landing/Hero";
import { HowItWorks } from "../components/landing/HowItWorks";
import { Playground } from "../components/landing/Playground";

export function Landing() {
  return (
    <main className="gauntlex-page overflow-x-clip bg-bg">
      <Header />
      <Hero />
      <HowItWorks />
      <Playground />
      <CurriculumPreview />
      <CTA />
      <Footer />
    </main>
  );
}
