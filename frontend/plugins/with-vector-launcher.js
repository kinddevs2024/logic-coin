const fs = require("node:fs");
const path = require("node:path");
const { withFinalizedMod } = require("expo/config-plugins");

module.exports = config => withFinalizedMod(config, ["android", async mod => {
  const res = path.join(mod.modRequest.platformProjectRoot, "app/src/main/res");
  const drawable = path.join(res, "drawable-v26");
  fs.mkdirSync(drawable, {recursive:true});
  for (const file of ["lc_color.xml", "lc_mono.xml"]) {
    fs.copyFileSync(path.join(__dirname, "launcher", file), path.join(drawable, file));
  }
  for (const version of [26,33]) {
    const folder = path.join(res, "mipmap-anydpi-v" + version);
    fs.mkdirSync(folder, {recursive:true});
    const xml = [
      '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">',
      '  <background android:drawable="@android:color/black"/>',
      '  <foreground android:drawable="@drawable/lc_color"/>',
      ...(version === 33 ? ['  <monochrome android:drawable="@drawable/lc_mono"/>'] : []),
      '</adaptive-icon>',
    ].join("\n");
    for (const icon of ["ic_launcher.xml", "ic_launcher_round.xml"]) {
      fs.writeFileSync(path.join(folder, icon), xml);
    }
  }
  return mod;
}]);
