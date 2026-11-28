// Serveur MCP (stdio) « motion-studio » : permet à Claude Code de lancer et réaliser la création
// d'un motion design pour un job créé dans l'app (ou directement depuis un fichier voix).
// Il travaille directement sur les fichiers (data/jobs) : l'app Next.js n'a pas besoin d'être lancée.
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

process.env.MOTION_ROOT ||= path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const { McpServer } = await import('@modelcontextprotocol/sdk/server/mcp.js');
const { StdioServerTransport } = await import('@modelcontextprotocol/sdk/server/stdio.js');
const { z } = await import('zod');
const jobs = await import('../lib/jobs');
const { buildCtx, FORMATS, PACE, STATUS_LABEL, styleLabel } = await import('../lib/types');
const { FONT_NAMES, DEFAULT_FONT } = await import('../lib/fonts');
const styles = await import('../lib/styles');
const { jobPath, ROOT, HOME, elevenKey } = await import('../lib/env');
const { probe } = await import('../lib/ffmpeg');
const { readCues } = await import('../lib/cues');
const { captureWebsite } = await import('../lib/website');
const { typecheck, stills, compositionFile, renderCover } = await import('../lib/render');
const { buildSound, defaultMusicPrompt, DEFAULT_SOUND_STYLE } = await import('../lib/sound');
const { downloadYoutubeStyle } = await import('../lib/youtube');

type Content = { type: 'text'; text: string } | { type: 'image'; data: string; mimeType: string };
const text = (o: unknown): { content: Content[] } => ({ content: [{ type: 'text', text: typeof o === 'string' ? o : JSON.stringify(o, null, 2) }] });
const image = (file: string): Content => ({ type: 'image', data: fs.readFileSync(file).toString('base64'), mimeType: file.endsWith('.png') ? 'image/png' : file.endsWith('.webp') ? 'image/webp' : 'image/jpeg' });

const desktop = await import('./desktop');
desktop.setupHome();
const server = new McpServer({ name: 'motion-studio', version: '1.0.0' }, {
  instructions: 'Motion Studio creates 100% motion-design videos (voice, music, sound effects) rendered locally. BEFORE creating or fixing any video, call get_guide once and follow it. To show the app to the user, call open_studio. The user prepares videos in the app, then asks you e.g. "Create the motion design for job <id>".',
});

function tool<S extends Record<string, import('zod').ZodType>>(name: string, description: string, shape: S, fn: (a: { [K in keyof S]: import('zod').infer<S[K]> }) => Promise<{ content: Content[] }>) {
  (server.registerTool as unknown as (n: string, c: unknown, h: (a: unknown) => Promise<unknown>) => void)(name, { description, inputSchema: shape }, async (a: unknown) => {
    try {
      return await fn(a as never);
    } catch (e) {
      return { ...text(`Erreur : ${(e as Error)?.message ?? e}`), isError: true };
    }
  });
}

const IMAGES_RULE = 'Images de marque (captures d’app, design system, charte) : REPRENDS fidèlement leur langage visuel — couleurs hex exactes (palette fournie), typographie (graisse, casse, interlignage), arrondis, ombres, bordures, espacements, composants (boutons, cartes, champs, puces), style d’icônes et d’illustrations. La vidéo doit sembler faite par l’équipe de cette marque. Tu peux recréer en vectoriel ses écrans et composants pour les animer. Seule l’animation reste à inventer. Voir le skill, section Images de marque.';

const summary = (j: ReturnType<typeof jobs.load>) => ({
  id: j.id, title: j.title, status: j.status, statusLabel: STATUS_LABEL[j.status], message: j.statusMessage, progress: j.progress, error: j.error,
  format: j.settings.format, duration: Math.round(j.voice.duration * 10) / 10, style: j.settings.style.type === 'custom' ? 'vidéo personnalisée' : styleLabel(j.settings.style),
  font: j.settings.font, pace: j.settings.pace, subtitles: j.settings.subtitles, music: j.settings.music, sfx: j.settings.sfx !== false, createdAt: j.createdAt,
  lastRender: j.renders[0]?.file ? jobPath(j.id, j.renders[0].file) : undefined,
});

tool('list_jobs', 'Liste les jobs de motion design (les plus récents d’abord). status="waiting" = prêts à être créés.', { status: z.string().optional() }, async ({ status }) =>
  text(jobs.list().filter((j) => !status || j.status === status).map(summary)));

