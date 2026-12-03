// Imports company-wise LeetCode questions from the community list
// https://github.com/liquidslr/leetcode-company-wise-problems (scraped from LeetCode Premium company tags)
// and brand logos from Simple Icons. Writes src/data/companies.json.
// Run with: npm run companies   (re-run to refresh)
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import * as si from 'simple-icons'

const REPO = 'liquidslr/leetcode-company-wise-problems'
const PER_COMPANY = 50
const out = fileURLToPath(new URL('../src/data/companies.json', import.meta.url))
const logoDir = fileURLToPath(new URL('../public/companies/', import.meta.url))
mkdirSync(logoDir, { recursive: true })

/** Companies missing from Simple Icons: use their site favicon (via Google's favicon service). */
async function saveFavicon(id, domain) {
  const res = await fetch(`https://www.google.com/s2/favicons?domain=${domain}&sz=128`)
  if (!res.ok) return null
  writeFileSync(`${logoDir}${id}.png`, Buffer.from(await res.arrayBuffer()))
  return `/companies/${id}.png`
}

// [folder in the repo, display name, simple-icons slug or null, fallback brand colour, domain for the favicon]
const COMPANIES = [
  ['Google', 'Google', 'google'], ['Meta', 'Meta', 'meta'], ['Amazon', 'Amazon', null, '#FF9900', 'amazon.com'], ['Apple', 'Apple', 'apple'],
  ['Microsoft', 'Microsoft', null, '#5E5E5E', 'microsoft.com'], ['Netflix', 'Netflix', 'netflix'], ['Uber', 'Uber', 'uber'], ['Airbnb', 'Airbnb', 'airbnb'],
  ['LinkedIn', 'LinkedIn', null, '#0A66C2', 'linkedin.com'], ['Bloomberg', 'Bloomberg', null, '#111111', 'bloomberg.com'], ['Stripe', 'Stripe', 'stripe'],
  ['Salesforce', 'Salesforce', null, '#00A1E0', 'salesforce.com'], ['Adobe', 'Adobe', null, '#FA0F00', 'adobe.com'], ['Oracle', 'Oracle', null, '#C74634', 'oracle.com'],
  ['Nvidia', 'NVIDIA', 'nvidia'], ['eBay', 'eBay', 'ebay'], ['PayPal', 'PayPal', 'paypal'], ['Atlassian', 'Atlassian', 'atlassian'],
  ['Snowflake', 'Snowflake', 'snowflake'], ['Databricks', 'Databricks', 'databricks'], ['DoorDash', 'DoorDash', 'doordash'],
  ['Pinterest', 'Pinterest', 'pinterest'], ['Snap', 'Snap', 'snapchat'], ['TikTok', 'TikTok', 'tiktok'], ['Spotify', 'Spotify', 'spotify'],
  ['Walmart Labs', 'Walmart', null, '#0071CE', 'walmart.com'], ['Goldman Sachs', 'Goldman Sachs', 'goldmansachs'], ['Intuit', 'Intuit', 'intuit'],
  ['Visa', 'Visa', 'visa'], ['Coinbase', 'Coinbase', 'coinbase'], ['Robinhood', 'Robinhood', 'robinhood'], ['Shopify', 'Shopify', 'shopify'],
  ['Dropbox', 'Dropbox', 'dropbox'], ['Cisco', 'Cisco', 'cisco'], ['Flipkart', 'Flipkart', null, '#2874F0', 'flipkart.com'], ['Swiggy', 'Swiggy', 'swiggy'],
  ['Zomato', 'Zomato', 'zomato'], ['PhonePe', 'PhonePe', 'phonepe'], ['Zoho', 'Zoho', 'zoho'], ['X', 'X (Twitter)', 'x'], ['Lyft', 'Lyft', 'lyft'],
  ['Instacart', 'Instacart', 'instacart'], ['Tesla', 'Tesla', 'tesla'], ['Citadel', 'Citadel', null, '#0B3B6E', 'citadel.com'],
  ['J.P. Morgan', 'J.P. Morgan', null, '#5A4A3A', 'jpmorgan.com'], ['Morgan Stanley', 'Morgan Stanley', null, '#002B51', 'morganstanley.com'], ['Nutanix', 'Nutanix', 'nutanix'],
  ['VMware', 'VMware', 'vmware'], ['Intel', 'Intel', 'intel'], ['Qualcomm', 'Qualcomm', 'qualcomm'], ['Samsung', 'Samsung', 'samsung'],
]

const slugOf = (link) => link.replace(/\/+$/, '').split('/problems/')[1]
const idOf = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')

function parseCsv(text) {
  const rows = []
  for (const line of text.trim().split('\n').slice(1)) {
    const cells = []
    let cur = ''
    let q = false
    for (const ch of line) {
      if (ch === '"') q = !q
      else if (ch === ',' && !q) {
        cells.push(cur)
        cur = ''
      } else cur += ch
    }
    cells.push(cur)
    const [difficulty, title, frequency, , link, topics] = cells
    if (!link?.includes('/problems/')) continue
    rows.push({ difficulty: difficulty.toLowerCase(), title, frequency: Number(frequency), slug: slugOf(link), topics: topics ? topics.split(',').map((t) => t.trim()).filter(Boolean) : [] })
  }
  return rows
}

async function fetchCsv(folder, file) {
  const url = `https://raw.githubusercontent.com/${REPO}/main/${encodeURIComponent(folder)}/${encodeURIComponent(file)}`
  const res = await fetch(url)
  return res.ok ? res.text() : null
}

const companies = []
const questions = new Map() // slug -> { title, difficulty, topics }
const tags = {} // slug -> { companyId: frequency }

for (const [folder, name, icon, color, domain] of COMPANIES) {
  // Prefer the last six months; fall back to all time for companies with little recent data.
  let rows = parseCsv((await fetchCsv(folder, '3. Six Months.csv')) ?? '')
  let window = '6 months'
  if (rows.length < 15) {
    rows = parseCsv((await fetchCsv(folder, '5. All.csv')) ?? '')
    window = 'all time'
  }
  rows.sort((a, b) => b.frequency - a.frequency)
  rows = rows.slice(0, PER_COMPANY)
  if (rows.length < 10) {
    console.log(`${name.padEnd(16)} skipped (only ${rows.length} questions in the source)`)
    continue
  }
  const id = idOf(name)
  const logo = icon && si[`si${icon[0].toUpperCase()}${icon.slice(1)}`]
  const img = !logo && domain ? await saveFavicon(id, domain) : null
  companies.push({ id, name, window, count: rows.length, ...(logo ? { logo: { path: logo.path, hex: `#${logo.hex}` } } : { color, ...(img ? { img } : {}) }) })
  for (const r of rows) {
    if (!questions.has(r.slug)) questions.set(r.slug, { title: r.title, difficulty: r.difficulty, topics: r.topics.slice(0, 3) })
    ;(tags[r.slug] ??= {})[id] = Math.round(r.frequency)
  }
  console.log(`${name.padEnd(16)} ${String(rows.length).padStart(3)} questions (${window})`)
}

writeFileSync(
  out,
  JSON.stringify({
    source: `https://github.com/${REPO}`,
    fetchedAt: new Date().toISOString().slice(0, 10),
    companies,
    questions: Object.fromEntries([...questions].map(([slug, q]) => [slug, { ...q, companies: tags[slug] }])),
  }),
)
console.log(`\n${companies.length} companies, ${questions.size} unique questions -> src/data/companies.json`)
