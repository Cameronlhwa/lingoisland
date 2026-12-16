import AppLogo from "@/components/app/AppLogo";
import styles from "./Passage.module.css";

// The experiment and progress requests can finish on different frames.
// Keep the same background until the first question is ready to mount.
export default function OnboardingLoading() {
  return (
    <div className={`${styles.shell} ${styles.loading} flex min-h-[100dvh] flex-col items-center`}>
      <link rel="preload" as="image" href="/onboarding/motion-studies/lagoon.webp" />
      <link rel="preload" as="image" href="/onboarding/journey-island-v2.webp" />
      <div className={styles.brand}><AppLogo /></div>
      <p role="status" className="my-auto text-center text-sm text-[#4F6E83]">
        Loading your plan…
      </p>
    </div>
  );
}
