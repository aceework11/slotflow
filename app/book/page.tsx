import { SiteHeader, SiteFooter, Page } from "@/components/shell";
import { BookingFlow } from "@/components/booking-flow";
import { dayKey } from "@/lib/utils";

export const metadata = {
  title: "Book an appointment · SlotFlow",
};

// Availability depends on the current time, so this page is always dynamic.
export const dynamic = "force-dynamic";

export default function BookPage() {
  return (
    <>
      <SiteHeader />
      <Page
        title="Book an appointment"
        lede="Pick a service and a time. Availability is computed live from the service duration, shop hours, and bookings already on the calendar."
      >
        <BookingFlow today={dayKey(new Date())} />
      </Page>
      <SiteFooter />
    </>
  );
}
