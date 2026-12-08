import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.projecteternity.game",
  appName: "Project Eternity",
  webDir: "dist",
  server: {
    androidScheme: "https",
  },
  android: {
    allowMixedContent: true,
    backgroundColor: "#060916",
  },
  ios: {
    backgroundColor: "#060916",
    contentInset: "always",
  },
};

export default config;
