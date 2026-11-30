// Masjid data access layer.
//
// Bundled data keeps the app usable on first launch and while offline. Firestore
// is the source of truth for any masjid record that exists in the `masjids`
// collection; snapshots are cached locally and update every mounted screen.

import { collection, deleteField, doc, onSnapshot, serverTimestamp, updateDoc } from "firebase/firestore";
import { useEffect, useState } from "react";
import seed from "../data/masjids.json";
import { firestore } from "./firebase";
import { PRAYER_NAMES, usePrayerTimes, type Prayer } from "./prayerTimes";

export type PrayerTime = { azaan: string; iqamah: string };
export type JumuahTime = { azaan: string; iqamah?: string };
export type MasjidTimes = Record<string, PrayerTime>;
export type Masjid = {
  id: string;
  name: string;
  area: string;
  state: string;
  lat?: number;
  lng?: number;
  times: MasjidTimes;
  jumuah?: JumuahTime;
  updatedAt?: string;
  timezone?: string;
};

const SELECTED_KEY = "manzil_selected_masjid";
const REMOTE_CACHE_KEY = "manzil_remote_masjids_cache.v2";
const SELECTED_EVENT = "manzil:masjid-updated";
const DATA_EVENT = "manzil:masjid-data-updated";

let remoteMasjids: Record<string, Masjid> | null = null;
let remoteSyncStarted = false;

function readCachedRemoteMasjids(): Record<string, Masjid> {
  if (typeof window === "undefined") return {};
  try {
    const cached = JSON.parse(localStorage.getItem(REMOTE_CACHE_KEY) || "[]") as Masjid[];
    return Object.fromEntries(
      cached
        .filter((masjid) => masjid && typeof masjid.id === "string")
        .map((masjid) => [masjid.id, { ...masjid, times: normalizeTimes(masjid.times) }])
    );
  } catch {
    return {};
  }
}

function getRemoteMasjids(): Record<string, Masjid> {
  if (remoteMasjids === null) remoteMasjids = readCachedRemoteMasjids();
  return remoteMasjids;
}

export function normalizeMasjid(id: string, data: Record<string, unknown>): Masjid | null {
  if (typeof data.name !== "string" || typeof data.area !== "string" || typeof data.state !== "string") {
    return null;
  }

  const rawTimes = data.times && typeof data.times === "object"
    ? data.times as Record<string, unknown>
    : undefined;
  const rawJumuah = data.jumuah && typeof data.jumuah === "object"
    ? data.jumuah as Record<string, unknown>
    : rawTimes?.Jumuah && typeof rawTimes.Jumuah === "object"
      ? rawTimes.Jumuah as Record<string, unknown>
      : undefined;

  return {
    id: typeof data.id === "string" ? data.id : id,
    name: data.name,
    area: data.area,
    state: data.state,
    lat: typeof data.lat === "number" ? data.lat : undefined,
    lng: typeof data.lng === "number" ? data.lng : undefined,
    times: normalizeTimes(data.times as MasjidTimes | undefined),
    jumuah: typeof rawJumuah?.azaan === "string"
      ? {
          azaan: rawJumuah.azaan,
          iqamah: typeof rawJumuah.iqamah === "string" ? rawJumuah.iqamah : undefined,
        }
      : undefined,
    updatedAt: typeof data.updatedAt === "string"
      ? data.updatedAt
      : typeof (data.updatedAt as { toDate?: unknown } | undefined)?.toDate === "function"
        ? ((data.updatedAt as { toDate: () => Date }).toDate()).toISOString()
        : undefined,
    timezone: typeof data.timezone === "string" ? data.timezone : undefined,
  };
}

function startRemoteMasjidSync() {
  if (!firestore || remoteSyncStarted || typeof window === "undefined") return;
  remoteSyncStarted = true;

  onSnapshot(
    collection(firestore, "masjids"),
    (snapshot) => {
      const next: Record<string, Masjid> = {};
      snapshot.forEach((document) => {
        const masjid = normalizeMasjid(document.id, document.data() as Record<string, unknown>);
        if (masjid) next[masjid.id] = masjid;
      });

      remoteMasjids = next;
      try {
        localStorage.setItem(REMOTE_CACHE_KEY, JSON.stringify(Object.values(next)));
      } catch {
        // The live snapshot still works if this browser cannot store a cache.
      }
      window.dispatchEvent(new Event(DATA_EVENT));
    },
    (error) => {
      // The bundled list and last successful cache remain available offline.
      remoteSyncStarted = false;
      console.warn("Unable to sync masjid schedules from Firestore.", error);
    }
  );
}

