// Worker détaché : transcription, lecture des cues, sound design, rendu.
//   tsx scripts/worker.ts <transcribe|cues|sound|render|mix|cover> <jobId> [json]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

process.env.MOTION_ROOT ||= path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const [cmd, id, rawArg] = process.argv.slice(2);
const arg = rawArg ? JSON.parse(rawArg) : {};

const { load, mutate, setStatus, fail, log } = await import('../lib/jobs');
const { buildCtx, toSentences } = await import('../lib/types');
const { jobPath } = await import('../lib/env');

async function cues(jobId: string) {
  const ctx = buildCtx(load(jobId));
  const mod = await import(pathToFileURL(jobPath(jobId, 'composition/Main.tsx')).href);
  const raw = typeof mod.cues === 'function' ? mod.cues(ctx) : mod.cues ?? [];
  let scenes: { id: string; from: number; to: number }[] = [];
  if (typeof mod.scenes === 'function') scenes = mod.scenes(ctx).map((s: { id: string; from: number; to: number }) => ({ id: s.id, from: s.from, to: s.to }));
  const shows = typeof mod.shows === 'function' ? mod.shows(ctx) : null;
  return { cues: raw, scenes, shows };
}

try {
  if (cmd === 'transcribe') {
    const { transcribe } = await import('../lib/eleven');
    const { elevenKey } = await import('../lib/env');
    const job = load(id);
    if (!elevenKey()) {
      // Sans clé ElevenLabs : pas de voix générée ni de transcription. Une voix importée est gardée, sans minutage des mots.
      if (job.script || !fs.existsSync(jobPath(id, job.voice.file))) throw new Error('An ElevenLabs key is needed to generate a voice from a script. Add it in Claude Desktop → Settings → Extensions → Motion Studio, or upload a voice file instead.');
      await mutate(id, (j) => { j.transcript = { text: '', words: [], sentences: [] }; });
      await setStatus(id, 'waiting', 'No ElevenLabs key: the voice is kept but not transcribed (animations follow the overall timing, no sound effects or music). Ready: ask Claude to start the creation.');
      process.exit(0);
    }
    const voiceFile = jobPath(id, job.voice.file);
    if (job.script?.auto && !job.script.text.trim()) throw new Error('The script has not been written yet: ask Claude to write it (write_script).');
    if (job.script && (arg.regenerate || !fs.existsSync(voiceFile))) {
      // Job sans fichier voix : le script est lu par une voix ElevenLabs, les timestamps viennent de la génération.
      const { speak } = await import('../lib/eleven');
      const { probe } = await import('../lib/ffmpeg');
      await setStatus(id, 'transcribing', `Generating the voice from the script (ElevenLabs${job.script.voiceName ? `, ${job.script.voiceName}` : ''})…`);
      const tmp = `${voiceFile}.new.mp3`;
      const t = await speak(job.script.text, tmp, { voiceId: job.script.voiceId, language: job.settings.language || undefined, stability: job.script.stability });
      const duration = Math.max((await probe(tmp)).duration, t.words[t.words.length - 1].end);
      fs.renameSync(tmp, voiceFile);
      await mutate(id, (j) => { j.voice.duration = duration; j.transcript = { text: t.text, language: j.settings.language, words: t.words, sentences: toSentences(t.words) }; });
      await setStatus(id, 'waiting', `Voice generated (${duration.toFixed(1)} s, ${t.words.length} words). Ready: ask Claude to start the creation.`);
    } else {
      await setStatus(id, 'transcribing', 'Word-by-word transcription of the voice (ElevenLabs Scribe)…');
      const t = await transcribe(voiceFile, job.settings.language || undefined);
      await mutate(id, (j) => { j.transcript = { text: t.text, language: t.language, words: t.words, sentences: toSentences(t.words) }; });
      await setStatus(id, 'waiting', `Transcription OK (${t.words.length} words). Ready: ask Claude to start the creation.`);
    }
  } else if (cmd === 'cues') {
    const r = await cues(id);
    process.stdout.write(`<<<CUES>>>${JSON.stringify(r)}<<<END>>>`);
  } else if (cmd === 'sound' || cmd === 'render') {
    const { buildSound } = await import('../lib/sound');
    const { renderVideo, renderCover } = await import('../lib/render');
    if (cmd === 'sound' || !arg.skipSound) {
      await setStatus(id, 'sound', 'Sound design synced to the animation events…');
      const { cues: list } = await cues(id);
      const r = await buildSound(id, list, arg);
      await log(id, `Sound design: ${r.sounds} sounds (${r.uniqueSounds} unique)${r.music ? ' + music' : ''}, ${r.lufs} LUFS${r.warnings.length ? ` — ${r.warnings.join(' ; ')}` : ''}`);
    }
    if (cmd === 'render') {
      await setStatus(id, 'rendering', 'Rendering video…', 0);
      let last = 0;
      const r = await renderVideo(id, (p) => { if (p - last > 0.02) { last = p; void mutate(id, (j) => { j.progress = Math.round(p * 1000) / 1000; }); } });
      // Cover générée avec chaque rendu (non bloquante si elle échoue).
      try {
        await setStatus(id, 'rendering', 'Cover…', 0.99);
        const c = await renderCover(id);
        await log(id, `Cover ready: ${c.file}${c.custom ? '' : ' (frame from the video: the composition does not draw a cover)'}`);
      } catch (e) { await log(id, `Cover failed: ${String((e as Error)?.message ?? e).slice(0, 300)}`); }
      await setStatus(id, 'done', `Video ready: ${r.file} (${r.duration.toFixed(1)} s, ${r.sizeMb} MB${r.lufs ? `, ${r.lufs} LUFS` : ''})`, 1);
    } else {
      await setStatus(id, 'creating', 'Sound design ready.');
    }
  } else if (cmd === 'cover') {
    const { renderCover } = await import('../lib/render');
    const c = await renderCover(id);
    await log(id, `Cover ready: ${c.file}`);
  } else if (cmd === 'mix') {
    // Table de mixage : remixage des sons déjà posés (+ export rapide si demandé).
    const { mixSound } = await import('../lib/sound');
    const { remuxWithMix } = await import('../lib/render');
    const prev = load(id).status;
    await setStatus(id, 'sound', 'Remixing with the mixer settings…');
    const m = await mixSound(id);
    if (arg.export) {
      await setStatus(id, 'rendering', 'Exporting the video with the new mix…', 0.5);
      const r = await remuxWithMix(id);
      await setStatus(id, 'done', `Video ready: ${r.file} (${r.duration.toFixed(1)} s, ${r.sizeMb} MB${r.lufs ? `, ${r.lufs} LUFS` : ''})`, 1);
    } else {
      await setStatus(id, prev === 'sound' || prev === 'rendering' ? 'done' : prev, `Mix updated (${m.lufs} LUFS). Export the video to apply it to the MP4.`);
    }
  } else {
    throw new Error(`Unknown command: ${cmd}`);
  }
  process.exit(0);
} catch (e) {
  console.error(e);
  if (cmd !== 'cues' && id) await fail(id, e);
  process.exit(1);
}
