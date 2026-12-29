import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.aikidoflow.seuke",
  appName: "Seuke",
  webDir: "mobile-web",
  server: {
    url: "https://seuke.onrender.com",
    cleartext: false,
  },
};

export default config;
