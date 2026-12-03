#!/usr/bin/env node
/*
 Copyright (c) 2021-2026 Aleksandr Serdiukov, Anton Zamyatin, Aleksandr Sinitsyn, Vitalii Dravgelis and Computer Technologies Laboratory ITMO University team.

 Permission is hereby granted, free of charge, to any person obtaining a copy of
 this software and associated documentation files (the "Software"), to deal in
 the Software without restriction, including without limitation the rights to
 use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of
 the Software, and to permit persons to whom the Software is furnished to do so,
 subject to the following conditions:

 The above copyright notice and this permission notice shall be included in all
 copies or substantial portions of the Software.

 THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 SOFTWARE.
 */

import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const repoDir = resolve(scriptDir, "..");
const tauriDir = resolve(repoDir, "src-tauri");
const tauriConfigPath = resolve(tauriDir, "tauri.conf.json");
const args = parseArgs(process.argv.slice(2));
const platform = args.platform ?? detectPlatform();
const macosMinimum =
  process.env.MACOSX_DEPLOYMENT_TARGET ??
  process.env.MACOS_DEPLOYMENT_TARGET ??
  "12.0";
if (platform.startsWith("darwin_")) {
  const major = Number(macosMinimum.split(".")[0]);
  if (
    !/^\d+\.\d+(\.\d+)?$/.test(macosMinimum) ||
    major < 12
  ) {
    throw new Error(
      "HiCT's macOS browser requires a deployment target of 12.0 or newer."
    );
  }
  if (
    process.env.MACOSX_DEPLOYMENT_TARGET &&
    process.env.MACOS_DEPLOYMENT_TARGET &&
    process.env.MACOSX_DEPLOYMENT_TARGET !== process.env.MACOS_DEPLOYMENT_TARGET
  ) {
    throw new Error("Conflicting macOS deployment targets.");
  }
  // These builders invoke cargo directly, without the Tauri CLI.
  process.env.MACOSX_DEPLOYMENT_TARGET = macosMinimum;
}
const outputDir = resolve(
  args.output ??
    join(repoDir, "..", "HiCT_JVM", "browsers-dist", platform, "tauri")
);
const executableName =
  platform === "windows_x86_64"
    ? "hict-tauri-browser.exe"
    : "hict-tauri-browser";
const cargoTargetDir = process.env.CARGO_TARGET_DIR
  ? resolve(process.env.CARGO_TARGET_DIR)
  : resolve(tauriDir, "target");
const builtExecutable = resolve(cargoTargetDir, "release", executableName);

if (
  !["linux_x86_64", "windows_x86_64", "darwin_arm64", "darwin_x86_64"].includes(
    platform
  )
) {
  throw new Error(`Unsupported Tauri browser payload platform: ${platform}`);
}
if (!existsSync(resolve(repoDir, "dist", "index.html"))) {
  throw new Error(
    "HiCT_WebUI dist/index.html was not found. Run npm run build first."
  );
}
ensureTauriConventionalIcons();
validateTauriIconConfig(platform);
validateTauriCapabilities();
if (!args.skipBuild) {
  run(process.execPath, [join(scriptDir, "check-tauri-export.mjs")], repoDir);
  run(
    "cargo",
    [
      "test",
      "--release",
      "--locked",
      "--manifest-path",
      resolve(tauriDir, "Cargo.toml"),
    ],
    repoDir
  );
  run(
    "cargo",
    [
      "build",
      "--release",
      "--locked",
      "--manifest-path",
      resolve(tauriDir, "Cargo.toml"),
    ],
    repoDir
  );
}
if (!existsSync(builtExecutable)) {
  throw new Error(
    `Tauri browser executable was not found at ${builtExecutable}`
  );
}

rmSync(outputDir, { recursive: true, force: true });
mkdirSync(join(outputDir, "bin"), { recursive: true });
mkdirSync(join(outputDir, "licenses"), { recursive: true });

const command =
  platform === "windows_x86_64"
    ? "bin/hict-tauri-browser.exe"
    : "bin/hict-tauri-browser";
cpSync(builtExecutable, join(outputDir, command));
if (platform !== "windows_x86_64") {
  chmodExecutable(join(outputDir, command));
}

writeFileSync(
  join(outputDir, "licenses", "TAURI_BROWSER_NOTICE.txt"),
  [
    "HiCT Tauri browser payload",
    "===========================",
    "",
    "This payload contains a small Rust/Tauri wrapper written by the HiCT team.",
    "It does not bundle Chromium. It uses the operating system WebView runtime:",
    "Microsoft Edge WebView2 on Windows, WebKitGTK on Linux, and WKWebView",
    "from macOS.",
    "",
    "Tauri, WRY, TAO and their Rust dependencies are redistributed as compiled",
    "Rust code under their upstream licenses. See cargo-metadata.json for the",
    "exact dependency names, versions, license strings and repositories captured",
    "from the build graph.",
    "",
  ].join("\n"),
  "utf8"
);
writeFileSync(
  join(outputDir, "licenses", "cargo-metadata.json"),
  cargoMetadata(),
  "utf8"
);

