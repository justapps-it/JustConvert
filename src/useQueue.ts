import { useCallback, useEffect, useRef, useState } from 'react';
import { detectFormat } from './core/detect';
import { routesFrom, type Route } from './core/graph';
import { cancelAll, runRoute } from './core/runner';
import type { FileData, Options } from './core/types';

export type Status = 'reading' | 'idle' | 'queued' | 'running' | 'done' | 'error';

export interface Item {
  id: string;
  file: File;
  bytes?: Uint8Array;
  format: string;
  detected: string;
  routes: Map<string, Route>;
  target?: string;
  options: Record<string, Options>;
  status: Status;
  progress: number | null;
  phase?: string;
  step: number;
  steps: number;
  outputs: FileData[];
  error?: string;
}

let seq = 0;
const LAST_TARGET = 'jc-last-target';

function rememberTarget(from: string, to: string) {
  try {
    const all = JSON.parse(localStorage.getItem(LAST_TARGET) ?? '{}');
    all[from] = to;
    localStorage.setItem(LAST_TARGET, JSON.stringify(all));
  } catch {
    /* storage blocked */
  }
}

function lastTarget(from: string): string | undefined {
  try {
    return JSON.parse(localStorage.getItem(LAST_TARGET) ?? '{}')[from];
  } catch {
    return undefined;
  }
}

export function useQueue() {
  const [items, setItems] = useState<Item[]>([]);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const running = useRef(false);

  const update = useCallback((id: string, patch: Partial<Item> | ((i: Item) => Partial<Item>)) => {
    setItems((list) => list.map((i) => (i.id === id ? { ...i, ...(typeof patch === 'function' ? patch(i) : patch) } : i)));
  }, []);

  const addFiles = useCallback(
    async (files: File[]) => {
      const fresh: Item[] = files.map((file) => ({
        id: `f${++seq}`,
        file,
        format: 'bin',
        detected: 'bin',
        routes: new Map(),
        options: {},
        status: 'reading',
        progress: null,
        step: 0,
        steps: 0,
        outputs: [],
      }));
      setItems((list) => [...list, ...fresh]);
      for (const item of fresh) {
        try {
          const bytes = new Uint8Array(await item.file.arrayBuffer());
          const format = await detectFormat(item.file.name, bytes, item.file.type);
          const routes = routesFrom(format);
          const remembered = lastTarget(format);
          update(item.id, {
            bytes,
            format,
            detected: format,
            routes,
            target: remembered && routes.has(remembered) ? remembered : undefined,
            status: 'idle',
          });
        } catch (e) {
          update(item.id, { status: 'error', error: e instanceof Error ? e.message : String(e) });
        }
      }
    },
    [update],
  );

  const setFormat = useCallback(
    (id: string, format: string) => {
      const routes = routesFrom(format);
      update(id, (i) => ({
        format,
        routes,
        target: i.target && routes.has(i.target) ? i.target : undefined,
        status: 'idle',
        outputs: [],
        error: undefined,
      }));
    },
    [update],
  );

  const setTarget = useCallback(
    (id: string, target: string) => {
      update(id, (i) => {
        rememberTarget(i.format, target);
        return { target, status: i.status === 'running' ? i.status : 'idle', outputs: [], error: undefined };
      });
    },
    [update],
  );

  const setOption = useCallback(
    (id: string, converter: string, key: string, value: Options[string]) => {
      update(id, (i) => ({
        options: { ...i.options, [converter]: { ...i.options[converter], [key]: value } },
        status: i.status === 'done' ? 'idle' : i.status,
        outputs: i.status === 'done' ? [] : i.outputs,
      }));
    },
    [update],
  );

  const remove = useCallback((id: string) => setItems((list) => list.filter((i) => i.id !== id)), []);
  const clear = useCallback(() => {
    if (running.current) cancelAll();
    setItems([]);
  }, []);

  const pump = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    try {
      for (;;) {
        const item = itemsRef.current.find((i) => i.status === 'queued');
        if (!item) break;
        const route = item.target ? item.routes.get(item.target) : undefined;
        if (!route || !item.bytes) {
          update(item.id, { status: 'error', error: 'No route' });
          continue;
        }
        update(item.id, { status: 'running', progress: null, step: 0, steps: route.steps.length, phase: undefined });
        itemsRef.current = itemsRef.current.map((i) => (i.id === item.id ? { ...i, status: 'running' } : i));
        try {
          const outputs = await runRoute(
            { name: item.file.name, data: item.bytes, format: item.format },
            route.steps,
            item.options,
            (p) => update(item.id, { progress: p.fraction, step: p.step, steps: p.steps, phase: p.message }),
          );
          update(item.id, { status: 'done', outputs, progress: 1 });
        } catch (e) {
          const msg = e instanceof Error ? e.message : String(e);
          update(item.id, { status: msg === 'cancelled' ? 'idle' : 'error', error: msg === 'cancelled' ? undefined : msg });
        }
        // Let React flush so the next iteration sees fresh state.
        await new Promise((r) => setTimeout(r, 0));
      }
    } finally {
      running.current = false;
    }
  }, [update]);

  const convert = useCallback(
    (ids?: string[]) => {
      setItems((list) => {
        const next = list.map((i) =>
          (!ids || ids.includes(i.id)) && i.target && (i.status === 'idle' || i.status === 'error')
            ? { ...i, status: 'queued' as const, error: undefined, outputs: [] }
            : i,
        );
        itemsRef.current = next;
        return next;
      });
      setTimeout(pump, 0);
    },
    [pump],
  );

  const cancel = useCallback(() => {
    cancelAll();
    setItems((list) => list.map((i) => (i.status === 'queued' || i.status === 'running' ? { ...i, status: 'idle', progress: null } : i)));
  }, []);

  // Warn before leaving with work in progress.
  useEffect(() => {
    const busy = items.some((i) => i.status === 'running' || i.status === 'queued');
    if (!busy) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [items]);

  return { items, addFiles, setFormat, setTarget, setOption, remove, clear, convert, cancel };
}