/** All bundled masjids, with server records replacing matching IDs. */
export function getAllMasjids(): Masjid[] {
  const merged = new Map<string, Masjid>((seed.masjids as Masjid[]).map((masjid) => [masjid.id, masjid]));
  for (const [id, masjid] of Object.entries(getRemoteMasjids())) merged.set(id, masjid);
  return Array.from(merged.values());
}

export function getMasjidById(id: string | null): Masjid | null {
  if (!id) return null;
  return getAllMasjids().find((masjid) => masjid.id === id) ?? null;
}

/** Unique states present in the data, for grouping/filtering. */
export function getStates(): string[] {
  return Array.from(new Set(getAllMasjids().map((masjid) => masjid.state))).sort();
}

export function getMasjidsByState(state: string): Masjid[] {
  return getAllMasjids().filter((masjid) => masjid.state.toLowerCase() === state.toLowerCase());
}

/** Reactive list data for masjid browsing screens. */
export function useMasjidData(): { masjids: Masjid[]; states: string[] } {
  const [, refresh] = useState(0);

  useEffect(() => {
    const update = () => refresh((value) => value + 1);
    window.addEventListener(DATA_EVENT, update);
    startRemoteMasjidSync();
    return () => window.removeEventListener(DATA_EVENT, update);
  }, []);

  return { masjids: getAllMasjids(), states: getStates() };
}

/** Persist the selected masjid on this device. */
export function getSelectedMasjidId(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(SELECTED_KEY);
}

export function setSelectedMasjidId(id: string) {
  localStorage.setItem(SELECTED_KEY, id);
  window.dispatchEvent(new Event(SELECTED_EVENT));
}

/** Reactive access to the currently selected masjid. */
export function useSelectedMasjid(): {
  masjid: Masjid | null;
  select: (id: string) => void;
} {
  const [id, setId] = useState<string | null>(null);
  const [, refresh] = useState(0);

  useEffect(() => {
    const sync = () => {
      setId(getSelectedMasjidId());
      refresh((value) => value + 1);
    };
    sync();
    window.addEventListener(SELECTED_EVENT, sync);
    window.addEventListener(DATA_EVENT, sync);
    window.addEventListener("storage", sync);
    startRemoteMasjidSync();
    return () => {
      window.removeEventListener(SELECTED_EVENT, sync);
      window.removeEventListener(DATA_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return {
    masjid: getMasjidById(id),
    select: (next: string) => {
      setSelectedMasjidId(next);
      setId(next);
    },
  };
}

/**
 * Reverse-geocode coordinates to an Indian state name (best-effort).
 * Used at onboarding to pre-filter the masjid list to the user's region.
 */
export async function detectState(lat: number, lng: number): Promise<string | null> {
  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`
    );
    const data = await response.json();
    return data.address?.state ?? null;
  } catch {
    return null;
  }
}

/** Ensure a times object always has all five prayers (fallback to em dash). */
export function normalizeTimes(times?: MasjidTimes): MasjidTimes {
  const normalized: MasjidTimes = {};
  for (const name of PRAYER_NAMES) {
    normalized[name] = times?.[name] ?? { azaan: "—", iqamah: "—" };
  }
  return normalized;
}

/** Save only the schedule for the masjid assigned to the signed-in Muazzin. */
export async function saveMasjidSchedule(
  masjidId: string,
  times: MasjidTimes,
  jumuah?: JumuahTime
): Promise<void> {
  if (!firestore) throw new Error("Firestore is not configured for this build.");

  const dailyTimes = Object.fromEntries(
    PRAYER_NAMES.map((name) => [name, times[name]])
  ) as MasjidTimes;

  await updateDoc(doc(firestore, "masjids", masjidId), {
    times: dailyTimes,
    jumuah: jumuah ?? deleteField(),
    updatedAt: serverTimestamp(),
  });
}

/** Prayer rows for the selected masjid, falling back to legacy device times. */
export function useActivePrayers(): { prayers: Prayer[]; masjid: Masjid | null } {
  const { masjid } = useSelectedMasjid();
  const { prayers: fallback } = usePrayerTimes();

  if (!masjid) return { prayers: fallback, masjid: null };

  const times = normalizeTimes(masjid.times);
  const prayers: Prayer[] = PRAYER_NAMES.map((name) => ({
    name,
    azaan: times[name].azaan,
    iqamah: times[name].iqamah,
    offset: 0,
  }));
  return { prayers, masjid };
}
