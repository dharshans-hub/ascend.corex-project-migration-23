import {
  Accessibility,
  Activity,
  ClipboardList,
  HeartPulse,
  IdCard,
  Pill,
  Stethoscope,
  Trash2,
  TriangleAlert,
  UserRound,
} from "lucide-react";
import { useState } from "react";

import { HOSPITALS } from "@/elder/data";
import type { StrKey } from "@/elder/i18n";
import {
  BLOOD_GROUPS,
  CONDITIONS,
  DEVICES,
  LANGUAGE_CHOICES,
  SAMPLE_RECORD,
  addItem,
  emptyRecord,
  isEmptyRecord,
  type Gender,
  type MedicalRecord,
} from "@/elder/medical";
import { cn } from "@/lib/utils";

import { useApp } from "./AppProvider";
import { MedicalFiles } from "./MedicalFiles";
import { AddBox, ChipPicker, ItemList, Section, TextField, field } from "./MedicalParts";
import { PageTitle, btn } from "./ui";
import { useMedicalVault, type MedicalVaultState } from "./useMedicalVault";

const GENDERS: { id: Gender; key: StrKey }[] = [
  { id: "male", key: "medMale" },
  { id: "female", key: "medFemale" },
  { id: "other", key: "medOtherGender" },
];

function genderOf(value: string): Gender {
  return GENDERS.find((g) => g.id === value)?.id ?? "";
}

/** The Medical ID page: the written record, then the report photos. */
export function MedicalVault() {
  const { t } = useApp();
  const vault = useMedicalVault();
  const { record, files, ready, save, saveFiles } = vault;
  const [armed, setArmed] = useState(false);
  const clearAll = () => {
    if (!armed) {
      setArmed(true);
      return;
    }
    save(emptyRecord());
    saveFiles([]);
    setArmed(false);
  };

  return (
    <div className="flex flex-col gap-5" data-testid="medical-vault" data-ready={ready}>
      <PageTitle icon={<IdCard aria-hidden />}>{t("medId")}</PageTitle>
      <p className="text-xl text-muted-foreground">{t("medIntro")}</p>
      <MedicalInfo vault={vault} />
      <MedicalFiles files={files} saveFiles={saveFiles} />
      {(!isEmptyRecord(record) || files.length > 0) && (
        <button type="button" onClick={clearAll} className={cn(btn.danger, "min-h-16")}>
          <Trash2 aria-hidden />
          <span>{t(armed ? "medClearConfirm" : "medClear")}</span>
        </button>
      )}
    </div>
  );
}

