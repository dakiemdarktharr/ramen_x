// Packs dist-single/, made by `vite build --mode single`, into one HTML file that opens from disk, and locks it down: only its own script may run and nothing may be fetched.
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
const dir = 'dist-single/assets', files = readdirSync(dir), js = files.filter(f => f.endsWith('.js')), css = files.filter(f => f.endsWith('.css'))
if (js.length !== 1 || css.length > 1 || files.length !== js.length + css.length) throw new Error(`Expected one script and one style sheet, found: ${files.join(', ')}`)
const code = readFileSync(`${dir}/${js[0]}`, 'utf8').replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '\\x3C!--').replace(/\r\n?/g, '\n')
const hash = createHash('sha256').update(code).digest('base64')
const csp = `default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'; object-src 'none'`
let html = readFileSync('dist-single/index.html', 'utf8').replace(/\s*<script type="module"[^>]*><\/script>/, '').replace(/\s*<link rel="stylesheet"[^>]*>/, '')
html = html.replace('<meta charset="utf-8" />', () => `<meta charset="utf-8" />\n    <meta http-equiv="Content-Security-Policy" content="${csp}" />`)
  .replace('</head>', () => `  <style>${css.length ? readFileSync(`${dir}/${css[0]}`, 'utf8') : ''}</style>\n  </head>`).replace('</body>', () => `  <script type="module">${code}</script>\n  </body>`)
if (/(src|href)="\.?\/(assets|src)/.test(html)) throw new Error('Something still points at a separate file')
writeFileSync('hup-ramen.html', html); console.log(`hup-ramen.html, ${(html.length / 1024).toFixed(0)} KB`)
