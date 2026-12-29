import path from 'path'
import { fileURLToPath } from 'url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const APP_VERSION = `${Date.now()}-${(process.env.VERCEL_GIT_COMMIT_SHA || 'local').slice(0, 8)}`

/**
 * Emit `version.json` into the production build output so the running SPA
 * can detect new deployments without waiting for a manual page reload.
 */
function versionManifestPlugin(version) {
  return {
    name: 'version-manifest',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: JSON.stringify(
          {
            version,
            builtAt: new Date().toISOString(),
          },
          null,
          2
        ),
      })
    },
  }
}

/**
 * Convert OKLCH color values (emitted by Tailwind CSS v4) to standard sRGB hex/rgba
 * so older iOS / Safari versions (< 15.4 / < 16.4) render all colors accurately.
 */
function oklchToSrgb(lRaw, cRaw, hRaw, alphaRaw) {
  let L = parseFloat(lRaw)
  if (String(lRaw).trim().endsWith('%')) {
    L /= 100
  }
  const C = parseFloat(cRaw)
  let h = parseFloat(hRaw)
  if (String(hRaw).includes('rad')) {
    h = (h * 180) / Math.PI
  } else if (String(hRaw).includes('turn')) {
    h *= 360
  } else if (String(hRaw).includes('grad')) {
    h *= 0.9
  }

  const hRad = (h * Math.PI) / 180
  const a = C * Math.cos(hRad)
  const b = C * Math.sin(hRad)

  // OKLab -> LMS -> linear sRGB
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b
  const s_ = L - 0.0894841775 * a - 1.2914855480 * b

  const l = l_ * l_ * l_
  const m = m_ * m_ * m_
  const s = s_ * s_ * s_

  const toGamma = (v) => {
    const clamped = Math.min(1, Math.max(0, v))
    const gamma =
      clamped <= 0.0031308
        ? 12.92 * clamped
        : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055
    return Math.round(Math.min(255, Math.max(0, gamma * 255)))
  }

  const r = toGamma(+4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s)
  const g = toGamma(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s)
  const bl = toGamma(-0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s)

  if (alphaRaw !== undefined && alphaRaw !== '') {
    let alpha = parseFloat(alphaRaw)
    if (String(alphaRaw).trim().endsWith('%')) {
      alpha /= 100
    }
    alpha = Math.min(1, Math.max(0, alpha))
    const alphaStr = Number(alpha.toFixed(4))
    return `rgba(${r},${g},${bl},${alphaStr})`
  }

  const hex = (n) => n.toString(16).padStart(2, '0')
  return `#${hex(r)}${hex(g)}${hex(bl)}`
}

/**
 * Flatten `@layer name { ... }` blocks into standard top-level CSS in exact source order,
 * and strip empty layer statement declarations like `@layer components;`.
 * This ensures Safari < 15.4 (iOS 14 / 15.0-15.3) does not drop the entire Tailwind stylesheet.
 */
