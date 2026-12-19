import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.trimvault.app',
  appName: 'TrimVault',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
