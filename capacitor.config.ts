import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'ir.royalcardpavilion.app',
  appName: 'حکم سلطنتی', // Shelem branding removed until Shelem scoring actually exists
  // Capacitor serves the already-built static client bundle from disk.
  // point0's client build output — see `outdir` in src/engine.ts.
  webDir: 'dist/client',
  server: {
    // While iterating, point the shell at the dev server instead of the
    // static build so you get hot reload on-device:
    // url: 'http://192.168.x.x:PORT', cleartext: true
    androidScheme: 'https',
  },
}

export default config
