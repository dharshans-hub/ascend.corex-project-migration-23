import { createFileRoute } from "@tanstack/react-router";
import { MedicineReminders } from "@/components/elder/MedicineReminders";
const title = "Medicine Reminders — ElderBuddy";
const description =
  "Save daily medicine reminders, keep a seven-day dose history, and follow your current streak on this device.";
export const Route = createFileRoute("/reminders")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MedicineReminders,
});
