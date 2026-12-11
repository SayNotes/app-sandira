import { Hero } from "@/components/landing/hero";
import {
  AboutSection,
  CaseStudiesSection,
  CtaSection,
  DiffPreviewSection,
  FlowSection,
  QvSection,
  RolesSection,
  VerifySection,
} from "@/components/landing/sections";
import { SiteFooter } from "@/components/site-footer";

export default function HomePage() {
  return (
    <>
      <main>
        <Hero />
        <AboutSection />
        <FlowSection />
        <QvSection />
        <DiffPreviewSection />
        <CaseStudiesSection />
        <RolesSection />
        <VerifySection />
        <CtaSection />
      </main>
      <SiteFooter />
    </>
  );
}
