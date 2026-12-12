import { useCallback, useEffect, useState } from "react";

import {
  MEDICAL_FILES_KEY,
  MEDICAL_KEY,
  emptyRecord,
  parseFiles,
  parseRecord,
  type MedicalFile,
  type MedicalRecord,
} from "@/elder/medical";

function read(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return parsed;
  } catch {
    return null;
  }
}

/** Told to every open copy of the record (the page, the header window, the SOS screen). */
const changed = (key: string) => `${key}:changed`;

function write(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new Event(changed(key)));
    return true;
  } catch {
    return false;
  }
}

/** The medical record and its photos, saved on this device the moment they change. */
export function useMedicalVault() {
  const [record, setRecord] = useState<MedicalRecord>(emptyRecord);
  const [files, setFiles] = useState<MedicalFile[]>([]);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const loadRecord = () => setRecord(parseRecord(read(MEDICAL_KEY)));
    const loadFiles = () => setFiles(parseFiles(read(MEDICAL_FILES_KEY)));
    loadRecord();
    loadFiles();
    setReady(true);
    window.addEventListener(changed(MEDICAL_KEY), loadRecord);
    window.addEventListener(changed(MEDICAL_FILES_KEY), loadFiles);
    return () => {
      window.removeEventListener(changed(MEDICAL_KEY), loadRecord);
      window.removeEventListener(changed(MEDICAL_FILES_KEY), loadFiles);
    };
  }, []);

  const save = useCallback((next: MedicalRecord) => {
    setRecord(next);
    setFailed(!write(MEDICAL_KEY, next));
  }, []);

  /** False when the device has no room; the photo list then stays as it was. */
  const saveFiles = useCallback((next: MedicalFile[]) => {
    if (!write(MEDICAL_FILES_KEY, next)) return false;
    setFiles(next);
    return true;
  }, []);

  return { record, files, ready, failed, save, saveFiles };
}

export type MedicalVaultState = ReturnType<typeof useMedicalVault>;
