import type { NextConfig } from 'next';

const config: NextConfig = {
  serverExternalPackages: ['ffmpeg-static', 'ffprobe-static', '@remotion/bundler', '@remotion/renderer'],
};
export default config;