function unwrapCssLayers(css) {
  let out = ''
  let i = 0
  const len = css.length

  while (i < len) {
    if (css.startsWith('@layer', i) && /[\s{;]/.test(css[i + 6] || '')) {
      let j = i + 6
      // Advance to the next '{' or ';'
      while (j < len && css[j] !== '{' && css[j] !== ';') {
        j += 1
      }
      if (j >= len) {
        out += css.slice(i)
        break
      }
      if (css[j] === ';') {
        // Empty layer order declaration (e.g. `@layer components;`) -> drop
        i = j + 1
        continue
      }
      // Matched `@layer ... {` -> find matching closing brace
      let depth = 1
      const contentStart = j + 1
      j += 1
      while (j < len && depth > 0) {
        const ch = css[j]
        if (ch === '"' || ch === "'") {
          const quote = ch
          j += 1
          while (j < len && css[j] !== quote) {
            if (css[j] === '\\') j += 1
            j += 1
          }
        } else if (ch === '/' && css[j + 1] === '*') {
          j += 2
          while (j < len && !(css[j] === '*' && css[j + 1] === '/')) {
            j += 1
          }
          j += 1
        } else if (ch === '{') {
          depth += 1
        } else if (ch === '}') {
          depth -= 1
        }
        j += 1
      }
      const inner = css.slice(contentStart, j - 1)
      out += unwrapCssLayers(inner)
      i = j
      continue
    }

    out += css[i]
    i += 1
  }

  return out
}

function transformCssForSafari(css) {
  let result = css

  // 1. Convert oklch(...) color values to sRGB hex/rgba for Safari < 15.4
  result = result.replace(
    /oklch\(\s*([\d.]+%?)\s+([\d.]+)\s+([\d.]+(?:deg|rad|turn|grad)?)(?:\s*\/\s*([\d.]+%?))?\s*\)/gi,
    (_, l, c, h, alpha) => oklchToSrgb(l, c, h, alpha)
  )

  // 2. Strip `in oklab` / `in oklch` interpolation modifiers from gradients (breaks Safari < 16.2)
  //    Be careful NOT to touch `color-mix(in oklab, ...)`!
  result = result.replace(
    /(\bto\s+(?:top|bottom|left|right)(?:\s+(?:top|bottom|left|right))?)\s+in\s+(?:oklab|oklch)\b/gi,
    '$1'
  )

  // 3. Unwrap @layer blocks so Safari < 15.4 parses all Tailwind utilities
  result = unwrapCssLayers(result)

  return result
}

function safariCssCompatPlugin() {
  return {
    name: 'safari-css-compat',
    enforce: 'post',
    transform(code, id) {
      if (
        !id.split('?')[0].endsWith('.css') ||
        !(code.includes('@layer') || code.includes('oklch(') || code.includes('in oklab'))
      ) {
        return null
      }

      // In Vite dev mode, vite:css-post wraps CSS inside `const __vite__css = "..."`
      const viteCssMatch = code.match(/const __vite__css = ("(?:[^"\\]|\\.)*")/)
      if (viteCssMatch) {
        try {
          const rawCss = JSON.parse(viteCssMatch[1])
          const transformedCss = transformCssForSafari(rawCss)
          return {
            code: code.replace(viteCssMatch[1], () => JSON.stringify(transformedCss)),
            map: null,
          }
        } catch {
          return null
        }
      }

      return {
        code: transformCssForSafari(code),
        map: null,
      }
    },
    generateBundle(_, bundle) {
      for (const chunk of Object.values(bundle)) {
        if (chunk.type === 'asset' && chunk.fileName.endsWith('.css') && typeof chunk.source === 'string') {
          chunk.source = transformCssForSafari(chunk.source)
        }
      }
    },
  }
}

function firestoreTelemetryPlugin() {
  const srcRoot = path.resolve(__dirname, 'src')
  const wrapperPath = path.resolve(srcRoot, 'shared/services/firestoreInstrumented.js')
  return {
    name: 'firestore-telemetry-instrument',
    enforce: 'pre',
    resolveId(source, importer) {
      if (source !== 'firebase/firestore' || !importer) return null
      const cleanImporter = importer.split('?')[0]
      if (
        cleanImporter === wrapperPath ||
        cleanImporter.includes('node_modules') ||
        !cleanImporter.startsWith(srcRoot)
      ) {
        return null
      }
      return wrapperPath
    },
  }
}

export default defineConfig({
  define: {
    'import.meta.env.VITE_APP_VERSION': JSON.stringify(APP_VERSION),
  },
  plugins: [
    firestoreTelemetryPlugin(),
    react(),
    tailwindcss(),
    safariCssCompatPlugin(),
    versionManifestPlugin(APP_VERSION),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  build: {
    target: ['es2020', 'safari14', 'ios14'],
    cssTarget: 'safari14',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined
          if (id.includes('firebase')) return 'vendor-firebase'
          if (id.includes('katex')) return 'vendor-katex'
          if (id.includes('antd') || id.includes('@ant-design') || id.includes('rc-')) {
            return 'vendor-antd'
          }
          return undefined
        },
      },
    },
  },
  server: {
    port: 5200,
  },
})