/** Summary card, sample button and every written section of the record. */
export function MedicalInfo({ vault }: { vault: MedicalVaultState }) {
  const { t } = useApp();
  const { record, failed, save } = vault;
  const [armed, setArmed] = useState(false);
  const [note, setNote] = useState("");
  const set = (patch: Partial<MedicalRecord>) => {
    setArmed(false);
    setNote("");
    save({ ...record, ...patch });
  };

  const loadSample = () => {
    if (!isEmptyRecord(record) && !armed) {
      setArmed(true);
      return;
    }
    save({ ...SAMPLE_RECORD });
    setArmed(false);
    setNote(t("medSampleLoaded"));
  };

  return (
    <div className="flex flex-col gap-5" data-testid="medical-info">
      <IdSummary record={record} />

      <div className="grid gap-2">
        <button
          type="button"
          onClick={loadSample}
          data-testid="medical-sample"
          className={cn(btn.outline, "min-h-16 text-xl")}
        >
          <ClipboardList aria-hidden />
          <span>{t(armed ? "medSampleConfirm" : "medLoadSample")}</span>
        </button>
        {note && (
          <p role="status" className="text-lg font-bold text-mic">
            {note}
          </p>
        )}
        {failed && (
          <p
            role="alert"
            className="rounded-2xl bg-warning p-3 text-lg font-bold text-warning-foreground"
          >
            {t("medStorageFail")}
          </p>
        )}
      </div>

      <Section icon={<UserRound aria-hidden />} title={t("medProfile")} hint={t("medAutoSaved")}>
        <TextField
          label={t("medFullName")}
          value={record.name}
          onChange={(name) => set({ name })}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label={t("medAge")}
            value={record.age}
            onChange={(v) => set({ age: v.replace(/\D/g, "").slice(0, 3) })}
            inputMode="numeric"
            maxLength={3}
          />
          <label className="grid gap-1 text-lg font-bold">
            {t("medGender")}
            <select
              value={record.gender}
              onChange={(e) => set({ gender: genderOf(e.target.value) })}
              className={field}
            >
              <option value="">{t("medNotSet")}</option>
              {GENDERS.map((g) => (
                <option key={g.id} value={g.id}>
                  {t(g.key)}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-lg font-bold">
            {t("medBlood")}
            <select
              value={record.bloodGroup}
              onChange={(e) => set({ bloodGroup: e.target.value })}
              className={field}
            >
              <option value="">{t("medNotSet")}</option>
              {BLOOD_GROUPS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-lg font-bold">
            {t("medLanguage")}
            <select
              value={record.language}
              onChange={(e) => set({ language: e.target.value })}
              className={field}
            >
              <option value="">{t("medNotSet")}</option>
              {LANGUAGE_CHOICES.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </Section>

      <Section icon={<Activity aria-hidden />} title={t("medConditions")}>
        <ChipPicker
          label={t("medConditions")}
          choices={CONDITIONS}
          selected={record.conditions}
          onSelected={(conditions) => set({ conditions })}
          custom={record.otherConditions}
          onCustom={(otherConditions) => set({ otherConditions })}
          testId="medical-conditions"
        />
      </Section>

      <Section
        icon={<TriangleAlert aria-hidden />}
        title={t("medAllergies")}
        hint={t("medAllergyHint")}
        danger
      >
        <ItemList
          items={record.allergies}
          onChange={(allergies) => set({ allergies })}
          danger
          testId="medical-allergies"
        />
        <AddBox
          label={t("medAllergyLabel")}
          onAdd={(v) => set({ allergies: addItem(record.allergies, v) })}
        />
      </Section>

      <Section icon={<Pill aria-hidden />} title={t("medMeds")} hint={t("medMedHint")}>
        <ItemList
          items={record.medications}
          onChange={(medications) => set({ medications })}
          testId="medical-meds"
        />
        <AddBox
          label={t("medMedLabel")}
          onAdd={(v) => set({ medications: addItem(record.medications, v) })}
        />
      </Section>

      <Section icon={<Accessibility aria-hidden />} title={t("medDevices")}>
        <ChipPicker
          label={t("medDevices")}
          choices={DEVICES}
          selected={record.devices}
          onSelected={(devices) => set({ devices })}
          custom={record.otherDevices}
          onCustom={(otherDevices) => set({ otherDevices })}
          testId="medical-devices"
        />
      </Section>

      <Section icon={<Stethoscope aria-hidden />} title={t("medOptional")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label={t("medDoctorName")}
            value={record.doctorName}
            onChange={(doctorName) => set({ doctorName })}
          />
          <TextField
            label={t("medDoctorPhone")}
            value={record.doctorPhone}
            onChange={(doctorPhone) => set({ doctorPhone })}
            type="tel"
            inputMode="tel"
            maxLength={20}
          />
        </div>
        <TextField
          label={t("medHospital")}
          value={record.hospital}
          onChange={(hospital) => set({ hospital })}
          listId="eb-medical-hospitals"
        />
        <datalist id="eb-medical-hospitals">
          {HOSPITALS.map((h) => (
            <option key={h.id} value={h.name} />
          ))}
        </datalist>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label={t("medAbha")}
            value={record.abhaId}
            onChange={(abhaId) => set({ abhaId })}
            maxLength={30}
          />
          <TextField
            label={t("medInsurance")}
            value={record.insurance}
            onChange={(insurance) => set({ insurance })}
            maxLength={40}
          />
        </div>
      </Section>

    </div>
  );
}

/** The at-a-glance card a doctor or ambulance crew reads first. */
function IdSummary({ record }: { record: MedicalRecord }) {
  const { t } = useApp();
  const gender = GENDERS.find((g) => g.id === record.gender);
  const named = (ids: string[], choices: typeof CONDITIONS) =>
    choices.filter((c) => ids.includes(c.id)).map((c) => t(c.key));
  const conditions = [...named(record.conditions, CONDITIONS), ...record.otherConditions];
  const devices = [...named(record.devices, DEVICES), ...record.otherDevices];
  const who = [record.age && `${t("medAge")} ${record.age}`, gender && t(gender.key)].filter(
    (p): p is string => typeof p === "string" && p !== "",
  );
  const rows: [string, string[]][] = [
    [t("medConditions"), conditions],
    [t("medMeds"), record.medications],
    [t("medDevices"), devices],
  ];
  return (
    <section
      aria-label={t("medId")}
      data-testid="medical-summary"
      className="flex flex-col gap-4 rounded-3xl border-2 border-primary bg-primary p-5 text-primary-foreground shadow-card"
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-base font-bold uppercase">
            <HeartPulse className="size-6 shrink-0" aria-hidden />
            <span>{t("medIdShort")}</span>
          </p>
          <p className="text-3xl font-bold leading-tight break-words">
            {record.name || t("medNotSet")}
          </p>
          {who.length > 0 && <p className="text-xl">{who.join(" · ")}</p>}
        </div>
        <div className="grid shrink-0 justify-items-center rounded-2xl bg-card px-4 py-2 text-foreground">
          <span className="text-sm font-bold">{t("medBlood")}</span>
          <span className="text-4xl font-bold" data-testid="medical-blood">
            {record.bloodGroup || "—"}
          </span>
        </div>
      </div>
      <p
        className="rounded-2xl bg-emergency p-3 text-xl font-bold text-emergency-foreground"
        data-testid="medical-summary-allergy"
      >
        {t("medAllergies")}:{" "}
        {record.allergies.length ? record.allergies.join(", ") : t("medNoAllergies")}
      </p>
      <dl className="grid gap-2 text-lg">
        {rows.map(([label, values]) => (
          <div key={label}>
            <dt className="text-base font-bold opacity-90">{label}</dt>
            <dd className="font-bold break-words">
              {values.length ? values.join(", ") : t("medNone")}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
