<script setup>
import { onMounted } from "vue";
import { useLandingStore } from "@/store/landing";
import Navbar from "./Navbar.vue";
import HeroSection from "./HeroSection.vue";
import TrustSection from "./TrustSection.vue";
import PackageSection from "./PackageSection.vue";
import AdvantagesSection from "./AdvantagesSection.vue";
import AudienceSection from "./AudienceSection.vue";
import CoverageSection from "./CoverageSection.vue";
import SpeedSection from "./SpeedSection.vue";
import TestimonialSection from "./TestimonialSection.vue";
import GallerySection from "./GallerySection.vue";
import FaqSection from "./FaqSection.vue";
import TeamSection from "./TeamSection.vue";
import CtaSection from "./CtaSection.vue";
import FooterSection from "./FooterSection.vue";
import WhatsappButton from "./WhatsappButton.vue";

const landing = useLandingStore();
onMounted(() => landing.fetchPublic());
</script>

<template>
  <div class="font-sans antialiased bg-white">
    <Navbar />
    <main>
      <HeroSection />
      <TrustSection />
      <PackageSection />
      <AdvantagesSection />
      <AudienceSection />
      <CoverageSection />
      <SpeedSection />
      <TestimonialSection />
      <GallerySection />
      <FaqSection />
      <TeamSection />
      <CtaSection />
    </main>
    <FooterSection />
    <WhatsappButton />
  </div>
</template>
