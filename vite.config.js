import fs from 'node:fs'
import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { COMPANY, OFFICES, PRICING_PLANS } from './src/data/siteData.js'

// ── Site facts outside React ─────────────────────────────────────────────────
// index.html and three files in public/ repeat facts that already live in
// src/data/siteData.js: the domain, the sales email, the HQ phone and the
// prices. Rather than keep five copies in sync by hand, those files hold
// %NEOSYS_*% tokens and this plugin fills them in from siteData:
//   • index.html            - in dev and build (transformIndexHtml)
//   • robots.txt, sitemap.xml, 404.html - served filled in dev, and rewritten
//     in dist/ after the build (public/ is otherwise copied verbatim)
// Static text only: nothing here adds an inline <script>, so the CSP in
// public/.htaccess (script-src 'self') is unaffected. The JSON-LD block is a
// data block and needs no hash (see the note above it in index.html).
const HQ = OFFICES[0]

const TOKENS = {
  '%NEOSYS_SITE_URL%': COMPANY.siteUrl,
  '%NEOSYS_SALES_EMAIL%': COMPANY.salesEmail,
  '%NEOSYS_HQ_PHONE%': HQ.phone,
  '%NEOSYS_HQ_TEL%': HQ.phone.replace(/\s/g, ''),
  // JSON-LD offers: every plan with a numeric price. "Custom" (Enterprise) is
  // left out on purpose - an Offer with no number is worse than no Offer.
  // CURRENCY ASSUMPTION: USD (Pricing.jsx only renders a bare "$").
  '%NEOSYS_OFFERS_JSON%': JSON.stringify(
    PRICING_PLANS.filter((p) => !p.customPrice).map((p) => ({
      '@type': 'Offer',
      name: p.plan,
      price: p.price,
      priceCurrency: 'USD',
      category: p.period,
    })),
  ),
}

const PUBLIC_TEMPLATES = {
  'robots.txt': 'text/plain; charset=utf-8',
  'sitemap.xml': 'application/xml; charset=utf-8',
  '404.html': 'text/html; charset=utf-8',
}

function fillTokens(text, file) {
  for (const [token, value] of Object.entries(TOKENS)) {
    text = text.split(token).join(value)
  }
  const left = text.match(/%NEOSYS_[A-Z_]+%/)
  if (left) throw new Error(`${file}: unknown site-facts token ${left[0]} (see vite.config.js TOKENS)`)
  return text
}

function siteFacts() {
  let outDir
  let isBuild = false
  return {
    name: 'neosys-site-facts',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir)
      isBuild = config.command === 'build'
    },
    transformIndexHtml: {
      order: 'pre',
      handler: (html) => fillTokens(html, 'index.html'),
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const name = req.url?.split('?')[0].slice(1)
        if (!PUBLIC_TEMPLATES[name]) return next()
        const src = fs.readFileSync(path.join(server.config.publicDir, name), 'utf8')
        res.setHeader('Content-Type', PUBLIC_TEMPLATES[name])
        res.end(fillTokens(src, name))
      })
    },
    closeBundle() {
      if (!isBuild) return
      for (const name of Object.keys(PUBLIC_TEMPLATES)) {
        const file = path.join(outDir, name)
        if (fs.existsSync(file)) fs.writeFileSync(file, fillTokens(fs.readFileSync(file, 'utf8'), name))
      }
    },
  }
}

export default defineConfig({
  plugins: [react(), siteFacts()],
  build: {
    rollupOptions: {
      output: {
        // Keep the WebGL library (ogl) in its own cacheable vendor chunk
        // (Rolldown/Vite 8 only accepts the function form of manualChunks)
        manualChunks(id) {
          if (id.includes('node_modules/ogl/')) return 'ogl'
        },
      },
    },
  },
})
