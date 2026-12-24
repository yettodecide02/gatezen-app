const { withAndroidManifest } = require("@expo/config-plugins");

/**
 * Sets android:allowBackup="false" on <application> so Android Auto Backup /
 * Samsung Cloud / Smart Switch do not restore stale auth tokens or corrupted
 * AsyncStorage (RKStorage) SQLite databases across installs or devices.
 */
const withDisableBackup = (config) => {
  return withAndroidManifest(config, (cfg) => {
    const app = cfg.modResults.manifest.application?.[0];
    if (app?.$) {
      app.$["android:allowBackup"] = "false";
    }
    return cfg;
  });
};

module.exports = withDisableBackup;
