import { createRequire } from 'node:module'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const sourceApp = process.env.ORCA_PRO_SOURCE_APP ?? '/Applications/Orca.app'
const destination =
  process.env.ORCA_PRO_INSTALL_PATH ?? path.join(os.homedir(), 'Applications', 'Orca Pro.app')
const buildRoot = path.join(root, '.cache', 'local-pro')
const stagedApp = path.join(buildRoot, 'Orca Pro.app')
const packageRoot = path.join(buildRoot, 'package')
const baseCommit = '2da436c40f3e1eee82445d7fd82cd270924dca41'
const require = createRequire(path.join(root, 'package.json'))
const asar = require('@electron/asar')
const install = process.argv.includes('--install')

function run(command, args, env = process.env) {
  return execFileSync(command, args, { cwd: root, env, stdio: 'inherit' })
}

if (process.platform !== 'darwin' || process.arch !== 'arm64') {
  throw new Error('This local installer targets the existing macOS arm64 Orca installation.')
}
const originalResources = path.join(sourceApp, 'Contents', 'Resources')
const originalAsar = path.join(originalResources, 'app.asar')
const compatibility = JSON.parse(
  fs.readFileSync(path.join(originalResources, 'orca-local-build.json'), 'utf8')
)
if (compatibility.commit !== baseCommit) {
  throw new Error(
    `Source app is ${compatibility.commit}; rebase and validate against it before rebuilding.`
  )
}
if (destination === sourceApp || destination === stagedApp) {
  throw new Error('The install path must be separate from the official app and staging path.')
}
if (install && fs.existsSync(destination)) {
  const processes = execFileSync('/bin/ps', ['-axo', 'command='], { encoding: 'utf8' })
  if (processes.includes(path.join(destination, 'Contents', 'MacOS', 'Orca'))) {
    throw new Error('Quit Orca Pro before replacing its files. The active app was not modified.')
  }
}

if (!process.argv.includes('--skip-build')) {
  const env = { ...process.env, ORCA_BACKGROUND_LAUNCH: '1', ORCA_ELECTRON_VITE_TARGET: 'renderer' }
  run(
    'corepack',
    ['pnpm', 'exec', 'node', 'config/scripts/workspace-package-build/build-workspace-packages.mjs'],
    env
  )
  run(
    'corepack',
    [
      'pnpm',
      'exec',
      'node',
      'config/scripts/desktop-build/execution/run-electron-vite-build.mjs',
      '--config',
      'config/electron-vite-target.config.cts',
      '--ignoreConfigWarning'
    ],
    env
  )
}

fs.mkdirSync(buildRoot, { recursive: true })
fs.rmSync(stagedApp, { recursive: true, force: true })
fs.rmSync(packageRoot, { recursive: true, force: true })
run('/bin/cp', ['-cR', sourceApp, stagedApp])
const header = asar.getRawHeader(originalAsar).header
const originalUnpacked = `${originalAsar}.unpacked`

// Why: official builds list files as unpacked that are absent on disk; skip them as the app does.
function extractAvailable(entry, relative) {
  for (const [name, child] of Object.entries(entry.files ?? {})) {
    const next = relative ? `${relative}/${name}` : name
    const target = path.join(packageRoot, next)
    if (child.files) {
      fs.mkdirSync(target, { recursive: true })
      extractAvailable(child, next)
    } else if (child.link) {
      fs.mkdirSync(path.dirname(target), { recursive: true })
      fs.symlinkSync(child.link, target)
    } else if (child.unpacked) {
      const source = path.join(originalUnpacked, next)
      if (fs.existsSync(source)) {
        fs.mkdirSync(path.dirname(target), { recursive: true })
        fs.copyFileSync(source, target)
      }
    } else {
      fs.mkdirSync(path.dirname(target), { recursive: true })
      fs.writeFileSync(target, asar.extractFile(originalAsar, next))
      if (child.executable) {
        fs.chmodSync(target, 0o755)
      }
    }
  }
}
fs.mkdirSync(packageRoot, { recursive: true })
extractAvailable(header, '')
fs.rmSync(path.join(packageRoot, 'out', 'renderer'), { recursive: true })
fs.cpSync(path.join(root, 'out', 'renderer'), path.join(packageRoot, 'out', 'renderer'), {
  recursive: true
})