tool('get_job', 'Tout ce qu’il faut pour créer le motion design d’un job : réglages, contexte vidéo (fps, taille, durée en frames, zone utile), phrases horodatées (s et frames), consignes, style, chemin de la composition à écrire. words=true ajoute chaque mot horodaté.', { jobId: z.string(), words: z.boolean().optional() }, async ({ jobId, words }) => {
  const j = jobs.load(jobId);
  const ctx = buildCtx(j);
  const ref = styles.referenceVideos(j);
  const fps = ctx.fps;
  return text({
    ...summary(j),
    notes: j.settings.notes || null,
    noElevenLabsKey: !elevenKey()
      ? 'No ElevenLabs key: NO sound effects or music will be generated (build_sound only keeps the voice), and the voice has NO word timings (transcript empty). Time the animation from the total duration (video.durationInFrames) with an even, energetic rhythm; do not use t.word / t.sentence. Still export cues (harmless). Tell the user they can add a key in Claude Desktop → Settings → Extensions → Motion Studio to get sounds.'
      : undefined,
    scriptToWrite: j.script?.auto && !j.script.text.trim()
      ? { targetSeconds: j.script.auto.targetSeconds, targetWords: Math.round(j.script.auto.targetSeconds * (j.settings.language === 'fr' ? 2.6 : 2.5)), language: j.settings.language || 'en (langue des consignes si autre)', voice: j.script.voiceName ?? j.script.voiceId ?? 'voix par défaut', rule: 'Aucune voix encore : ÉCRIS LE SCRIPT d’abord (skill, section 0 « Script écrit par Claude »), puis write_script, puis wait_job. Sources : notes, sketches, style (site web : websiteBrand.pageText/title/description via view_style ; images de marque), format, pace. Les notes peuvent être vides : le site ou les images suffisent.' }
      : undefined,
    sketches: j.settings.sketches?.length
      ? { count: j.settings.sketches.length, frames: j.settings.sketches.map((s, i) => ({ frame: i + 1, path: jobPath(j.id, s.file), note: s.note ?? null })), rule: 'Storyboard de l’utilisateur : à SUIVRE (view_sketches). Voir le skill, section Croquis.' }
      : null,
    language: j.transcript?.language,
    paceHint: PACE[j.settings.pace].hint,
    video: { width: ctx.width, height: ctx.height, fps, durationInFrames: ctx.durationInFrames, duration: ctx.duration, safeArea: ctx.safe, paceFactor: ctx.paceFactor },
    style: { label: ref.label, styleName: ref.styleName, videos: ref.files, images: ref.images, website: ref.source ?? null, brand: ref.brand ?? null, notes: ref.notes ?? null, ...(ref.images.length ? { rule: IMAGES_RULE } : {}) },
    compositionFile: compositionFile(jobId),
    compositionExists: fs.existsSync(compositionFile(jobId)),
    kit: path.join(ROOT, 'remotion/kit/index.tsx'),
    transcript: j.transcript
      ? {
          text: j.transcript.text,
          sentences: j.transcript.sentences.map((s, i) => ({ i, text: s.text, start: s.start, end: s.end, fromFrame: Math.round(s.start * fps), toFrame: Math.round(s.end * fps) })),
          words: words ? j.transcript.words.map((w) => ({ t: w.text, s: w.start, e: w.end, f: Math.round(w.start * fps) })) : `${j.transcript.words.length} mots (words=true pour le détail)`,
        }
      : 'Pas encore transcrit (transcribe)',
    script: j.script ? { voiceId: j.script.voiceId ?? null, voiceName: j.script.voiceName ?? null, text: j.script.text || null, writtenByClaude: !!j.script.auto } : null,
    sound: j.sound ? { builtAt: j.sound.builtAt, count: j.sound.sounds.length, lufs: j.sound.lufs, warnings: j.sound.warnings } : null,
    musicPrompt: j.settings.music ? j.musicPrompt ?? `(défaut) ${defaultMusicPrompt(j)}` : 'musique désactivée',
    renders: j.renders.map((r) => ({ ...r, path: jobPath(j.id, r.file) })),
    logs: j.logs.slice(-8),
  });
});

