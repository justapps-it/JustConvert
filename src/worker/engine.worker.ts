/// <reference lib="webworker" />
// Runs CPU-heavy engines off the main thread so the UI stays smooth.
import { converterById } from '../core/registry';
import { assetUrl, loadAsset } from '../core/assets';
import type { ConvertRequest, EngineContext } from '../core/types';

declare const self: DedicatedWorkerGlobalScope;

interface RunMessage {
  id: number;
  converter: string;
  req: ConvertRequest;
}

self.onmessage = async (e: MessageEvent<RunMessage>) => {
  const { id, converter, req } = e.data;
  const ctx: EngineContext = {
    progress: (fraction, message) => self.postMessage({ id, type: 'progress', fraction, message }),
    asset: (path) => loadAsset(path, (f) => ctx.progress(f, 'download')),
    assetUrl: (path) => assetUrl(path, (f) => ctx.progress(f, 'download')),
  };
  try {
    const c = converterById.get(converter);
    if (!c) throw new Error(`Unknown converter ${converter}`);
    const engine = await c.load();
    const files = await engine.convert(req, ctx);
    self.postMessage({ id, type: 'done', files }, files.map((f) => f.data.buffer as ArrayBuffer));
  } catch (err) {
    self.postMessage({ id, type: 'error', message: err instanceof Error ? err.message : String(err) });
  }
};
