import { createFileRoute, Link } from "@tanstack/react-router";
import { Pencil, RotateCcw, X } from "lucide-react";
import { useMemo, useState } from "react";
import { nextPrayer } from "../lib/prayerTimes";
import {
  resetLocalJumuahOverride,
  resetLocalPrayerTimeOverride,
  saveLocalJumuahOverride,
  saveLocalPrayerTimeOverride,
  useActivePrayers,
} from "../lib/masjids";

export const Route = createFileRoute("/")({ component: Home });

function to24h(value: string): string {
  const match = value.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return "";
  let hour = Number.parseInt(match[1], 10) % 12;
  if (match[3].toUpperCase() === "PM") hour += 12;
  return `${String(hour).padStart(2, "0")}:${match[2]}`;
}

function to12h(value: string): string {
  const match = value.match(/^(\d{2}):(\d{2})$/);
  if (!match) return "";
  const hour24 = Number.parseInt(match[1], 10);
  const period = hour24 >= 12 ? "PM" : "AM";
  const hour = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour}:${match[2]} ${period}`;
}

function Home() {
  const { prayers, masjid, localOverrides } = useActivePrayers();
  const [editingPrayer, setEditingPrayer] = useState<string | null>(null);
  const [draftAzaan, setDraftAzaan] = useState("");
  const [draftIqamah, setDraftIqamah] = useState("");
  const [editingJumuah, setEditingJumuah] = useState(false);
  const [draftJumuahAzaan, setDraftJumuahAzaan] = useState("");
  const [draftJumuahIqamah, setDraftJumuahIqamah] = useState("");
  const [editNotice, setEditNotice] = useState("");
  const isFriday = new Date().getDay() === 5;

  const beginPrayerEdit = (name: string, azaan: string, iqamah: string) => {
    setEditingPrayer(name);
    setDraftAzaan(to24h(azaan));
    setDraftIqamah(to24h(iqamah));
    setEditingJumuah(false);
    setEditNotice("");
  };

  const savePrayerEdit = (name: string) => {
    if (!masjid) return;
    const azaan = to12h(draftAzaan);
    const iqamah = to12h(draftIqamah);
    if (!azaan || !iqamah) {
      setEditNotice("Enter both times, then tap Save.");
      return;
    }
    try {
      saveLocalPrayerTimeOverride(masjid.id, name, { azaan, iqamah });
      setEditingPrayer(null);
      setEditNotice(`${name} timing saved on this device.`);
    } catch {
      setEditNotice("Couldn’t save this device’s timing. Please try again.");
    }
  };

  const resetPrayerEdit = (name: string) => {
    if (!masjid) return;
    resetLocalPrayerTimeOverride(masjid.id, name);
    setEditingPrayer(null);
    setEditNotice(`Showing the published ${name} timing again.`);
  };

  const beginJumuahEdit = () => {
    setEditingPrayer(null);
    setDraftJumuahAzaan(to24h(masjid?.jumuah?.azaan ?? ""));
    setDraftJumuahIqamah(to24h(masjid?.jumuah?.iqamah ?? ""));
    setEditingJumuah(true);
    setEditNotice("");
  };

  const saveJumuahEdit = () => {
    if (!masjid) return;
    const azaan = to12h(draftJumuahAzaan);
    const iqamah = draftJumuahIqamah ? to12h(draftJumuahIqamah) : undefined;
    if (!azaan || (draftJumuahIqamah && !iqamah)) {
      setEditNotice("Enter a valid Jumu’ah azaan time.");
      return;
    }
    try {
      saveLocalJumuahOverride(masjid.id, { azaan, ...(iqamah ? { iqamah } : {}) });
      setEditingJumuah(false);
      setEditNotice("Jumu’ah timing saved on this device.");
    } catch {
      setEditNotice("Couldn’t save this device’s timing. Please try again.");
    }
  };

  const resetJumuahEdit = () => {
    if (!masjid) return;
    resetLocalJumuahOverride(masjid.id);
    setEditingJumuah(false);
    setEditNotice("Showing the published Jumu’ah timing again.");
  };
  const next = useMemo(() => {
    const scheduled = isFriday && masjid?.jumuah
      ? [
          ...prayers,
          {
            name: "Jumu’ah",
            azaan: masjid.jumuah.azaan,
            iqamah: masjid.jumuah.iqamah ?? "—",
            offset: 0,
          },
        ]
      : prayers;
    return nextPrayer(scheduled);
  }, [prayers, isFriday, masjid?.jumuah]);

  return (
    <>
      <header className="topbar">
        <div>
          <h1>مَنْزِل</h1>
          <div className="sub">MANZIL · YOUR PEACEFUL HOME</div>
        </div>
        <div className="icons">
          <span>🔔</span>
          <Link to="/more" style={{ color: "var(--gold)" }}>⚙️</Link>
        </div>
      </header>

      {/* Masjid selector — top of the home screen */}
      <Link
        to="/select-masjid"
        style={{
          display: "flex",
          alignItems: "center",
          gap: 12,
          background: "var(--card-dark)",
          borderBottom: "1px solid var(--border)",
          padding: "12px 16px",
          minHeight: 60,
        }}
      >
        <span style={{ fontSize: 22 }}>🕌</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          {masjid ? (
            <>
              <div style={{ fontSize: 14, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {masjid.name}
              </div>
              <div className="mono" style={{ fontSize: 9, color: "var(--muted)", marginTop: 2 }}>
                {masjid.area.toUpperCase()}, {masjid.state.toUpperCase()}
              </div>
            </>
          ) : (
            <>
              <div style={{ fontSize: 14, fontWeight: 700 }}>Select your masjid</div>
              <div className="mono" style={{ fontSize: 9, color: "var(--muted)", marginTop: 2 }}>
                TAP TO LOAD AZAAN &amp; IQAMAH TIMES
              </div>
            </>
          )}
        </div>
        <span className="mono" style={{ fontSize: 11, color: "var(--gold)", border: "1px solid var(--gold)", padding: "6px 12px", borderRadius: 20, whiteSpace: "nowrap" }}>
          {masjid ? "Change" : "Choose"} ›
        </span>
      </Link>

      <div style={{ height: 16 }} />

      {/* Ayah of the day */}
      {(() => {
        const arabic = "إِنَّ مَعَ الْعُسْرِ يُسْرًا";
        const english = "Indeed, with hardship comes ease.";
        const reference = "Surah Ash-Sharh 94:6";
        const tafseer = "Allah reassures the believers that every difficulty is paired with relief — patience and trust bring ease.";
        const shareText = `${arabic}\n\n"${english}"\n— ${reference}\n\n${tafseer}\n\nShared via Manzil`;
        const onShare = () => {
          window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, "_blank");
        };
        return (
          <div className="card" style={{ padding: 18 }}>
            <div className="mono" style={{ fontSize: 9, letterSpacing: 1.5, color: "var(--muted)" }}>AYAH OF THE DAY</div>
            <div className="arabic" style={{ fontSize: 26, textAlign: "center", color: "var(--ink)", marginTop: 14, lineHeight: 1.8 }}>
              {arabic}
            </div>
            <div className="mono" style={{ fontSize: 9, textAlign: "right", color: "var(--gold)", marginTop: 10 }}>
              SURAH ASH-SHARH · 94:6
            </div>
            <div className="italic-q" style={{ fontSize: 15, textAlign: "center", fontStyle: "italic", marginTop: 14, lineHeight: 1.6 }}>
              "{english}"
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 16 }}>
              <button className="mono" style={{
                width: "100%", padding: "10px 0", borderRadius: 20, minHeight: 44,
                background: "var(--ink)", color: "var(--card)", fontSize: 12, border: "none"
              }}>Read Tafseer →</button>
              <button onClick={onShare} className="mono" style={{
                width: "100%", padding: "10px 0", borderRadius: 20, minHeight: 44,
                background: "#25D366", color: "#fff", fontSize: 12, border: "none"
              }}>Share on WhatsApp</button>
            </div>
          </div>
        );
      })()}

      {/* Next prayer strip — computed from the device clock */}
      {next && (
        <div style={{
          margin: "16px", height: 52, background: "var(--ink)", color: "var(--card)",
          borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "space-between",
          padding: "0 18px"
        }}>
          <span style={{ fontFamily: "var(--font-arabic)", fontSize: 16 }}>{next.name}</span>
          <span className="mono" style={{ fontSize: 13 }}>{next.azaan}</span>
          <span className="mono" style={{ fontSize: 11, color: "var(--gold)" }}>{next.inLabel}</span>
        </div>
      )}

      <div className="label-mono" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span>TODAY'S PRAYERS</span>
        <Link to="/prayer" className="mono" style={{ fontSize: 9, color: "var(--gold)" }}>VIEW ALL →</Link>
      </div>
      <div className="card" style={{ padding: 0, overflow: "hidden" }}>
        <div style={{
          display: "grid", gridTemplateColumns: "minmax(0, 1fr) 64px 64px 24px",
          padding: "8px 16px", background: "var(--card-dark)",
          borderBottom: "1px solid var(--border)", gap: 4,
        }} className="mono">
          <span style={{ fontSize: 9, color: "var(--muted)" }}>PRAYER</span>
          <span style={{ fontSize: 9, color: "var(--muted)", textAlign: "right" }}>AZAAN</span>
          <span style={{ fontSize: 9, color: "var(--gold)", textAlign: "right" }}>JAMAATH</span>
          <span aria-hidden="true" />
        </div>
        {prayers.map((p, i) => {
          const active = p.name === next?.name;
          const isEditing = editingPrayer === p.name;
          const hasLocalTime = Boolean(localOverrides.times[p.name]);
          return (
            <div key={p.name} style={{ borderBottom: i < prayers.length - 1 ? "1px solid var(--border)" : "none" }}>
              <div style={{
                display: "grid", gridTemplateColumns: "minmax(0, 1fr) 64px 64px 24px",
                alignItems: "center", gap: 4, padding: "10px 16px", minHeight: 48,
                background: active ? "var(--card-dark)" : "transparent",
              }}>
                <span style={{ fontFamily: "var(--font-body)", fontSize: 13, fontWeight: 600, minWidth: 0 }}>
                  {p.name}
                  {active && <span className="mono" style={{ marginLeft: 5, fontSize: 8, padding: "2px 5px", border: "1px solid var(--gold)", color: "var(--gold)", borderRadius: 10 }}>NEXT</span>}
                </span>
                {isEditing ? (
                  <input
                    aria-label={`${p.name} azaan time`}
                    type="time"
                    value={draftAzaan}
                    onChange={(event) => setDraftAzaan(event.target.value)}
                    style={{ width: "100%", minWidth: 0, padding: "6px 1px", fontSize: 10, border: "1px solid var(--border)", borderRadius: 7, background: "var(--card)", color: "var(--ink)" }}
                  />
                ) : (
                  <span className="mono" style={{ fontSize: 10, textAlign: "right", whiteSpace: "nowrap" }}>{p.azaan}</span>
                )}
                {isEditing ? (
                  <input
                    aria-label={`${p.name} jamaath time`}
                    type="time"
                    value={draftIqamah}
                    onChange={(event) => setDraftIqamah(event.target.value)}
                    style={{ width: "100%", minWidth: 0, padding: "6px 1px", fontSize: 10, border: "1px solid var(--gold)", borderRadius: 7, background: "var(--card)", color: "var(--ink)" }}
                  />
                ) : (
                  <span className="mono" style={{ fontSize: 10, textAlign: "right", whiteSpace: "nowrap", color: "var(--gold)" }}>{p.iqamah}</span>
                )}
                <button
                  type="button"
                  disabled={!masjid}
                  aria-label={isEditing ? `Cancel ${p.name} timing edit` : `Edit ${p.name} timing on this device`}
                  title={isEditing ? "Cancel edit" : "Edit on this device"}
                  onClick={() => isEditing ? setEditingPrayer(null) : beginPrayerEdit(p.name, p.azaan, p.iqamah)}
                  style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 24, height: 32, padding: 0, color: "var(--gold)", opacity: masjid ? 1 : 0.4 }}
                >
                  {isEditing ? <X size={15} /> : <Pencil size={14} />}
                </button>
              </div>
              {isEditing && (
                <div style={{ padding: "0 16px 10px", background: active ? "var(--card-dark)" : "transparent" }}>
                  <div className="mono" style={{ fontSize: 9, color: "var(--muted)", marginBottom: 7 }}>This change is saved on this device only.</div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button type="button" onClick={() => savePrayerEdit(p.name)} className="mono" style={{ borderRadius: 14, padding: "6px 12px", background: "var(--ink)", color: "var(--card)", fontSize: 10 }}>Save timing</button>
                    {hasLocalTime && (
                      <button type="button" onClick={() => resetPrayerEdit(p.name)} className="mono" style={{ display: "flex", alignItems: "center", gap: 5, borderRadius: 14, padding: "6px 10px", border: "1px solid var(--border)", fontSize: 9 }}>
                        <RotateCcw size={11} /> Use masjid time
                      </button>
                    )}
                  </div>
                </div>
              )}
              {!isEditing && hasLocalTime && (
                <div className="mono" style={{ padding: "0 16px 7px", fontSize: 8, color: "var(--muted)" }}>Personal timing · this device</div>
              )}
            </div>
          );
        })}
      </div>

      <div className="mono" style={{ margin: "8px 16px 14px", fontSize: 9, color: "var(--muted)", lineHeight: 1.5 }}>
        {masjid ? "Tap the pencil to adjust a timing on this device. Your personal timing stays here until you reset it to the masjid time." : "Choose a masjid above before saving a personal timing."}
      </div>
      {editNotice && <div className="mono" role="status" style={{ margin: "0 16px 12px", fontSize: 10, color: editNotice.toLowerCase().includes("couldn’t") || editNotice.startsWith("Enter") ? "#c0392b" : "#238b45" }}>{editNotice}</div>}

      {isFriday && masjid && (
        <>
          <div className="label-mono">FRIDAY JUMU’AH</div>
          <div className="card" style={{ padding: 0, overflow: "hidden" }}>
            <div style={{
              display: "grid", gridTemplateColumns: "minmax(0, 1fr) 64px 64px 24px",
              padding: "8px 16px", background: "var(--card-dark)",
              borderBottom: "1px solid var(--border)", gap: 4,
            }} className="mono">
              <span style={{ fontSize: 9, color: "var(--muted)" }}>PRAYER</span>
              <span style={{ fontSize: 9, color: "var(--muted)", textAlign: "right" }}>AZAAN</span>
              <span style={{ fontSize: 9, color: "var(--gold)", textAlign: "right" }}>JAMAATH</span>
              <span aria-hidden="true" />
            </div>
            <div style={{
              display: "grid", gridTemplateColumns: "minmax(0, 1fr) 64px 64px 24px",
              alignItems: "center", gap: 4, padding: "10px 16px", minHeight: 48,
            }}>
              <span style={{ fontFamily: "var(--font-body)", fontSize: 13, fontWeight: 600 }}>Jumu’ah</span>
              {editingJumuah ? (
                <input aria-label="Jumu’ah azaan time" type="time" value={draftJumuahAzaan} onChange={(event) => setDraftJumuahAzaan(event.target.value)} style={{ width: "100%", minWidth: 0, padding: "6px 1px", fontSize: 10, border: "1px solid var(--border)", borderRadius: 7, background: "var(--card)", color: "var(--ink)" }} />
              ) : (
                <span className="mono" style={{ fontSize: 10, textAlign: "right", whiteSpace: "nowrap" }}>{masjid.jumuah?.azaan ?? "Not listed"}</span>
              )}
              {editingJumuah ? (
                <input aria-label="Jumu’ah jamaath time" type="time" value={draftJumuahIqamah} onChange={(event) => setDraftJumuahIqamah(event.target.value)} style={{ width: "100%", minWidth: 0, padding: "6px 1px", fontSize: 10, border: "1px solid var(--gold)", borderRadius: 7, background: "var(--card)", color: "var(--ink)" }} />
              ) : (
                <span className="mono" style={{ fontSize: 10, textAlign: "right", whiteSpace: "nowrap", color: "var(--gold)" }}>{masjid.jumuah?.iqamah ?? "Not listed"}</span>
              )}
              <button type="button" aria-label={editingJumuah ? "Cancel Jumu’ah timing edit" : "Edit Jumu’ah timing on this device"} title={editingJumuah ? "Cancel edit" : "Edit on this device"} onClick={() => editingJumuah ? setEditingJumuah(false) : beginJumuahEdit()} style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 24, height: 32, padding: 0, color: "var(--gold)" }}>
                {editingJumuah ? <X size={15} /> : <Pencil size={14} />}
              </button>
            </div>
            {editingJumuah && (
              <div style={{ padding: "0 16px 10px" }}>
                <div className="mono" style={{ fontSize: 9, color: "var(--muted)", marginBottom: 7 }}>This change is saved on this device only. Jumu’ah jamaath is optional.</div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button type="button" onClick={saveJumuahEdit} className="mono" style={{ borderRadius: 14, padding: "6px 12px", background: "var(--ink)", color: "var(--card)", fontSize: 10 }}>Save timing</button>
                  {localOverrides.jumuah && <button type="button" onClick={resetJumuahEdit} className="mono" style={{ display: "flex", alignItems: "center", gap: 5, borderRadius: 14, padding: "6px 10px", border: "1px solid var(--border)", fontSize: 9 }}><RotateCcw size={11} /> Use masjid time</button>}
                </div>
              </div>
            )}
            {!editingJumuah && localOverrides.jumuah && <div className="mono" style={{ padding: "0 16px 7px", fontSize: 8, color: "var(--muted)" }}>Personal timing · this device</div>}
          </div>
        </>
      )}


      <div style={{ height: 24 }} />
    </>
  );
}
