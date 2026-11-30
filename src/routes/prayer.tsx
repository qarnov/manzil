import { createFileRoute, Link } from "@tanstack/react-router";
import { TopBar } from "../components/TopBar";
import { nextPrayer } from "../lib/prayerTimes";
import { useActivePrayers } from "../lib/masjids";

export const Route = createFileRoute("/prayer")({ component: Prayer });

function Prayer() {
  const { prayers, masjid } = useActivePrayers();
  const isFriday = new Date().getDay() === 5;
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
  const next = nextPrayer(scheduled);
  const today = new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date());

  return (
    <>
      <TopBar title="Prayer Times" />
      <div style={{ padding: "12px 16px" }} className="mono">
        {masjid ? (
          <>
            <div style={{ fontSize: 11, color: "var(--ink)" }}>🕌 {masjid.name}</div>
            <div style={{ fontSize: 9, color: "var(--muted)", marginTop: 4 }}>
              {masjid.area}, {masjid.state} · {today}
            </div>
          </>
        ) : (
          <>
            <div style={{ fontSize: 11, color: "var(--ink)" }}>No masjid selected</div>
            <Link to="/select-masjid" style={{ display: "inline-block", fontSize: 10, color: "var(--gold)", marginTop: 4 }}>
              Choose a masjid to see its timings →
            </Link>
          </>
        )}
      </div>

      <div className="card" style={{ padding: 0, overflow: "hidden" }}>
        <div
          className="mono"
          style={{ display: "grid", gridTemplateColumns: "1fr auto auto", gap: 12, padding: "8px 16px", background: "var(--card-dark)" }}
        >
          <span style={{ fontSize: 9, color: "var(--muted)" }}>PRAYER</span>
          <span style={{ fontSize: 9, color: "var(--muted)", width: 80, textAlign: "right" }}>AZAAN</span>
          <span style={{ fontSize: 9, color: "var(--gold)", width: 80, textAlign: "right" }}>JAMAATH</span>
        </div>
        {scheduled.map((prayer, index) => (
          <div
            key={prayer.name}
            style={{
              display: "grid",
              gridTemplateColumns: "1fr auto auto",
              alignItems: "center",
              gap: 12,
              padding: "12px 16px",
              background: prayer.name === next?.name ? "var(--card-dark)" : "transparent",
              borderBottom: index < scheduled.length - 1 ? "1px solid var(--border)" : "none",
            }}
          >
            <span style={{ fontSize: 14, fontWeight: 600 }}>
              {prayer.name}
              {prayer.name === next?.name && (
                <span className="mono" style={{ marginLeft: 8, fontSize: 9, padding: "2px 6px", border: "1px solid var(--gold)", color: "var(--gold)", borderRadius: 10 }}>
                  NEXT
                </span>
              )}
            </span>
            <span className="mono" style={{ fontSize: 13, width: 80, textAlign: "right" }}>{prayer.azaan}</span>
            <span className="mono" style={{ fontSize: 13, width: 80, textAlign: "right", color: "var(--gold)" }}>{prayer.iqamah}</span>
          </div>
        ))}
      </div>
      <div className="mono" style={{ margin: "12px 16px", fontSize: 10, lineHeight: 1.5, color: "var(--muted)" }}>
        Timings are published by the authorized Muazzin for each masjid.
      </div>
      <div style={{ height: 24 }} />
    </>
  );
}
