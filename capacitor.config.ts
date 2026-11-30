/// <reference types="@capacitor-firebase/authentication" />
import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.qarnov.manzil",
  appName: "Manzil",
  webDir: "dist/client",
  android: {
    allowMixedContent: true,
  },
  plugins: {
    FirebaseAuthentication: {
      providers: ["google.com"],
    },
  },
};

export default config;
