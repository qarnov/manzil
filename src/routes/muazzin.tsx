import { createFileRoute } from "@tanstack/react-router";
import { onAuthStateChanged, type User } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { useEffect, useState } from "react";
import { TopBar } from "../components/TopBar";
import { firestore, getClientAuth, signInWithGoogle, signOutOfManzil } from "../lib/firebase";
import {
  normalizeMasjid,
  normalizeTimes,
  saveMasjidSchedule,
  type JumuahTime,
  type Masjid,
  type MasjidTimes,
} from "../lib/masjids";
import { PRAYER_NAMES } from "../lib/prayerTimes";

export const Route = createFileRoute("/muazzin")({ component: Muazzin });

type AccessState = "checking" | "unassigned" | "ready" | "error";

// "5:04 AM" -> "05:04" for an HTML time input.
function to24h(value: string): string {
  const match = value.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return "";
  let hour = Number.parseInt(match[1], 10) % 12;
  if (match[3].toUpperCase() === "PM") hour += 12;
  return `${String(hour).padStart(2, "0")}:${match[2]}`;
}

// "17:04" -> "5:04 PM".
function to12h(value: string): string {
  const match = value.match(/^(\d{2}):(\d{2})$/);
  if (!match) return "";
  const hour24 = Number.parseInt(match[1], 10);
  const period = hour24 >= 12 ? "PM" : "AM";
  const hour = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour}:${match[2]} ${period}`;
}

function Muazzin() {
  const auth = getClientAuth();
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState("");
  const [accessState, setAccessState] = useState<AccessState>("checking");
  const [accessError, setAccessError] = useState("");
  const [masjid, setMasjid] = useState<Masjid | null>(null);
  const [times, setTimes] = useState<MasjidTimes>(() => normalizeTimes());
  const [jumuah, setJumuah] = useState<JumuahTime>({ azaan: "" });
  const [busy, setBusy] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");

  useEffect(() => {
    if (!auth) {
      setAuthError("Firebase is not configured for this build.");
      setAuthReady(true);
      return;
    }

    return onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setAuthError("");
    });
  }, [auth]);

  useEffect(() => {
    let current = true;

    async function loadAssignedMasjid() {
      setAccessError("");
      setMasjid(null);
      setAccessState("checking");

      if (!user) {
        setAccessState("unassigned");
        return;
      }
      if (!firestore) {
        setAccessError("Firebase is not configured for this build.");
        setAccessState("error");
        return;
      }

      try {
        const accessSnapshot = await getDoc(doc(firestore, "muazzinAccess", user.uid));
        const access = accessSnapshot.data();
        if (
          !accessSnapshot.exists() ||
          access?.active !== true ||
          typeof access?.masjidId !== "string"
        ) {
          if (current) setAccessState("unassigned");
          return;
        }

        const masjidSnapshot = await getDoc(doc(firestore, "masjids", access.masjidId));
        const assignedMasjid = masjidSnapshot.exists()
          ? normalizeMasjid(masjidSnapshot.id, masjidSnapshot.data() as Record<string, unknown>)
          : null;
        if (!assignedMasjid) {
          throw new Error("The assigned masjid schedule could not be found.");
        }

        if (current) {
          setMasjid(assignedMasjid);
          setTimes(normalizeTimes(assignedMasjid.times));
          setJumuah(assignedMasjid.jumuah ?? { azaan: "" });
          setAccessState("ready");
        }
      } catch {
        if (current) {
          setAccessError(
            "Manzil couldn’t verify your masjid access. The Firestore rules and your approval record need to be set up first."
          );
          setAccessState("error");
        }
      }
    }

    void loadAssignedMasjid();
    return () => {
      current = false;
    };
  }, [user]);

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setAuthError("");
    try {
      await signInWithGoogle();
    } catch {
      setAuthError(
        "Google sign-in didn’t complete. Check that Google sign-in is enabled in Firebase and this Android app is registered there."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    setAuthError("");
    try {
      await signOutOfManzil();
    } catch {
      setAuthError("Couldn’t sign out. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const setPrayerField = (name: string, field: "azaan" | "iqamah", value: string) => {
    setTimes((previous) => ({
      ...previous,
      [name]: { ...previous[name], [field]: to12h(value) },
    }));
    setSaveMessage("");
  };

  const setJumuahField = (field: "azaan" | "iqamah", value: string) => {
    setJumuah((previous) => ({ ...previous, [field]: to12h(value) }));
    setSaveMessage("");
  };

  const save = async () => {
    if (!masjid) return;
    const dailyTimesAreValid = PRAYER_NAMES.every(
      (name) => to24h(times[name]?.azaan ?? "") && to24h(times[name]?.iqamah ?? "")
    );
    const jumuahAzaanIsValid = !jumuah.azaan || to24h(jumuah.azaan);
    const jumuahIqamahIsValid = !jumuah.iqamah || to24h(jumuah.iqamah);

    if (!dailyTimesAreValid || !jumuahAzaanIsValid || !jumuahIqamahIsValid) {
      setSaveMessage("Enter a valid time for every daily azaan and jamaath field.");
      return;
    }

    const jumuahSchedule = jumuah.azaan
      ? {
          azaan: jumuah.azaan,
          ...(jumuah.iqamah ? { iqamah: jumuah.iqamah } : {}),
        }
      : undefined;

    setBusy(true);
    setSaveMessage("");
    try {
      await saveMasjidSchedule(masjid.id, times, jumuahSchedule);
      setSaveMessage("Saved. Your masjid’s schedule will sync to app users.");
    } catch {
      setSaveMessage("Couldn’t save. Check your approval and Firestore rules, then try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <TopBar title="Muazzin Mode" back />
      <div style={{ padding: 16 }}>
        <div
          style={{
            background: "var(--ink)",
            color: "var(--card)",
            borderRadius: 16,
            padding: 20,
          }}
        >
          <div style={{ fontSize: 32 }}>🕌</div>
          <div style={{ fontWeight: 700, fontSize: 16, marginTop: 8 }}>
            Masjid schedule access
          </div>
          <p className="mono" style={{ fontSize: 10, color: "var(--gold)", lineHeight: 1.6 }}>
            Sign in with Google. Only an account approved for a masjid can change its timings.
          </p>
        </div>

        {!authReady ? (
          <div className="mono" style={{ marginTop: 16, color: "var(--muted)", fontSize: 11 }}>
            Checking sign-in…
          </div>
        ) : !user ? (
          <button
            onClick={handleGoogleSignIn}
            disabled={busy || !auth}
            className="mono"
            style={{
              width: "100%",
              minHeight: 48,
              borderRadius: 24,
              background: "var(--ink)",
              color: "var(--card)",
              fontSize: 12,
              marginTop: 16,
              opacity: busy || !auth ? 0.6 : 1,
            }}
          >
            {busy ? "Opening Google…" : "Continue with Google"}
          </button>
        ) : (
          <>
            <div
              className="card"
              style={{ marginTop: 14, padding: 14, display: "flex", alignItems: "center", gap: 10 }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 700 }}>{user.displayName || "Signed in"}</div>
                <div className="mono" style={{ color: "var(--muted)", fontSize: 10, overflowWrap: "anywhere" }}>
                  {user.email}
                </div>
              </div>
              <button
                onClick={handleSignOut}
                disabled={busy}
                className="mono"
                style={{ border: "1px solid var(--border)", borderRadius: 16, padding: "7px 10px", fontSize: 9 }}
              >
                Sign out
              </button>
            </div>

            {accessState === "checking" && (
              <div className="mono" style={{ marginTop: 16, color: "var(--muted)", fontSize: 11 }}>
                Checking your masjid assignment…
              </div>
            )}

            {accessState === "unassigned" && (
              <div className="card" style={{ marginTop: 14, padding: 16 }}>
                <div style={{ fontSize: 14, fontWeight: 700 }}>No masjid assigned yet</div>
                <p className="mono" style={{ color: "var(--muted)", fontSize: 10, lineHeight: 1.6 }}>
                  Your account is signed in, but it has no Muazzin permission. Ask the Manzil administrator to approve it for your masjid.
                </p>
                <div className="mono" style={{ fontSize: 9, color: "var(--muted)" }}>YOUR FIREBASE UID</div>
                <div className="mono" style={{ fontSize: 10, overflowWrap: "anywhere", marginTop: 4 }}>{user.uid}</div>
              </div>
            )}

            {accessState === "error" && (
              <div className="card" style={{ marginTop: 14, padding: 16 }}>
                <div style={{ color: "#c0392b", fontSize: 12 }}>{accessError}</div>
              </div>
            )}
          </>
        )}

        {authError && (
          <div className="mono" style={{ color: "#c0392b", fontSize: 10, lineHeight: 1.5, marginTop: 12 }}>
            {authError}
          </div>
        )}

        {accessState === "ready" && masjid && (
          <>
            <div className="label-mono" style={{ marginTop: 18 }}>YOUR MASJID</div>
            <div className="card" style={{ padding: 14 }}>
              <div style={{ fontWeight: 700, fontSize: 14 }}>{masjid.name}</div>
              <div className="mono" style={{ fontSize: 9, color: "var(--muted)", marginTop: 3 }}>
                {masjid.area}, {masjid.state}
              </div>
            </div>

            <div className="label-mono" style={{ marginTop: 14 }}>DAILY PRAYERS</div>
            <div className="card" style={{ padding: 0, overflow: "hidden" }}>
              <div
                className="mono"
                style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, padding: "8px 14px", background: "var(--card-dark)" }}
              >
                <span style={{ fontSize: 9, color: "var(--muted)" }}>PRAYER</span>
                <span style={{ fontSize: 9, color: "var(--muted)", textAlign: "center" }}>AZAAN</span>
                <span style={{ fontSize: 9, color: "var(--gold)", textAlign: "center" }}>JAMAATH</span>
              </div>
              {PRAYER_NAMES.map((name, index) => (
                <div
                  key={name}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr 1fr",
                    gap: 8,
                    alignItems: "center",
                    padding: "10px 14px",
                    borderBottom: index < PRAYER_NAMES.length - 1 ? "1px solid var(--border)" : "none",
                  }}
                >
                  <span style={{ fontSize: 12, fontWeight: 600 }}>{name}</span>
                  <input
                    aria-label={`${name} azaan`}
                    type="time"
                    value={to24h(times[name]?.azaan ?? "")}
                    onChange={(event) => setPrayerField(name, "azaan", event.target.value)}
                    className="mono"
                    style={{ fontSize: 12, padding: "6px 4px", border: "1px solid var(--border)", borderRadius: 8, background: "var(--card)", color: "var(--ink)", textAlign: "center", width: "100%" }}
                  />
                  <input
                    aria-label={`${name} jamaath`}
                    type="time"
                    value={to24h(times[name]?.iqamah ?? "")}
                    onChange={(event) => setPrayerField(name, "iqamah", event.target.value)}
                    className="mono"
                    style={{ fontSize: 12, padding: "6px 4px", border: "1px solid var(--gold)", borderRadius: 8, background: "var(--card)", color: "var(--ink)", textAlign: "center", width: "100%" }}
                  />
                </div>
              ))}
            </div>

            <div className="label-mono" style={{ marginTop: 14 }}>FRIDAY JUMU’AH</div>
            <div className="card" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, padding: 14 }}>
              <label className="mono" style={{ fontSize: 9, color: "var(--muted)" }}>
                AZAAN
                <input
                  aria-label="Jumu’ah azaan"
                  type="time"
                  value={to24h(jumuah.azaan)}
                  onChange={(event) => setJumuahField("azaan", event.target.value)}
                  className="mono"
                  style={{ display: "block", width: "100%", marginTop: 6, fontSize: 12, padding: "7px 5px", border: "1px solid var(--border)", borderRadius: 8, background: "var(--card)", color: "var(--ink)" }}
                />
              </label>
              <label className="mono" style={{ fontSize: 9, color: "var(--muted)" }}>
                JAMAATH (OPTIONAL)
                <input
                  aria-label="Jumu’ah jamaath"
                  type="time"
                  value={to24h(jumuah.iqamah ?? "")}
                  onChange={(event) => setJumuahField("iqamah", event.target.value)}
                  className="mono"
                  style={{ display: "block", width: "100%", marginTop: 6, fontSize: 12, padding: "7px 5px", border: "1px solid var(--border)", borderRadius: 8, background: "var(--card)", color: "var(--ink)" }}
                />
              </label>
            </div>

            <button
              onClick={() => void save()}
              disabled={busy}
              className="mono"
              style={{ width: "100%", minHeight: 46, borderRadius: 23, marginTop: 16, background: "var(--ink)", color: "var(--card)", fontSize: 12, opacity: busy ? 0.6 : 1 }}
            >
              {busy ? "Saving…" : "Save masjid timings"}
            </button>
            {saveMessage && (
              <div className="mono" style={{ textAlign: "center", fontSize: 10, color: saveMessage.startsWith("Saved") ? "#238b45" : "#c0392b", marginTop: 10, lineHeight: 1.5 }}>
                {saveMessage}
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}
