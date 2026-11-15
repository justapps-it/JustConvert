// Image → ASCII art.
import type { ConvertRequest, FileData } from '../core/types';
import { decodeToCanvas } from './image-decode';
import { num, rename, textFile } from './util';

const RAMP = '@%#*+=-:. ';

export async function convert({ file, from, options }: ConvertRequest): Promise<FileData[]> {
  const cols = num(options.columns, 100);
  // Characters are about twice as tall as they are wide.
  const canvas = await decodeToCanvas(file, from, (w, h) => [cols, Math.max(1, Math.round((h / w) * cols * 0.5))]);
  const { data, width, height } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
  const lines: string[] = [];
  for (let y = 0; y < height; y++) {
    let line = '';
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const a = data[i + 3] / 255;
      const lum = (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
      const v = 1 - (1 - lum) * a; // transparent → white
      line += RAMP[Math.min(RAMP.length - 1, Math.floor(v * RAMP.length))];
    }
    lines.push(line.trimEnd());
  }
  return [textFile(rename(file.name, 'asciiart'), lines.join('\n') + '\n')];
}
