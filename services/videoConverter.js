import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile } from '@ffmpeg/util';

let ffmpeg = null;

export async function initFFmpeg(onProgress) {
  if (ffmpeg) return ffmpeg;
  ffmpeg = new FFmpeg();
  
  ffmpeg.on('progress', ({ progress, time }) => {
    if (onProgress) {
      onProgress(Math.round(progress * 100));
    }
  });

  await ffmpeg.load({
    coreURL: 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd/ffmpeg-core.js',
    wasmURL: 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd/ffmpeg-core.wasm',
  });
  
  return ffmpeg;
}

export async function convertVideo(file, format, quality, onProgress) {
  const ffmpegObj = await initFFmpeg(onProgress);
  const inputName = 'input_' + file.name;
  const outputName = 'output.' + format; // format: 'webm' or 'mp4'

  // Map quality 10-100 to ffmpeg CRF (Constant Rate Factor)
  // Higher quality (100) -> Lower CRF (good: 20-23)
  // Lower quality (10) -> Higher CRF (bad: 50)
  // Simple mapping:
  const targetCrf = Math.floor(51 - ((quality / 100) * 31)); // 100 -> 20, 10 -> 48

  await ffmpegObj.writeFile(inputName, await fetchFile(file));

  // Options
  let args = ['-i', inputName];
  if (format === 'webm') {
    args.push('-c:v', 'libvpx-vp9', '-crf', targetCrf.toString(), '-b:v', '0', '-c:a', 'libopus');
  } else if (format === 'gif') {
    args.push('-vf', 'scale=640:-1:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse', '-f', 'gif');
  } else {
    args.push('-c:v', 'libx264', '-crf', targetCrf.toString(), '-preset', 'ultrafast', '-c:a', 'aac');
  }
  args.push(outputName);

  await ffmpegObj.exec(args);

  const fileData = await ffmpegObj.readFile(outputName);
  const data = new Uint8Array(fileData);
  
  const blob = new Blob([data.buffer], { type: 'video/' + format });
  const url = URL.createObjectURL(blob);
  
  return { blob, url, size: blob.size };
}