// Why: the main process validates plugin icons from this official shared file, so `mic` must be allowed there too.
const panelContribution = path.join(
  packageRoot,
  'out',
  'shared',
  'plugins',
  'contributions',
  'plugin-panel-contribution.js'
)
const panelContributionSource = fs.readFileSync(panelContribution, 'utf8')
const withMicIcon = panelContributionSource.replace(/'link'(\s*)\]/, "'link',$1'mic'$1]")
if (withMicIcon === panelContributionSource) {
  throw new Error('plugin icon list not found; the official build changed')
}
fs.writeFileSync(panelContribution, withMicIcon)

// Why: the main bundle inlines its own copy of the plugin icon list, and that copy is what validates manifests.
const chunksDir = path.join(packageRoot, 'out', 'main', 'chunks')
let patchedInlineIcons = 0
for (const name of fs.readdirSync(chunksDir)) {
  const file = path.join(chunksDir, name)
  const source = fs.readFileSync(file, 'utf8')
  const next = source.replace('.agent.link`.split(`.`)', '.agent.link.mic`.split(`.`)')
  if (next !== source) {
    fs.writeFileSync(file, next)
    patchedInlineIcons += 1
  }
}
if (patchedInlineIcons === 0) {
  throw new Error('inline plugin icon list not found; the official build changed')
}

// Why: macOS HTML full screen must take the whole window into its own Space; the renderer cannot ask for that itself.
const mainEntry = path.join(packageRoot, 'out', 'main', 'index.js')
const mainEntrySource = fs.readFileSync(mainEntry, 'utf8')
const mainExport = "module.exports = require('./main-runtime.js')"
if (!mainEntrySource.includes(mainExport)) {
  throw new Error('main entry export not found; the official build changed')
}
const nativeFullScreen = `if (process.platform === 'darwin') {
  try {
    const { app, BrowserWindow } = require('electron')
    app.on('web-contents-created', (_event, contents) => {
      let enteredByHtml = false
      contents.on('enter-html-full-screen', () => {
        const window = BrowserWindow.fromWebContents(contents)
        if (window && !window.isFullScreen()) {
          enteredByHtml = true
          window.setFullScreen(true)
        }
      })
      contents.on('leave-html-full-screen', () => {
        const window = BrowserWindow.fromWebContents(contents)
        if (enteredByHtml && window && window.isFullScreen()) {
          window.setFullScreen(false)
        }
        enteredByHtml = false
      })
    })
  } catch {}
}
`
fs.writeFileSync(mainEntry, mainEntrySource.replace(mainExport, nativeFullScreen + mainExport))

// Why: Orca Pro wears its own icon (white tile, VS Code blue mark) so it is never mistaken for the official Orca.
const proIcon = path.join(root, 'local-pro', 'icon', 'orca-pro-1024.png')
const iconset = path.join(buildRoot, 'orca-pro.iconset')
fs.rmSync(iconset, { recursive: true, force: true })
fs.mkdirSync(iconset, { recursive: true })
for (const base of [16, 32, 128, 256, 512]) {
  for (const scale of [1, 2]) {
    const name = `icon_${base}x${base}${scale === 2 ? '@2x' : ''}.png`
    const size = String(base * scale)
    run('/usr/bin/sips', ['-z', size, size, proIcon, '--out', path.join(iconset, name)])
  }
}
run('/usr/bin/iconutil', [
  '-c',
  'icns',
  iconset,
  '-o',
  path.join(stagedApp, 'Contents', 'Resources', 'icon.icns')
])
run('/usr/bin/sips', [
  '-z',
  '256',
  '256',
  proIcon,
  '--out',
  path.join(packageRoot, 'resources', 'icon.png')
])

