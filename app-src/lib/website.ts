// Style depuis un site web : captures d'écran (Chrome headless de Remotion, rien à installer) + branding
// extrait du HTML/CSS (couleurs, variables CSS, polices, logo, titre). Le résultat est un style « images de marque » :
// le langage visuel est REPRIS fidèlement (c'est le site de l'utilisateur ou de sa marque).
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ensureBrowser } from '@remotion/renderer';

export const WEBSITE_RE = /^https?:\/\/[^\s/$.?#][^\s]*$/i;

type Comp = { text: string; font: string; size: string; weight: string; color: string | null; background: string | null; radius: string; border: string | null; shadow: string | null; letterSpacing: string; textTransform: string } | null;
interface Measured {
  backgrounds: { color: string; share: number }[]; textColors: string[]; accentColors: string[]; fontsUsed: string[];
  heading: Comp; body: Comp; button: Comp; card: Comp; input: Comp; cssVars: { name: string; value: string }[];
  logoSvg: string | null; logoImg: string | null; scrollHeight: number; pageText: string;
}

export interface Brand {
  url: string;
  finalUrl?: string;
  title?: string;
  siteName?: string;
  description?: string;
  themeColor?: string;
  /** Couleurs réellement affichées (styles calculés) : fonds pondérés par la surface, textes, boutons/liens. */
  backgrounds: { color: string; share: number }[];
  textColors: string[];
  accentColors: string[];
  /** Polices réellement utilisées par le texte visible, par quantité de texte ; googleFonts = familles chargées depuis Google Fonts. */
  fontsUsed: string[];
  googleFonts: string[];
  /** Styles calculés des composants clés (titre, texte, bouton, carte, champ). */
  components: Record<string, Comp>;
  /** Variables CSS de couleur déclarées sur :root/html/body. */
  cssColorVars: { name: string; value: string }[];
  /** Fichiers téléchargés : logo SVG réutilisable tel quel, icône, image de partage. */
  logos: { file: string; from: string; kind: 'svg-inline' | 'svg' | 'image' }[];
  screenshots: string[];
  /** Texte visible de la page (titres, paragraphes, listes) : ce que le produit dit de lui-même. */
  pageText?: string;
  capturedAt: string;
}

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

const attr = (tag: string, name: string) => tag.match(new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'))?.slice(2).find((x) => x != null);
const decode = (s: string) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();
const abs = (u: string, base: string) => { try { return new URL(decode(u), base).href; } catch { return null; } };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Mesures faites DANS la page (styles calculés) : couleurs réellement affichées pondérées par la surface, polices, composants. */
const MEASURE = `(() => {
  const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 2 && r.height > 2 && cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.05 && r.top < 2700; };
  const norm = (c) => { const m = c && c.match(/rgba?\\(([^)]+)\\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); if (p.length > 3 && p[3] < 0.35) return null; return '#' + p.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase(); };
  const bg = {}, text = {}, fonts = {}, accents = {};
  const els = [...document.querySelectorAll('body, body *')].slice(0, 6000);
  for (const el of els) {
    if (!vis(el)) continue;
    const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
    const b = norm(cs.backgroundColor); if (b) bg[b] = (bg[b] || 0) + Math.min(r.width * r.height, 1440 * 2700);
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1);
    if (own) {
      const t = norm(cs.color); const len = el.textContent.trim().length;
      if (t) text[t] = (text[t] || 0) + len;
      const f = cs.fontFamily.split(',')[0].replace(/["']/g, '').trim(); if (f) fonts[f] = (fonts[f] || 0) + len;
    }
    if (el.matches('a, button, [role=button], input[type=submit]')) { const a = norm(cs.backgroundColor) || norm(cs.color); if (a) accents[a] = (accents[a] || 0) + 1; }
  }
  const top = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n);
  const area = Object.values(bg).reduce((a, b) => a + b, 0) || 1;
  const pick = (sel) => { const el = [...document.querySelectorAll(sel)].find(vis); if (!el) return null; const cs = getComputedStyle(el); return { text: el.textContent.trim().slice(0, 80), font: cs.fontFamily.split(',')[0].replace(/["']/g, ''), size: cs.fontSize, weight: cs.fontWeight, color: norm(cs.color), background: norm(cs.backgroundColor), radius: cs.borderRadius, border: cs.borderWidth !== '0px' && norm(cs.borderColor) ? cs.borderWidth + ' ' + norm(cs.borderColor) : null, shadow: cs.boxShadow !== 'none' ? cs.boxShadow : null, letterSpacing: cs.letterSpacing, textTransform: cs.textTransform }; };
  const vars = {};
  for (const sh of [...document.styleSheets]) { let rules; try { rules = sh.cssRules; } catch { continue; } for (const r of [...rules]) { if (!r.style || !/^(:root|html|body)/.test(r.selectorText || '')) continue; for (const k of [...r.style]) if (k.startsWith('--')) { const v = r.style.getPropertyValue(k).trim(); if (/^(#|rgb|hsl|oklch|color\\()/i.test(v) && v.length < 60) vars[k] = v; } } }
  const logoEl = [...document.querySelectorAll('header a, header svg, header img, nav a, nav img, nav svg, a[href="/"], [class*=logo i], [id*=logo i], [aria-label*=logo i], img[alt*=logo i]')].find((el) => vis(el) && /logo|brand|home/i.test((el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className) + ' ' + (el.id || '') + ' ' + (el.getAttribute('aria-label') || '') + ' ' + (el.getAttribute('alt') || '') + ' ' + (el.getAttribute('href') === '/' ? 'home' : '')));
  let logoSvg = null, logoImg = null;
  if (logoEl) { const svg = logoEl.tagName.toLowerCase() === 'svg' ? logoEl : logoEl.querySelector('svg'); const img = logoEl.tagName.toLowerCase() === 'img' ? logoEl : logoEl.querySelector('img');
    if (svg) { const c = svg.cloneNode(true); const col = getComputedStyle(svg).color; c.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); if (!c.getAttribute('width')) { const r = svg.getBoundingClientRect(); c.setAttribute('width', String(Math.round(r.width))); c.setAttribute('height', String(Math.round(r.height))); } logoSvg = c.outerHTML.replace(/currentColor/g, norm(col) || '#000000'); }
    else if (img) logoImg = img.currentSrc || img.src; }
  return {
    backgrounds: top(bg, 8).map(([c, a]) => ({ color: c, share: Math.round((a / area) * 1000) / 10 })),
    textColors: top(text, 6).map(([c]) => c),
    accentColors: top(accents, 6).map(([c]) => c),
    fontsUsed: top(fonts, 5).map(([f]) => f),
    heading: pick('h1') || pick('h2'),
    body: pick('main p, p'),
    button: pick('main a[class*=button i], main button, a[class*=btn i], a[class*=button i], button'),
    card: pick('[class*=card i]'),
    input: pick('input[type=text], input[type=email], input:not([type])'),
    cssVars: Object.entries(vars).slice(0, 40).map(([name, value]) => ({ name, value })),
    logoSvg: logoSvg && logoSvg.length < 80000 ? logoSvg : null,
    logoImg,
    scrollHeight: document.documentElement.scrollHeight,
    pageText: [...document.querySelectorAll('h1, h2, h3, p, li')].filter(vis).map((el) => el.innerText.replace(/\\s+/g, ' ').trim()).filter((t, i, a) => t.length > 2 && a.indexOf(t) === i).join('\\n').slice(0, 4000),
  };
})()`;

/** Masque les bannières cookies / popups (sans rien accepter) pour des captures propres. */
const HIDE_OVERLAYS = `(() => { const st = document.createElement('style'); st.textContent = '[id*=cookie i],[class*=cookie i],[id*=consent i],[class*=consent i],[id*=onetrust i],[class*=onetrust i],[id*=didomi i],[class*=didomi i],[aria-label*=cookie i],[id*=gdpr i],[class*=gdpr i]{display:none!important}'; document.head.appendChild(st); })()`;


/** Mini client DevTools Protocol : Chrome headless (celui que Remotion installe) piloté directement. */
async function launchChrome() {
  const st = await ensureBrowser({ browserExecutable: process.env.REMOTION_BROWSER_EXECUTABLE || null });
  if (st.type !== 'user-defined-path' && st.type !== 'local-puppeteer-browser') throw new Error('Headless Chrome is not available to capture the website');
  const userDir = fs.mkdtempSync(path.join(os.tmpdir(), 'motion-web-'));
  const proc: ChildProcess = spawn(st.path, ['--headless', '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--mute-audio', '--disable-gpu', `--user-data-dir=${userDir}`, `--user-agent=${UA}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
  const wsUrl = await new Promise<string>((resolve, reject) => {
    let buf = '';
    const t = setTimeout(() => reject(new Error('Headless Chrome did not start')), 20000);
    proc.stderr!.on('data', (d) => { buf += d; const m = buf.match(/DevTools listening on (ws:\/\/\S+)/); if (m) { clearTimeout(t); resolve(m[1]); } });
    proc.on('exit', () => { clearTimeout(t); reject(new Error('Headless Chrome exited')); });
  });
  const ws = new WebSocket(wsUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('Could not connect to headless Chrome')); });
  let id = 0;
  const pending = new Map<number, { res: (v: any) => void; rej: (e: Error) => void }>();
  ws.onmessage = (ev) => {
    const msg = JSON.parse(String(ev.data));
    const p = msg.id != null && pending.get(msg.id);
    if (p) { pending.delete(msg.id); if (msg.error) p.rej(new Error(msg.error.message)); else p.res(msg.result); }
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const send = (method: string, params: object = {}, sessionId?: string, timeoutMs = 45000): Promise<any> => new Promise((res, rej) => {
    const n = ++id;
    const t = setTimeout(() => { pending.delete(n); rej(new Error(`${method} timed out`)); }, timeoutMs);
    pending.set(n, { res: (v) => { clearTimeout(t); res(v); }, rej: (e) => { clearTimeout(t); rej(e); } });
    ws.send(JSON.stringify({ id: n, method, params, ...(sessionId ? { sessionId } : {}) }));
  });
  const close = () => { try { ws.close(); } catch { /* déjà fermé */ } proc.kill('SIGKILL'); setTimeout(() => fs.rmSync(userDir, { recursive: true, force: true }), 500); };
  return { send, close };
}

/**
 * Capture le site : écrit dans `outDir` des captures (desktop, page longue, mobile), le logo trouvé,
 * et brand.json (couleurs réellement affichées, polices, composants, variables CSS). Chemins relatifs à outDir.
 */
export async function captureWebsite(rawUrl: string, outDir: string): Promise<Brand> {
  const url = /^https?:\/\//i.test(rawUrl.trim()) ? rawUrl.trim() : `https://${rawUrl.trim()}`;
  if (!WEBSITE_RE.test(url)) throw new Error('This is not a website address');
  fs.mkdirSync(outDir, { recursive: true });
  const chrome = await launchChrome();
  try {
    const { send } = chrome;
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId: sid } = await send('Target.attachToTarget', { targetId, flatten: true });
    const ev = (expr: string) => send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sid).then((r) => { if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? 'evaluate failed'); return r.result.value; });
    const viewport = (width: number, height: number, deviceScaleFactor = 1, mobile = false) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor, mobile }, sid);
    const shot = async (file: string, clipHeight?: number) => {
      const r = await send('Page.captureScreenshot', { format: 'png', ...(clipHeight ? { captureBeyondViewport: true, clip: { x: 0, y: 0, width: 1440, height: clipHeight, scale: 1 } } : {}) }, sid);
      fs.writeFileSync(path.join(outDir, file), Buffer.from(r.data, 'base64'));
      return file;
    };
    await send('Page.enable', {}, sid);
    await viewport(1440, 900);
    const nav = await send('Page.navigate', { url }, sid);
    if (nav.errorText) throw new Error(`Could not open this website (${nav.errorText})`);
    // Attend la fin du chargement (au plus 20 s), puis laisse les animations d'entrée se finir.
    for (let i = 0; i < 40; i++) { await sleep(500); if ((await ev('document.readyState').catch(() => '')) === 'complete') break; }
    await sleep(2000);
    await ev(HIDE_OVERLAYS);
    // Fait défiler pour déclencher le chargement paresseux, puis revient en haut.
    await ev('(async () => { for (let y = 0; y < 2700; y += 600) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 150)); } scrollTo(0, 0); })()');
    await sleep(900);
    const m = (await ev(MEASURE)) as Measured;
    const html = String(await ev('document.documentElement.outerHTML')).slice(0, 600_000);
    const finalUrl = String(await ev('location.href'));
    const screenshots = [await shot('site_01_desktop.png')];
    screenshots.push(await shot('site_02_page.png', Math.min(Math.max(m.scrollHeight, 900), 2700)));
    await viewport(390, 844, 2, true);
    await sleep(1500);
    screenshots.push(await shot('site_03_mobile.png'));

    const metas = [...html.matchAll(/<meta\b[^>]*>/gi)].map((x) => x[0]);
    const meta = (key: string) => { const t = metas.find((x) => (attr(x, 'property') ?? attr(x, 'name') ?? '').toLowerCase() === key); return t ? decode(attr(t, 'content') ?? '') || undefined : undefined; };
    const links = [...html.matchAll(/<link\b[^>]*>/gi)].map((x) => x[0]);
    const googleFonts = [...new Set(links.map((l) => attr(l, 'href') ?? '').filter((h) => /fonts\.googleapis\.com/.test(h)).flatMap((h) => [...decode(h).matchAll(/family=([^&:]+)/g)].map((x) => decodeURIComponent(x[1].replace(/\+/g, ' ')))))];

    const logos: Brand['logos'] = [];
    if (m.logoSvg) { fs.writeFileSync(path.join(outDir, 'logo_inline.svg'), m.logoSvg); logos.push({ file: 'logo_inline.svg', from: 'logo SVG from the page (reusable as is)', kind: 'svg-inline' }); }
    const candidates: [string, string][] = [];
    if (m.logoImg) candidates.push([m.logoImg, 'logo image']);
    const icon = links.filter((l) => /icon/i.test(attr(l, 'rel') ?? '')).sort((x, y) => Number(/apple-touch/i.test(attr(y, 'rel') ?? '')) - Number(/apple-touch/i.test(attr(x, 'rel') ?? '')))[0];
    const iu = icon && attr(icon, 'href') && abs(attr(icon, 'href')!, finalUrl); if (iu) candidates.push([iu, 'site icon']);
    const og = meta('og:image'); const ou = og && abs(og, finalUrl); if (ou) candidates.push([ou, 'social share image']);
    for (const [i, [u, from]] of candidates.entries()) {
      try {
        if (!/^https?:/i.test(u)) continue;
        const r = await fetch(u, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(12000) });
        if (!r.ok) continue;
        const type = r.headers.get('content-type') ?? '';
        const ext = /svg/.test(type) || /\.svg(\?|$)/i.test(u) ? '.svg' : /png/.test(type) ? '.png' : /jpe?g/.test(type) ? '.jpg' : /webp/.test(type) ? '.webp' : null;
        if (!ext) continue;
        const buf = Buffer.from(await r.arrayBuffer());
        if (buf.length > 8 * 1024 * 1024 || buf.length < 100) continue;
        const file = `logo_${String(i + 1).padStart(2, '0')}${ext}`;
        fs.writeFileSync(path.join(outDir, file), buf);
        logos.push({ file, from: `${from}: ${u}`, kind: ext === '.svg' ? 'svg' : 'image' });
      } catch { /* logo facultatif */ }
    }
    const title = decode((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '').replace(/\s+/g, ' ')).slice(0, 160);
    const brand: Brand = {
      url, finalUrl, title: title || undefined, siteName: meta('og:site_name'),
      description: (meta('description') ?? meta('og:description'))?.slice(0, 400), themeColor: meta('theme-color'),
      backgrounds: m.backgrounds, textColors: m.textColors, accentColors: m.accentColors, fontsUsed: m.fontsUsed, googleFonts,
      components: { heading: m.heading, body: m.body, button: m.button, card: m.card, input: m.input },
      cssColorVars: m.cssVars, logos, screenshots, pageText: m.pageText, capturedAt: new Date().toISOString(),
    };
    fs.writeFileSync(path.join(outDir, 'brand.json'), JSON.stringify(brand, null, 2));
    return brand;
  } finally {
    chrome.close();
  }
}
