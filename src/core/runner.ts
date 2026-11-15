// Executes a conversion route step by step, in the worker or on the main
// thread depending on the engine.
import { assetUrl, loadAsset } from './assets';
import { baseName, extFor } from './formats';
import { converterById } from './registry';
import type { ConvertRequest, EngineContext, FileData, Options, Step } from './types';

type Progress = (fraction: number | null, message?: string) => void;

interface Pending {
  resolve(files: FileData[]): void;
  reject(err: Error): void;
  progress: Progress;
}

let worker: Worker | undefined;
let nextId = 1;
const pending = new Map<number, Pending>();

function getWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('../worker/engine.worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (e) => {
    const msg = e.data;
    const p = pending.get(msg.id);
    if (!p) return;
    if (msg.type === 'progress') p.progress(msg.fraction, msg.message);
    else {
      pending.delete(msg.id);
      if (msg.type === 'done') p.resolve(msg.files);
      else p.reject(new Error(msg.message));
    }
  };
  worker.onerror = (e) => {
    const err = new Error(e.message || 'Engine crashed');
    for (const p of pending.values()) p.reject(err);
    pending.clear();
    worker?.terminate();
    worker = undefined;
  };
  return worker;
}

/** Stops every running worker job (used by "cancel"). */
export function cancelAll() {
  if (!worker) return;
  worker.terminate();
  worker = undefined;
  const err = new Error('cancelled');
  for (const p of pending.values()) p.reject(err);
  pending.clear();
}

function runInWorker(converter: string, req: ConvertRequest, progress: Progress): Promise<FileData[]> {
  return new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject, progress });
    // Copy so the caller keeps its buffer (the original file may be reused).
    const copy = { ...req, file: { ...req.file, data: req.file.data.slice() } };
    getWorker().postMessage({ id, converter, req: copy }, [copy.file.data.buffer]);
  });
}

async function runOnMain(converter: string, req: ConvertRequest, progress: Progress): Promise<FileData[]> {
  const c = converterById.get(converter)!;
  const ctx: EngineContext = {
    progress,
    asset: (path) => loadAsset(path, (f) => progress(f, 'download')),
    assetUrl: (path) => assetUrl(path, (f) => progress(f, 'download')),
  };
  const engine = await c.load();
  return engine.convert(req, ctx);
}

export async function runStep(step: Step, file: FileData, options: Options, progress: Progress) {
  const c = converterById.get(step.converter);
  if (!c) throw new Error(`Unknown converter ${step.converter}`);
  const req: ConvertRequest = { file, from: step.from, to: step.to, options };
  const out = c.runtime === 'worker' ? await runInWorker(c.id, req, progress) : await runOnMain(c.id, req, progress);
  return out.map((f) => ({ ...f, format: f.format ?? step.to }));
}

export interface RunProgress {
  step: number;
  steps: number;
  converter: string;
  fraction: number | null;
  message?: string;
}

export async function runRoute(
  input: FileData,
  steps: Step[],
  options: Record<string, Options>,
  onProgress: (p: RunProgress) => void,
): Promise<FileData[]> {
  let files: FileData[] = [input];
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    const next: FileData[] = [];
    for (let j = 0; j < files.length; j++) {
      const out = await runStep(step, files[j], stepOptions(step, options), (fraction, message) =>
        onProgress({
          step: i,
          steps: steps.length,
          converter: step.converter,
          fraction: fraction === null ? null : (j + fraction) / files.length,
          message,
        }),
      );
      next.push(...out);
    }
    if (!next.length) throw new Error('The conversion produced no output');
    files = next;
  }
  return files;
}

/** Options of one step: only those set for its engine and target format. */
export function stepOptions(step: Step, options: Record<string, Options>): Options {
  const c = converterById.get(step.converter);
  const set = options[step.converter] ?? {};
  const out: Options = {};
  for (const spec of c?.options ?? []) {
    if (spec.to && !spec.to.includes(step.to)) continue;
    if (spec.from && !spec.from.includes(step.from)) continue;
    if (spec.key in set && set[spec.key] !== '') out[spec.key] = set[spec.key];
  }
  return out;
}

/** Name for a converted file: "photo.heic" → "photo.png". */
export function outputName(inputName: string, to: string, suffix = ''): string {
  return `${baseName(inputName)}${suffix}.${extFor(to)}`;
}
