import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Capacitor } from "@capacitor/core";
import { Geolocation } from "@capacitor/geolocation";

export const Route = createFileRoute("/onboarding")({ component: Onboarding });

const languages = [
  { code: "en", label: "English", sub: "Continue in English", mark: "A" },
  { code: "kn", label: "ಕನ್ನಡ", sub: "Kannada", mark: "ಕ" },
  { code: "ml", label: "മലയാളം", sub: "Malayalam", mark: "അ" },
];

function Onboarding() {
  const [step, setStep] = useState<"welcome" | "lang" | "location">("welcome");
  const [selected, setSelected] = useState<string>("en");
  const [locating, setLocating] = useState(false);
  const navigate = useNavigate();

  const finish = (to: "/" | "/select-masjid") => {
    try {
      localStorage.setItem("manzil_language", selected);
      localStorage.setItem("manzil_onboarded", "true");
    } catch {}
    navigate({ to });
  };

  const requestLocation = async () => {
    setLocating(true);
    try {
      if (Capacitor.isNativePlatform()) {
        await Geolocation.requestPermissions();
        await Geolocation.getCurrentPosition({ timeout: 10000 });
      } else if (navigator.geolocation) {
        await new Promise<void>((resolve) =>
          navigator.geolocation.getCurrentPosition(
            () => resolve(),
            () => resolve(),
            { timeout: 10000 }
          )
        );
      }
    } catch {
      /* denied — proceed anyway; they can browse masjids manually */
    } finally {
      setLocating(false);
      finish("/select-masjid");
    }
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "var(--page-bg)",
        color: "var(--ink)",
        padding: step === "welcome" ? 0 : "calc(30px + env(safe-area-inset-top)) 24px calc(24px + env(safe-area-inset-bottom))",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {step === "welcome" ? (
        <section className="welcome-screen">
          <div className="welcome-art" aria-hidden="true">
            <svg viewBox="0 0 220 220" role="presentation">
              <circle className="welcome-orbit" cx="110" cy="110" r="96" />
              <circle className="welcome-orbit-inner" cx="110" cy="110" r="80" />
              <path className="welcome-arch" pathLength="1" d="M54 180V108a56 56 0 0 1 112 0v72" />
              <path className="welcome-door" pathLength="1" d="M78 180v-65a32 32 0 0 1 64 0v65" />
              <path className="welcome-star" d="m110 49 5 10 11 2-8 8 2 11-10-5-10 5 2-11-8-8 11-2z" />
              <circle className="welcome-spark" cx="48" cy="94" r="3" />
              <circle className="welcome-spark welcome-spark-delay" cx="172" cy="94" r="3" />
            </svg>
          </div>
          <div className="welcome-wordmark-arabic">مَنْزِل</div>
          <div className="welcome-wordmark">MANZIL</div>
          <h1 className="welcome-tagline">For the Ummah,<br /><span>of the Ummah.</span></h1>
          <p className="welcome-copy">A shared home for prayer, Qur’an, duas and your masjid community.</p>
          <button className="welcome-start" onClick={() => setStep("lang")}>
            Get started <span aria-hidden="true">→</span>
          </button>
          <div className="welcome-footer mono">MADE WITH CARE · MADE FOR EVERYDAY WORSHIP</div>
        </section>
      ) : (
        <>
          <div style={{ textAlign: "center", marginBottom: 28 }}>
            <div style={{ fontFamily: "var(--font-arabic)", fontSize: 40, fontWeight: 700 }}>مَنْزِل</div>
            <div style={{ fontFamily: "var(--font-body)", fontSize: 16, marginTop: 4 }}>Manzil</div>
            <div className="mono" style={{ fontSize: 9, color: "var(--gold)", marginTop: 6, letterSpacing: 1.2 }}>
              FOR THE UMMAH · FROM THE UMMAH
            </div>
          </div>

      {step === "lang" ? (
        <>
          <div className="mono" style={{ fontSize: 10, color: "var(--muted)", textAlign: "center", marginBottom: 16, letterSpacing: 1.5 }}>
            CHOOSE YOUR LANGUAGE
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 12, flex: 1 }}>
            {languages.map((l) => {
              const active = selected === l.code;
              return (
                <button
                  key={l.code}
                  onClick={() => setSelected(l.code)}
                  aria-pressed={active}
                  style={{
                    background: active ? "var(--ink)" : "var(--card)",
                    color: active ? "var(--card)" : "var(--ink)",
                    border: `2px solid ${active ? "var(--ink)" : "var(--border)"}`,
                    borderRadius: 14,
                    padding: "18px 20px",
                    textAlign: "left",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    fontFamily: "var(--font-body)",
                  }}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      width: 44,
                      height: 44,
                      flex: "0 0 44px",
                      borderRadius: 12,
                      background: active ? "var(--gold)" : "var(--card-dark)",
                      color: active ? "var(--ink)" : "var(--muted)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 19,
                      fontWeight: 700,
                    }}
                  >
                    {l.mark}
                  </span>
                  <div style={{ flex: 1, marginLeft: 12 }}>
                    <div style={{ fontSize: 20, fontWeight: 600 }}>{l.label}</div>
                    <div className="mono" style={{ fontSize: 10, marginTop: 4, color: active ? "var(--gold)" : "var(--muted)" }}>
                      {l.sub.toUpperCase()}
                    </div>
                  </div>
                  <span
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: 8,
                      border: `1px solid ${active ? "var(--gold)" : "var(--border)"}`,
                      background: active ? "var(--gold)" : "transparent",
                      color: "var(--ink)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 14,
                      fontWeight: 700,
                    }}
                  >
                    {active ? "✓" : ""}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            onClick={() => setStep("location")}
            style={{
              marginTop: 24,
              background: "var(--ink)",
              color: "var(--card)",
              padding: "16px 0",
              borderRadius: 14,
              fontSize: 16,
              fontWeight: 600,
              fontFamily: "var(--font-body)",
            }}
          >
            Continue
          </button>
        </>
      ) : (
        <>
          <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", textAlign: "center" }}>
            <div style={{ fontSize: 56 }}>📍</div>
            <div style={{ fontSize: 22, fontWeight: 700, marginTop: 16 }}>Find masjids near you</div>
            <div style={{ fontSize: 14, color: "var(--quote)", marginTop: 12, lineHeight: 1.6, padding: "0 8px" }}>
              Allow location so Manzil can show masjids in your area and load their azaan &amp;
              iqamah times. Your location is only used on your device.
            </div>
          </div>

          <button
            onClick={requestLocation}
            disabled={locating}
            style={{
              background: "var(--ink)",
              color: "var(--card)",
              padding: "16px 0",
              borderRadius: 14,
              fontSize: 16,
              fontWeight: 600,
              fontFamily: "var(--font-body)",
            }}
          >
            {locating ? "Getting your location…" : "Allow location"}
          </button>
          <button
            onClick={() => finish("/")}
            className="mono"
            style={{ marginTop: 12, fontSize: 11, color: "var(--muted)", padding: "8px 0" }}
          >
            Skip for now
          </button>
        </>
      )}
        </>
      )}
    </div>
  );
}