const manifest = {
  name: "HiCT Tauri WebView",
  engine: "tauri-system-webview",
  priority: 10,
  command,
  arguments: [],
  license:
    "HiCT MIT; Tauri stack MIT/Apache-2.0 and dependency-specific licenses; system WebView runtime under OS/vendor terms",
  notices: [
    "licenses/TAURI_BROWSER_NOTICE.txt",
    "licenses/cargo-metadata.json",
  ],
  runtimeRequirements: {
    linux: {
      libraries: [
        "libwebkit2gtk-4.1.so.0",
        "libjavascriptcoregtk-4.1.so.0",
        "libgtk-3.so.0",
        "libssl.so.3",
        "libcrypto.so.3",
      ],
      installHints: {
        "Debian/Ubuntu":
          "sudo apt-get install libwebkit2gtk-4.1-0 libjavascriptcoregtk-4.1-0 libgtk-3-0 libssl3",
        "Fedora/RHEL": "sudo dnf install webkit2gtk4.1 gtk3 openssl-libs",
        "Arch Linux": "sudo pacman -S webkit2gtk-4.1 gtk3 openssl",
        openSUSE: "sudo zypper install libwebkit2gtk-4_1-0 gtk3 libopenssl3",
      },
    },
    windows: {
      runtime: "Microsoft Edge WebView2 Runtime",
      detection:
        "EdgeUpdate Clients {F3017226-FE2A-4295-8BDF-00C3A9A7E4C5} pv registry value or standard Microsoft/EdgeWebView installation directory",
    },
    macos: {
      runtime: "WKWebView",
      minimumSystemVersion: macosMinimum,
      detection:
        "Built into macOS; no separate browser runtime is bundled or required.",
    },
  },
  sizeBytes: directorySize(outputDir),
  sha256: sha256OfTree(outputDir),
};
writeFileSync(
  join(outputDir, "manifest.json"),
  `${JSON.stringify(manifest, null, 2)}\n`,
  "utf8"
);

console.log(`Prepared HiCT Tauri browser payload for ${platform}`);
console.log(`  output: ${outputDir}`);
console.log(`  size: ${(manifest.sizeBytes / (1024 * 1024)).toFixed(1)} MiB`);

function parseArgs(argv) {
  const parsed = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--platform") {
      parsed.platform = argv[++i];
    } else if (arg.startsWith("--platform=")) {
      parsed.platform = arg.slice("--platform=".length);
    } else if (arg === "--output") {
      parsed.output = argv[++i];
    } else if (arg.startsWith("--output=")) {
      parsed.output = arg.slice("--output=".length);
    } else if (arg === "--skip-build") {
      parsed.skipBuild = true;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return parsed;
}

function detectPlatform() {
  if (process.platform === "win32") {
    return "windows_x86_64";
  }
  if (process.platform === "linux") {
    return "linux_x86_64";
  }
  if (process.platform === "darwin") {
    return process.arch === "arm64" ? "darwin_arm64" : "darwin_x86_64";
  }
  throw new Error(
    `Unsupported platform for HiCT Tauri browser payload: ${process.platform}`
  );
}

function run(command, commandArgs, cwd) {
  const result = spawnSync(command, commandArgs, { cwd, stdio: "inherit" });
  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    throw new Error(
      `${command} ${commandArgs.join(" ")} failed with exit code ${
        result.status
      }`
    );
  }
}

function ensureTauriConventionalIcons() {
  const iconsDir = resolve(tauriDir, "icons");
  mkdirSync(iconsDir, { recursive: true });
  for (const filename of ["icon.png", "icon.ico"]) {
    cpSync(resolve(repoDir, "assets", filename), resolve(iconsDir, filename));
  }
}

function validateTauriIconConfig(currentPlatform) {
  const config = JSON.parse(readFileSync(tauriConfigPath, "utf8"));
  const icons = config.bundle?.icon ?? [];
  if (!Array.isArray(icons) || icons.length === 0) {
    throw new Error(
      "src-tauri/tauri.conf.json must define bundle.icon; Windows Tauri builds require an .ico resource."
    );
  }
  const resolvedIcons = icons.map((icon) => resolve(tauriDir, icon));
  const missingIcons = resolvedIcons.filter(
    (iconPath) => !existsSync(iconPath)
  );
  if (missingIcons.length > 0) {
    throw new Error(
      `Tauri icon file(s) do not exist: ${missingIcons.join(", ")}`
    );
  }
  if (
    currentPlatform === "windows_x86_64" &&
    !resolvedIcons.some((iconPath) => iconPath.toLowerCase().endsWith(".ico"))
  ) {
    throw new Error(
      "Windows Tauri payload builds require at least one .ico path in bundle.icon."
    );
  }
}

