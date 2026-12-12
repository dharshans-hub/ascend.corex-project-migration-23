import { createFileRoute } from "@tanstack/react-router";

import { MedicalVault } from "@/components/elder/MedicalVault";

const title = "Medical Records & Medical ID — ElderBuddy";
const description =
  "Keep blood group, conditions, allergies, daily medicines, implants and prescription photos on this device, ready to show a doctor.";

export const Route = createFileRoute("/medical")({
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
  component: MedicalVault,
});
