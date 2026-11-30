import { createFileRoute, Link } from "@tanstack/react-router";
import { TopBar } from "../components/TopBar";

export const Route = createFileRoute("/prayer-settings")({ component: PrayerSettings });

function PrayerSettings() {
  return (
    <>
      <TopBar title="Prayer Timings" back />
      <div className="card" style={{ margin: 16, padding: 16 }}>
        <div style={{ fontSize: 14, fontWeight: 700 }}>Timings come from your masjid</div>
        <p className="mono" style={{ fontSize: 10, color: "var(--muted)", lineHeight: 1.6 }}>
          Only a Muazzin approved for that masjid can change its shared azaan and jamaath times.
        </p>
        <p className="mono" style={{ fontSize: 10, color: "var(--muted)", lineHeight: 1.6 }}>
          To adjust a time just for yourself, tap the pencil beside that prayer on the Home screen. Your change stays on this device.
        </p>
        <Link to="/prayer" className="mono" style={{ display: "inline-block", color: "var(--gold)", fontSize: 10 }}>
          View your masjid timings →
        </Link>
        <div style={{ marginTop: 12 }}>
          <Link to="/select-masjid" className="mono" style={{ color: "var(--gold)", fontSize: 10 }}>
            Choose a different masjid →
          </Link>
        </div>
      </div>
      <div style={{ height: 24 }} />
    </>
  );
}
