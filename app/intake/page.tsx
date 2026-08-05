import { SiteHeader, SiteFooter, Page } from "@/components/shell";
import { IntakePanel } from "@/components/intake-panel";

export const metadata = {
  title: "AI intake · SlotFlow",
};

export default function IntakePage() {
  const live = Boolean(process.env.ANTHROPIC_API_KEY);

  return (
    <>
      <SiteHeader />
      <Page
        title="AI intake"
        lede={
          live
            ? "Describe the fault in your own words. Claude returns structured fields against a fixed schema, then hands them to the booking form."
            : "Describe the fault in your own words. No API key is set, so a deterministic rule extractor is running instead of the model. The flow is identical either way."
        }
      >
        <IntakePanel />
      </Page>
      <SiteFooter />
    </>
  );
}