tool(
  'create_job',
  'Crée un job (sans passer par l’interface) à partir d’un fichier voix local (voicePath → transcription) ou, sans voix, d’un script (script → voix générée par ElevenLabs, mots horodatés).',
  {
    voicePath: z.string().optional().describe('Fichier voix local'),
    script: z.string().optional().describe('Texte à faire lire par une voix ElevenLabs (à la place de voicePath)'),
    autoScriptSeconds: z.number().min(8).max(180).optional().describe('Sans voix ni script : Claude écrira lui-même le script (durée visée en secondes) à partir de notes (obligatoires), croquis et style ; puis write_script'),
    voiceId: z.string().optional().describe('Voix ElevenLabs pour le script (list_voices ; défaut : ELEVENLABS_VOICE_ID ou voix par défaut)'),
    format: z.enum(['short', 'long']), title: z.string().optional(),
    style: z.string().optional().describe('Nom d’un style de la bibliothèque (list_styles), ou "none" pour aucun style (direction artistique tirée des consignes seulement)'),
    customStyleVideo: z.string().optional().describe('Chemin d’une vidéo d’exemple (à la place de style)'),
    youtubeStyleUrl: z.string().optional().describe('Lien d’une vidéo YouTube servant de style (téléchargée avec yt-dlp, à la place de style)'),
    websiteStyleUrl: z.string().optional().describe('Site web dont le branding est repris (captures + couleurs, polices, composants et logo mesurés), à la place de style'),
    styleImages: z.array(z.string()).max(12).optional().describe('Images de marque (captures d’app, design system, charte ; PNG/JPEG/WebP) dont le thème visuel est repris fidèlement (à la place de style)'),
    sketches: z.array(z.object({ path: z.string(), note: z.string().optional() })).max(12).optional().describe('Croquis de storyboard (images PNG/JPEG/WebP), dans l’ordre de la vidéo, avec une note par case'),
    font: z.string().optional(), subtitles: z.boolean().default(false), music: z.boolean().default(true), sfx: z.boolean().default(true).describe('Bruitages synchronisés aux animations'), pace: z.enum(['slow', 'normal', 'fast']).default('normal'),
    notes: z.string().optional(), language: z.string().optional(),
  },
  async (a) => {
    const script = a.script?.trim();
    const auto = !a.voicePath && !script && a.autoScriptSeconds ? { targetSeconds: Math.round(a.autoScriptSeconds) } : undefined;
    if (auto && (a.notes?.trim().length ?? 0) < 20 && !a.websiteStyleUrl && !a.styleImages?.length && !a.sketches?.length) throw new Error('autoScriptSeconds needs a source: notes, websiteStyleUrl, styleImages or sketches.');
    if (!a.voicePath && !script && !auto) throw new Error('Give voicePath (voice file), script (text read by an ElevenLabs voice), or autoScriptSeconds (Claude writes the script).');
    if (a.voicePath && !fs.existsSync(a.voicePath)) throw new Error(`File not found: ${a.voicePath}`);
    if (a.voiceId && !/^[\w-]+$/.test(a.voiceId)) throw new Error('Invalid voiceId (list_voices).');
    if (a.font && !FONT_NAMES.includes(a.font)) throw new Error(`Font not available. Royalty-free fonts: ${FONT_NAMES.join(', ')}`);
    const lib = styles.listStyles();
    for (const s of a.sketches ?? []) { if (!fs.existsSync(s.path) || !/\.(png|jpe?g|webp)$/i.test(s.path)) throw new Error(`Sketch not found or not an image: ${s.path}`); }
    for (const f of a.styleImages ?? []) { if (!fs.existsSync(f) || !/\.(png|jpe?g|webp)$/i.test(f)) throw new Error(`Style image not found or not an image: ${f}`); }
    if (!a.websiteStyleUrl && !a.styleImages?.length && !a.customStyleVideo && !a.youtubeStyleUrl && a.style !== 'none' && !(a.style ? lib.find((s) => s.name === a.style) : lib[0])) throw new Error(`Style not found. Styles: ${lib.map((s) => s.name).join(', ') || '(none: drop videos into styles/<name>/)'}`);
    const id = jobs.newId();
    const ext = a.voicePath ? path.extname(a.voicePath) || '.mp3' : '.mp3';
    const dur = a.voicePath ? (await probe(a.voicePath)).duration : 0;
    const f = FORMATS[a.format];
    let yt: { title: string } | undefined;
    if (a.youtubeStyleUrl) yt = await downloadYoutubeStyle(a.youtubeStyleUrl, jobPath(id, 'reference/youtube.mp4'));
    const web = a.websiteStyleUrl ? await captureWebsite(a.websiteStyleUrl, jobPath(id, 'reference')) : undefined;
    const styleImageFiles = (a.styleImages ?? []).map((f, i) => {
      const rel = `reference/image_${String(i + 1).padStart(2, '0')}${path.extname(f).toLowerCase().replace('.jpeg', '.jpg')}`;
      fs.mkdirSync(path.dirname(jobPath(id, rel)), { recursive: true });
      fs.copyFileSync(f, jobPath(id, rel));
      return rel;
    });
    const sketches = (a.sketches ?? []).map((s, i) => {
      const rel = `sketches/sketch_${String(i + 1).padStart(2, '0')}${path.extname(s.path).toLowerCase().replace('.jpeg', '.jpg')}`;
      fs.mkdirSync(path.dirname(jobPath(id, rel)), { recursive: true });
      fs.copyFileSync(s.path, jobPath(id, rel));
      return { file: rel, note: s.note?.trim() || undefined };
    });
    const job = jobs.create({
      id, title: a.title || (a.voicePath ? path.basename(a.voicePath, ext) : (script || a.notes || 'Video').replace(/\[[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 48)),
      voice: { file: `voice${ext}`, duration: dur, originalName: a.voicePath ? path.basename(a.voicePath) : 'Generated voice' },
      script: a.voicePath ? undefined : { text: script ?? '', voiceId: a.voiceId, auto },
      settings: {
        format: a.format, width: f.width, height: f.height, fps: f.fps, font: a.font || DEFAULT_FONT, subtitles: a.subtitles, music: a.music, sfx: a.sfx, pace: a.pace, notes: a.notes, language: a.language, sketches: sketches.length ? sketches : undefined,
        style: web ? { type: 'images', files: [...web.screenshots, ...web.logos.filter((l) => l.kind === 'image').map((l) => l.file)].map((f) => `reference/${f}`), source: web.finalUrl ?? web.url, brandFile: 'reference/brand.json' } : a.styleImages?.length ? { type: 'images', files: styleImageFiles } : yt ? { type: 'custom', files: ['reference/youtube.mp4'], source: a.youtubeStyleUrl, sourceTitle: yt.title } : a.customStyleVideo ? { type: 'custom', files: [`reference/${path.basename(a.customStyleVideo)}`] } : a.style === 'none' ? { type: 'none' } : { type: 'library', name: a.style ?? lib[0].name },
      },
    });
    if (a.voicePath) fs.copyFileSync(a.voicePath, jobPath(id, `voice${ext}`));
    if (a.customStyleVideo) fs.copyFileSync(a.customStyleVideo, jobPath(id, `reference/${path.basename(a.customStyleVideo)}`));
    if (auto) {
      await jobs.setStatus(id, 'waiting', `Ready: ask Claude to write the script (~${auto.targetSeconds} s) and create the motion design.`);
      return text({ created: summary(jobs.load(id)), next: 'Écris le script (get_job → scriptToWrite), puis write_script.' });
    }
    jobs.spawnWorker('transcribe', id);
    return text({ created: summary(job), next: a.voicePath ? 'Transcription en cours : wait_job puis get_job.' : 'Génération de la voix en cours : wait_job puis get_job.' });
  },
);

tool(
  'write_script',
  'Job « script écrit par Claude » (get_job → scriptToWrite) : enregistre le script rédigé (texte exact lu par la voix ElevenLabs, balises d’émotion eleven_v4 autorisées comme [excited]) et lance la génération de la voix. Ensuite : wait_job puis get_job words=true. Peut aussi réécrire le script tant que la composition n’est pas faite.',
  { jobId: z.string(), script: z.string().min(10).max(10000), title: z.string().max(80).optional().describe('Titre court du job (sinon inchangé)') },
  async ({ jobId, script, title }) => {
    const j = jobs.load(jobId);
    if (!j.script) throw new Error('This job uses an uploaded voice file: there is no script to write.');
    await jobs.mutate(jobId, (x) => {
      x.script!.text = script.trim();
      if (x.script!.auto) x.script!.auto.writtenAt = new Date().toISOString();
      if (title?.trim()) x.title = title.trim();
      x.transcript = undefined;
      x.voice.duration = 0;
    });
    const voice = jobPath(jobId, j.voice.file);
    if (fs.existsSync(voice)) fs.rmSync(voice);
    await jobs.log(jobId, `Script written by Claude (${script.trim().split(/\s+/).length} words)`);
    await jobs.setStatus(jobId, 'transcribing', 'Script written by Claude. Generating the voice…');
    jobs.spawnWorker('transcribe', jobId);
    return text({ ok: true, words: script.trim().split(/\s+/).length, next: 'Voix en cours de génération : wait_job, puis get_job words=true et suis le skill normalement.' });
  },
);

tool('transcribe', 'Relance la transcription mot à mot de la voix d’un job. Job créé depuis un script : regenerateVoice=true régénère la voix ElevenLabs (script et/ou voiceId pour les changer) — la durée change, la composition est à recaler.', { jobId: z.string(), regenerateVoice: z.boolean().optional(), script: z.string().optional(), voiceId: z.string().optional(), stability: z.number().min(0).max(1).optional().describe('Expressivité de la voix : 0 = très expressive (enthousiaste, variée), 0.5 = naturelle (défaut), 1 = régulière') }, async ({ jobId, regenerateVoice, script, voiceId, stability }) => {
  const j = jobs.load(jobId);
  const regen = !!(regenerateVoice || script || voiceId || stability != null);
  if (regen && !j.script) throw new Error('This job uses an uploaded voice file: there is no script to regenerate.');
  if (voiceId && !/^[\w-]+$/.test(voiceId)) throw new Error('Invalid voiceId (list_voices).');
  if (script?.trim() || voiceId || stability != null) await jobs.mutate(jobId, (x) => { if (stability != null) x.script!.stability = stability; if (script?.trim()) x.script!.text = script.trim(); if (voiceId) { x.script!.voiceId = voiceId; x.script!.voiceName = undefined; } });
  jobs.spawnWorker('transcribe', jobId, regen ? [JSON.stringify({ regenerate: true })] : []);
  return text(regen ? 'Génération de la voix lancée (wait_job).' : 'Transcription lancée (wait_job).');
});

tool('view_sketches', 'Montre les croquis de storyboard du job (une image par case, dans l’ordre) avec la note de l’utilisateur pour chaque case. Ce sont des CONSIGNES À SUIVRE (mise en page, éléments, mouvements), pas une référence de style.', { jobId: z.string() }, async ({ jobId }) => {
  const j = jobs.load(jobId);
  const list = j.settings.sketches ?? [];
  if (!list.length) return text('Ce job n’a pas de croquis.');
  const content: Content[] = [{ type: 'text', text: `${list.length} croquis, dans l’ordre de la vidéo. Flèches = mouvements, numéros = ordre d’apparition, note = moment (mots de la voix) et intention.` }];
  list.forEach((s, i) => {
    content.push({ type: 'text', text: `Case ${i + 1}${s.note ? ` — note : ${s.note}` : ' — (pas de note)'}` });
    content.push(image(jobPath(jobId, s.file)));
  });
  return { content };
});

tool('list_voices', 'Voix ElevenLabs disponibles pour un job créé depuis un script (create_job avec script + voiceId).', {}, async () => {
  const { listVoices, defaultVoiceId } = await import('../lib/eleven');
  return text({ defaultVoiceId: defaultVoiceId(), voices: await listVoices() });
});

tool('list_styles', 'Styles de la bibliothèque (dossiers de styles/ avec leurs vidéos d’exemple) et fiche de style si déjà analysée.', {}, async () =>
  text({ folder: path.join(ROOT, 'styles'), styles: styles.listStyles().map((s) => ({ name: s.name, videos: s.videos, images: s.images, analyzed: !!s.notes })) }));

tool(
  'view_style',
  'Regarde les références de style d’un job (jobId) ou de la bibliothèque (styleName). VIDÉOS → planche de frames ; RÈGLE : thème seulement (palette, ambiance, matières, énergie), le motion design ne doit jamais refaire ni ressembler à celui de la vidéo. IMAGES DE MARQUE (captures d’app, design system) → les images elles-mêmes + palette hex mesurée ; RÈGLE INVERSE : reprends fidèlement leur langage visuel (couleurs, typo, arrondis, ombres, composants, icônes).',
  { jobId: z.string().optional(), styleName: z.string().optional(), video: z.number().int().optional().describe('index de la vidéo (défaut : toutes)'), image: z.number().int().optional().describe('index de l’image de marque (défaut : les 8 premières)'), count: z.number().int().min(4).max(30).optional(), times: z.array(z.number()).optional() },
  async ({ jobId, styleName, video, image: imageIndex, count, times }) => {
    let files: string[];
    let imgs: string[];
    let notes: string | undefined;
    let cache: string;
    let brandFile: string | undefined;
    if (jobId) {
      const r = styles.referenceVideos(jobs.load(jobId));
      brandFile = r.brand;
      if (!r.files.length && !r.images.length) return text({ style: 'none', message: 'Ce job n’a aucun style : invente la direction artistique à partir des consignes (notes) — marque, couleurs, police, ambiance.' });
      files = r.files; imgs = r.images; notes = r.notes;
      cache = r.styleName ? path.join(styles.styleDir(r.styleName), '.cache') : jobPath(jobId, 'reference/.cache');
    } else if (styleName) {
      const s = styles.listStyles().find((x) => x.name === styleName);
      if (!s) throw new Error('Style not found');
      const bf = path.join(styles.styleDir(s.name), 'brand.json'); if (fs.existsSync(bf)) brandFile = bf;
      files = s.videos.map((v) => path.join(styles.styleDir(s.name), v)); imgs = s.images.map((v) => path.join(styles.styleDir(s.name), v)); notes = s.notes; cache = path.join(styles.styleDir(s.name), '.cache');
    } else throw new Error('jobId or styleName required');
    const content: Content[] = [];
    const out: Record<string, unknown> = { savedNotes: notes ?? null };
    if (files.length && imageIndex == null) {
      const sel = video != null ? [files[video]].filter(Boolean) : files.slice(0, 4);
      const info: unknown[] = [];
      for (const f of sel) {
        const a = await styles.analyzeReference(f, cache, { n: count ?? 16, times });
        info.push({ video: path.basename(f), duration: a.duration, size: `${a.width}x${a.height}`, hasAudio: a.hasAudio, cuts: a.cuts.slice(0, 60), avgShotSeconds: a.avgShot, frameTimes: a.times.map((t) => Math.round(t * 100) / 100) });
        content.push(image(a.sheet));
      }
      out.videos = info;
      out.videoRule = 'Vidéos : THÈME seulement, ne jamais refaire leurs animations, mises en page ni transitions.';
      if (files.length > sel.length) out.moreVideos = `${files.length - sel.length} autre(s) vidéo(s) : video=<index>`;
    }
    if (imgs.length && video == null) {
      const sel = imageIndex != null ? [imgs[imageIndex]].filter(Boolean) : imgs.slice(0, 8);
      if (brandFile) {
        const b = JSON.parse(fs.readFileSync(brandFile, 'utf8'));
        const dir = path.dirname(brandFile);
        out.websiteBrand = { ...b, logos: (b.logos ?? []).map((l: { file: string }) => ({ ...l, path: path.join(dir, l.file) })), screenshots: undefined, rule: 'Branding MESURÉ sur le site (styles calculés) : utilise ces valeurs exactes (fonds, textes, accents, rayons, ombres, tailles et graisses de titres, espacement des lettres). Le logo SVG (kind svg-inline/svg) peut être intégré tel quel dans la composition (lis le fichier).' };
      }
      out.brandImages = { count: imgs.length, shown: sel.map((f) => path.basename(f)), palette: await styles.imagePalette(imgs), rule: IMAGES_RULE };
      if (imgs.length > sel.length) out.moreImages = `${imgs.length - sel.length} autre(s) image(s) : image=<index>`;
      for (const f of sel) {
        content.push({ type: 'text', text: `Image ${imgs.indexOf(f)} : ${path.basename(f)}` });
        content.push(image(await styles.previewImage(f, cache)));
      }
    }
    return { content: [{ type: 'text', text: JSON.stringify(out, null, 2) }, ...content] };
  },
);

tool('save_style_notes', 'Enregistre la fiche de THÈME d’un style (markdown : palette hex, ambiance, matières, famille graphique, densité, énergie, univers sonore) dans styles/<nom>/style.md, réutilisée aux prochains jobs. N’y décris aucune animation, mise en page ou transition précise de la référence.', { styleName: z.string(), notes: z.string() }, async ({ styleName, notes }) => {
  styles.saveStyleNotes(styleName, notes);
  return text(`Fiche enregistrée : ${path.join(styles.styleDir(styleName), 'style.md')}`);
});

tool('set_outro', 'Ajoute une fin muette de N secondes après la voix (ex. animation « abonne-toi » sans voix, logo de fin). La musique continue dessous. 0 = aucune. Recalcule durationInFrames : relis get_job ensuite.', { jobId: z.string(), seconds: z.number().min(0).max(10) }, async ({ jobId, seconds }) => {
  await jobs.mutate(jobId, (j) => { j.settings.outro = seconds || undefined; });
  const ctx = buildCtx(jobs.load(jobId));
  return text({ outro: seconds, durationInFrames: ctx.durationInFrames, duration: ctx.duration, voiceEndsAtFrame: Math.round((ctx.duration - 0.6 - seconds) * ctx.fps) });
});

tool('set_progress', 'Affiche dans l’app où en est la création (passe le job en « Création du motion design »).', { jobId: z.string(), message: z.string() }, async ({ jobId, message }) => {
  await jobs.setStatus(jobId, 'creating', message);
  return text('ok');
});

tool('check_composition', 'Vérifie la composition (TypeScript strict) et lit ses scènes et ses cues sonores. À appeler après chaque écriture/modif de Main.tsx.', { jobId: z.string() }, async ({ jobId }) => {
  const j = jobs.load(jobId);
  const ctx = buildCtx(j);
  if (!fs.existsSync(compositionFile(jobId))) throw new Error(`Write ${compositionFile(jobId)} first`);
  const tc = await typecheck(jobId);
  if (!tc.ok) return text({ ok: false, typescript: tc.output });
  const { cues, scenes, shows } = await readCues(jobId);
  const issues: string[] = [];
  if (!cues.length) issues.push('Aucun cue : la vidéo n’aura aucun bruitage. Déclare les événements visuels nets (export const cues = video.cues).');
  const sorted = [...scenes].sort((a, b) => a.from - b.from);
  let cursor = 0;
  for (const s of sorted) { if (s.from - cursor > 2) issues.push(`Trou sans scène de la frame ${cursor} à ${s.from} (${((s.from - cursor) / ctx.fps).toFixed(2)} s)`); cursor = Math.max(cursor, s.to); }
  if (sorted.length && ctx.durationInFrames - cursor > 2) issues.push(`Fin non couverte : frames ${cursor} → ${ctx.durationInFrames}`);
  if (!scenes.length) issues.push('Ajoute `export const scenes = video.scenes;` pour que la couverture soit vérifiée.');
  for (const c of cues) if (!c.label || c.label.length < 6) issues.push(`Cue à la frame ${c.at} sans description précise`);
  // Rien ne s'affiche pour 0,1 s : chaque élément déclaré doit rester lisible au moins minShow (0,9 s au rythme normal).
  const minFrames = Math.max(1, Math.round((0.9 * ctx.fps) / ctx.paceFactor));
  if (!shows) issues.push('Déclare les éléments affichés (`shows` dans chaque scène + `export const shows = video.shows;`) : chaque texte/objet doit rester visible au moins ' + (minFrames / ctx.fps).toFixed(2) + ' s.');
  else for (const s of shows) if (s.to - s.from < minFrames) issues.push(`« ${s.label} » n’est visible que ${((s.to - s.from) / ctx.fps).toFixed(2)} s (frames ${s.from}→${s.to}) : minimum ${(minFrames / ctx.fps).toFixed(2)} s. Garde-le plus longtemps (keepFor) ou ne l’affiche pas.`);
  const byKind: Record<string, number> = {};
  cues.forEach((c) => (byKind[c.kind] = (byKind[c.kind] ?? 0) + 1));
  const perMin = (cues.length / ctx.duration) * 60;
  return text({
    ok: true, scenes: sorted.map((s) => ({ ...s, seconds: `${(s.from / ctx.fps).toFixed(2)}–${(s.to / ctx.fps).toFixed(2)}` })),
    cues: cues.map((c) => ({ t: Math.round((c.at / ctx.fps) * 100) / 100, frame: c.at, dur: c.dur, kind: c.kind, label: c.label, group: c.group, scene: c.scene })),
    cueStats: { total: cues.length, perMinute: Math.round(perMin), byKind },
    shows: shows?.map((s) => ({ label: s.label, seconds: `${(s.from / ctx.fps).toFixed(2)}–${(s.to / ctx.fps).toFixed(2)}`, duree: Math.round(((s.to - s.from) / ctx.fps) * 100) / 100, scene: s.scene })),
    issues,
  });
});

tool('render_cover', 'Rend la cover (miniature) du job : composant `cover` de defineVideo (sinon image de la vidéo à 40 %). Écrit cover.png + cover.jpg dans le job et renvoie l’image. Regarde-la : titre lisible en petit, sujet clair, rien dans les bords.', { jobId: z.string() }, async ({ jobId }) => {
  const r = await renderCover(jobId);
  return { content: [{ type: 'text', text: JSON.stringify({ png: r.png, jpg: r.jpgPath, custom: r.custom }) }, image(r.jpgPath)] };
});

tool('render_stills', 'Rend des images fixes de la composition aux temps donnés (s) et renvoie une planche. Regarde-la : lisibilité, débordements, zone des sous-titres, cohérence avec le style.', { jobId: z.string(), times: z.array(z.number()).max(20).optional(), scale: z.number().min(0.2).max(1).optional() }, async ({ jobId, times, scale }) => {
  const r = await stills(jobId, times ?? [], scale ?? 0.5);
  return { content: [{ type: 'text', text: JSON.stringify({ times: r.times.map((t) => Math.round(t * 100) / 100), dir: r.dir }) }, image(r.sheet)] };
});

tool('build_sound', 'Génère le sound design à partir des cues (un son par événement, au frame près) + la musique si activée, puis mixe à -14 LUFS. soundStyle = palette sonore commune (anglais) cohérente avec le style visuel ; musicPrompt = prompt de musique (anglais). Par défaut, reprend un son proche déjà présent dans la bibliothèque (même type, description voisine) au lieu d’en générer un : vérifie `reusedFromLibrary` et mets `fresh: true` sur un cue dont le son repris ne convient pas. reuseLibrary=false pour tout générer.', { jobId: z.string(), soundStyle: z.string().optional(), musicPrompt: z.string().optional(), regenerateMusic: z.boolean().optional(), reuseLibrary: z.boolean().optional() }, async ({ jobId, soundStyle, musicPrompt, regenerateMusic, reuseLibrary }) => {
  await jobs.setStatus(jobId, 'sound', 'Sound design calé sur les événements de l’animation…');
  const { cues } = await readCues(jobId);
  const r = await buildSound(jobId, cues, { soundStyle: soundStyle ?? DEFAULT_SOUND_STYLE, musicPrompt, regenerateMusic, reuseLibrary });
  await jobs.setStatus(jobId, 'creating', `Sound design ready: ${r.sounds} sounds${r.music ? ' + music' : ''}, ${r.lufs} LUFS`);
  return text({ ...r, mix: jobPath(jobId, 'audio/mix.wav') });
});

tool('render_video', 'Lance le rendu final en arrière-plan (processus détaché). Reconstruit le sound design sauf skipSound=true (si build_sound vient d’être fait). Suivre avec wait_job.', { jobId: z.string(), skipSound: z.boolean().optional(), soundStyle: z.string().optional(), musicPrompt: z.string().optional() }, async ({ jobId, skipSound, soundStyle, musicPrompt }) => {
  jobs.load(jobId);
  const tc = await typecheck(jobId);
  if (!tc.ok) throw new Error(`The composition does not compile:\n${tc.output}`);
  await jobs.setStatus(jobId, skipSound ? 'rendering' : 'sound', 'Render started…', 0);
  jobs.spawnWorker('render', jobId, [JSON.stringify({ skipSound: !!skipSound && fs.existsSync(jobPath(jobId, 'audio/mix.wav')), soundStyle, musicPrompt })]);
  return text('Rendu lancé en arrière-plan. wait_job pour suivre.');
});

tool('wait_job', 'Attend (≤ 4 min) que le job sorte de transcribing/sound/rendering, puis renvoie son état.', { jobId: z.string() }, async ({ jobId }) => {
  const t0 = Date.now();
  for (;;) {
    const j = jobs.load(jobId);
    const busy = ['transcribing', 'rendering', 'sound'].includes(j.status);
    if (!busy) return text(summary(j));
    if (Date.now() - t0 > 240_000) return text({ ...summary(j), note: 'Toujours en cours : rappeler wait_job.' });
    await new Promise((r) => setTimeout(r, 2500));
  }
});

tool('get_guide', 'Le guide complet pour créer ou corriger un motion design (à lire AVANT de travailler sur un job) : méthode, règles de qualité, kit d’animation, sound design.', {}, async () => text(desktop.guide()));

tool('open_studio', 'Ouvre l’interface Motion Studio dans le navigateur de l’utilisateur (création des vidéos, lecture, téléchargement, éditeur de son). La démarre si besoin.', {}, async () => {
  const r = await desktop.startStudio();
  if (r.error) throw new Error(r.error);
  desktop.openInBrowser(r.url);
  return text({ url: r.url, note: 'Opened in the browser. Videos are stored in ' + (HOME || ROOT) });
});

tool('list_files', 'Liste les fichiers lisibles : remotion (kit), examples, styles, jobs/<id> (dossier d’un job).', { dir: z.string().describe('ex. "remotion", "examples", "jobs/<jobId>/composition"') }, async ({ dir }) => {
  if (dir.split('\\').join('/').replace(/\/+$/, '') === 'jobs') throw new Error('Use list_jobs to see the jobs.');
  const abs = desktop.resolveReadable(dir);
  if (!fs.existsSync(abs) || !fs.statSync(abs).isDirectory()) throw new Error(`Not a folder: ${dir}`);
  return text(desktop.listDir(abs));
});

tool('read_file', 'Lit un fichier texte : remotion/kit/index.tsx (le kit), examples/*.tsx (compositions de référence), lib/types.ts, styles/<nom>/style.md, jobs/<id>/composition/Main.tsx… offset/limit en lignes pour les gros fichiers.', { path: z.string(), offset: z.number().int().min(1).optional(), limit: z.number().int().min(1).max(4000).optional() }, async ({ path: p, offset, limit }) => {
  const abs = desktop.resolveReadable(p);
  if (!fs.existsSync(abs) || fs.statSync(abs).isDirectory()) throw new Error(`File not found: ${p}`);
  if (fs.statSync(abs).size > 2_000_000) throw new Error('File too large to read.');
  const lines = fs.readFileSync(abs, 'utf8').split('\n');
  const from = (offset ?? 1) - 1, to = Math.min(lines.length, from + (limit ?? 2000));
  return text(lines.slice(from, to).map((l, i) => `${String(from + i + 1).padStart(5)}  ${l}`).join('\n') + (to < lines.length ? `\n… ${lines.length - to} more lines (offset=${to + 1})` : ''));
});

tool('write_file', 'Écrit (remplace) un fichier de la composition d’un job : file = "Main.tsx" ou un fichier annexe (ex. "parts.tsx") dans jobs/<id>/composition.', { jobId: z.string(), file: z.string(), content: z.string() }, async ({ jobId, file, content }) => {
  const abs = desktop.compositionPath(jobId, file);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content);
  return text({ written: `jobs/${jobId}/composition/${file}`, lines: content.split('\n').length, next: 'check_composition' });
});

tool('edit_file', 'Remplace un passage exact dans un fichier de la composition d’un job (old_string doit être unique, ou replace_all).', { jobId: z.string(), file: z.string(), old_string: z.string(), new_string: z.string(), replace_all: z.boolean().optional() }, async ({ jobId, file, old_string, new_string, replace_all }) => {
  const abs = desktop.compositionPath(jobId, file);
  if (!fs.existsSync(abs)) throw new Error(`File not found: ${file}`);
  const src = fs.readFileSync(abs, 'utf8');
  const n = src.split(old_string).length - 1;
  if (n === 0) throw new Error('old_string not found (copy it exactly from read_file, without the line numbers).');
  if (n > 1 && !replace_all) throw new Error(`old_string found ${n} times: make it unique or set replace_all.`);
  fs.writeFileSync(abs, replace_all ? src.split(old_string).join(new_string) : src.replace(old_string, () => new_string));
  return text({ edited: `jobs/${jobId}/composition/${file}`, replacements: replace_all ? n : 1 });
});

// Interface lancée après quelques secondes : Claude Desktop démarre puis referme des copies de test du serveur.
if (HOME) setTimeout(() => { void desktop.startStudio(); }, 4000).unref();

await server.connect(new StdioServerTransport());
