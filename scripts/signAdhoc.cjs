/**
 * Ad-hoc sign the .app bundle on macOS so Gatekeeper is less likely to report
 * “damaged and can’t be opened” for unsigned CI builds (still not notarized).
 * Runs after packing: electron-builder only runs afterSign when it did the signing itself, and it doesn't (mac.identity is null).
 * @param {import('electron-builder').AfterPackContext} context
 */
module.exports = async function signAdhoc(context) {
  const { electronPlatformName, appOutDir } = context
  if (electronPlatformName !== "darwin") return

  const path = require("node:path")
  const fs = require("node:fs")
  const { execSync } = require("node:child_process")

  const name = `${context.packager.appInfo.productFilename}.app`
  const appPath = path.join(appOutDir, name)
  if (!fs.existsSync(appPath)) {
    console.warn(`[signAdhoc] App not found: ${appPath}`)
    return
  }
  console.log(`[signAdhoc] Ad-hoc codesign: ${appPath}`)
  execSync(`codesign --sign - --force --deep "${appPath}"`, { stdio: "inherit" })
}
