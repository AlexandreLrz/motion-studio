'use client';
import { useState } from 'react';
import type { Job } from '@/lib/types';

export const statusClass = (s: Job['status']) => (s === 'done' ? 'ok' : s === 'failed' ? 'err' : s === 'waiting' ? 'wait' : 'run');
export const claudeCommand = (j: Pick<Job, 'id' | 'title'> & { script?: Job['script'] }) =>
  j.script?.auto && !j.script.text ? `Write the script and create the motion design for job ${j.id} ("${j.title}")` : `Create the motion design for job ${j.id} ("${j.title}")`;


export function CopyCmd({ text }: { text: string }) {
  const [ok, setOk] = useState(false);
  return (
    <div className="cmd">
      <code>{text}</code>
      <button className="btn sm" onClick={() => { void navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1500); }}>{ok ? 'Copied' : 'Copy'}</button>
    </div>
  );
}
