import { identifyMedicine, type MedicineResult } from "./gemini";
import { tr, type Lang, type StrKey } from "./i18n";

export type DemoMedicine = {
  id: string;
  name: string;
  genericName: string;
  purposeKey: StrKey;
};

// Clearly labelled samples let a caregiver check the complete scan flow without a camera or AI key.
export const DEMO_MEDICINES: readonly DemoMedicine[] = [
  {
    id: "dolo-650",
    name: "Dolo 650",
    genericName: "Paracetamol 650 mg",
    purposeKey: "demoDoloPurpose",
  },
  {
    id: "telma-40",
    name: "Telma 40",
    genericName: "Telmisartan 40 mg",
    purposeKey: "demoTelmaPurpose",
  },
  {
    id: "glycomet-500",
    name: "Glycomet 500",
    genericName: "Metformin 500 mg",
    purposeKey: "demoGlycometPurpose",
  },
  {
    id: "shelcal-500",
    name: "Shelcal 500",
    genericName: "Calcium + Vitamin D3",
    purposeKey: "demoShelcalPurpose",
  },
];

export function demoMedicine(id: string, lang: Lang): MedicineResult | null {
  const demo = DEMO_MEDICINES.find((item) => item.id === id);
  if (!demo) return null;
  return { name: demo.name, genericName: demo.genericName, purpose: tr(lang, demo.purposeKey) };
}

/** A missing key always produces a labelled demo; a saved key is sent unchanged to Gemini. */
export async function scanMedicinePhoto(
  base64: string,
  mime: string,
  lang: Lang,
  key: string,
): Promise<{ result: MedicineResult | null; demo: boolean }> {
  if (!key.trim()) return { result: demoMedicine("dolo-650", lang), demo: true };
  return { result: await identifyMedicine(base64, mime, lang, key), demo: false };
}