function validateTauriCapabilities() {
  const capabilitiesDir = resolve(tauriDir, "capabilities");
  if (!existsSync(capabilitiesDir)) {
    return;
  }

  for (const entry of readdirSync(capabilitiesDir)) {
    if (!entry.endsWith(".json")) {
      continue;
    }
    const capabilityPath = resolve(capabilitiesDir, entry);
    const capability = JSON.parse(readFileSync(capabilityPath, "utf8"));
    validateTauriPermissionIdentifiers(
      capabilityPath,
      capability.permissions ?? []
    );
    validateTauriRemoteUrlPatterns(
      capabilityPath,
      capability.remote?.urls ?? []
    );
  }
}

function validateTauriPermissionIdentifiers(capabilityPath, permissions) {
  if (!Array.isArray(permissions)) {
    throw new Error(`${capabilityPath}: permissions must be an array.`);
  }

  const identifierPattern =
    /^(?:[a-z][a-z0-9]*(?:-[a-z0-9]+)*:)?[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
  for (const permission of permissions) {
    if (typeof permission === "string") {
      if (!identifierPattern.test(permission)) {
        throw new Error(
          `${capabilityPath}: invalid Tauri permission identifier '${permission}'. ` +
            "Use lowercase kebab-case, for example 'allow-quit-app'."
        );
      }
    } else if (
      permission &&
      typeof permission === "object" &&
      typeof permission.identifier === "string"
    ) {
      if (!identifierPattern.test(permission.identifier)) {
        throw new Error(
          `${capabilityPath}: invalid Tauri permission identifier '${permission.identifier}'. ` +
            "Use lowercase kebab-case, for example 'allow-quit-app'."
        );
      }
    } else {
      throw new Error(
        `${capabilityPath}: unsupported Tauri permission entry: ${JSON.stringify(
          permission
        )}`
      );
    }
  }
}

function validateTauriRemoteUrlPatterns(capabilityPath, urls) {
  if (!Array.isArray(urls)) {
    throw new Error(`${capabilityPath}: remote.urls must be an array.`);
  }

  for (const url of urls) {
    if (typeof url !== "string") {
      throw new Error(
        `${capabilityPath}: remote URL patterns must be strings.`
      );
    }
    if (/\[[^\]]+\]/.test(url)) {
      throw new Error(
        `${capabilityPath}: Tauri's URLPattern parser rejects bracketed IPv6 remote URL patterns ('${url}'). ` +
          "Use 'http://localhost:*' and 'http://127.0.0.1:*' for the bundled HiCT WebUI."
      );
    }
  }
}

function cargoMetadata() {
  const result = spawnSync(
    "cargo",
    [
      "metadata",
      "--locked",
      "--format-version",
      "1",
      "--manifest-path",
      resolve(tauriDir, "Cargo.toml"),
    ],
    {
      cwd: repoDir,
      encoding: "utf8",
    }
  );
  if (result.error || result.status !== 0) {
    return JSON.stringify(
      {
        error:
          result.error?.message ?? result.stderr ?? "cargo metadata failed",
      },
      null,
      2
    );
  }
  const metadata = JSON.parse(result.stdout);
  const packages = metadata.packages
    .map((pkg) => ({
      name: pkg.name,
      version: pkg.version,
      license: pkg.license,
      repository: pkg.repository,
    }))
    .sort((left, right) =>
      `${left.name}@${left.version}`.localeCompare(
        `${right.name}@${right.version}`
      )
    );
  return `${JSON.stringify({ packages }, null, 2)}\n`;
}

function chmodExecutable(path) {
  const mode = statSync(path).mode;
  chmodSync(path, mode | 0o755);
}

function directorySize(path) {
  const stats = statSync(path);
  if (stats.isFile()) {
    return stats.size;
  }
  return readdirSync(path)
    .map((entry) => directorySize(join(path, entry)))
    .reduce((left, right) => left + right, 0);
}

function sha256OfTree(path) {
  const hash = createHash("sha256");
  for (const filePath of listFiles(path).sort()) {
    if (basename(filePath) === "manifest.json") {
      continue;
    }
    hash.update(filePath.slice(path.length + 1));
    hash.update("\0");
    hash.update(readFileSync(filePath));
    hash.update("\0");
  }
  return hash.digest("hex");
}

function listFiles(path) {
  const stats = statSync(path);
  if (stats.isFile()) {
    return [path];
  }
  return readdirSync(path).flatMap((entry) => listFiles(join(path, entry)));
}
