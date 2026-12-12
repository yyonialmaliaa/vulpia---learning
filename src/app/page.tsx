import { Features } from "@/components/landing/features";
import { Hero } from "@/components/landing/hero";
import { LandingNav } from "@/components/landing/landing-nav";
import { CallToAction, Faq, Footer, HowItWorks, Roles, Security } from "@/components/landing/sections";

export default function LandingPage() {
  return (
    <>
      <LandingNav />
      <main>
        <Hero />
        <Features />
        <Roles />
        <HowItWorks />
        <Security />
        <Faq />
        <CallToAction />
      </main>
      <Footer />
    </>
  );
}