function originalEntry(name) {
  let entry = header
  for (const segment of name.split('/')) {
    entry = entry?.files?.[segment]
  }
  return entry
}

const streams = []
function collect(directory, prefix = '') {
  for (const name of fs.readdirSync(directory).sort()) {
    const filename = path.join(directory, name)
    const relative = prefix ? `${prefix}/${name}` : name
    const stat = fs.lstatSync(filename)
    const unpacked =
      Boolean(originalEntry(relative)?.unpacked) || relative.startsWith('out/renderer/')
    if (stat.isDirectory()) {
      streams.push({
        path: relative,
        type: 'directory',
        unpacked: Boolean(originalEntry(relative)?.unpacked)
      })
      collect(filename, relative)
    } else {
      streams.push({
        path: relative,
        type: stat.isSymbolicLink() ? 'link' : 'file',
        stat,
        unpacked,
        ...(stat.isSymbolicLink() ? { symlink: fs.readlinkSync(filename) } : {}),
        streamGenerator: () => fs.createReadStream(filename)
      })
    }
  }
}
collect(packageRoot)
const resources = path.join(stagedApp, 'Contents', 'Resources')
await asar.createPackageFromStreams(path.join(resources, 'app.pro.asar'), streams)
fs.rmSync(path.join(resources, 'app.asar.unpacked'), { recursive: true })
fs.renameSync(
  path.join(resources, 'app.pro.asar.unpacked'),
  path.join(resources, 'app.asar.unpacked')
)
fs.renameSync(path.join(resources, 'app.pro.asar'), path.join(resources, 'app.asar'))

const hash = createHash('sha256')
  .update(asar.getRawHeader(path.join(resources, 'app.asar')).headerString)
  .digest('hex')
run('python3', [
  '-c',
  'import plistlib,sys; p=sys.argv[1]; d=plistlib.load(open(p,"rb")); d["CFBundleDisplayName"]="Orca Pro"; d["ElectronAsarIntegrity"]["Resources/app.asar"]["hash"]=sys.argv[2]; plistlib.dump(d,open(p,"wb"),fmt=plistlib.FMT_BINARY)',
  path.join(stagedApp, 'Contents', 'Info.plist'),
  hash
])
fs.writeFileSync(
  path.join(resources, 'orca-pro-local.json'),
  `${JSON.stringify(
    {
      name: 'Orca Pro',
      baseCommit,
      baseVersion: compatibility.version,
      sourceCommit: execFileSync('git', ['rev-parse', 'HEAD'], {
        cwd: root,
        encoding: 'utf8'
      }).trim(),
      rendererOnly: true,
      builtAt: new Date().toISOString()
    },
    null,
    2
  )}\n`
)
run('/usr/bin/codesign', [
  '--force',
  '--sign',
  '-',
  '--options=0',
  '--preserve-metadata=identifier,entitlements',
  stagedApp
])
run('/usr/bin/codesign', ['--verify', '--deep', '--strict', stagedApp])

if (install) {
  fs.mkdirSync(path.dirname(destination), { recursive: true })
  const backup = `${destination}.previous`
  if (fs.existsSync(destination) && fs.existsSync(backup)) {
    throw new Error(`Preserve or remove the previous installer-owned backup first: ${backup}`)
  }
  if (fs.existsSync(destination)) {
    fs.renameSync(destination, backup)
  }
  try {
    fs.renameSync(stagedApp, destination)
  } catch (error) {
    if (fs.existsSync(backup) && !fs.existsSync(destination)) {
      fs.renameSync(backup, destination)
    }
    throw error
  }
  fs.rmSync(backup, { recursive: true, force: true })
  console.log(`Installed ${destination}`)
} else {
  console.log(`Built ${stagedApp}`)
}
