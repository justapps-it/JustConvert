// Finds conversion routes through the graph of engines, so that any format
// can reach any other through intermediate steps (e.g. HEIC → PNG → PDF).
import { CONVERTERS } from './registry';
import type { Converter, Step } from './types';

interface Arc {
  converter: string;
  to: string;
  cost: number;
}

export interface Route {
  steps: Step[];
  cost: number;
}

const HOP_PENALTY = 1;
const MAX_STEPS = 4;

function buildGraph(converters: Converter[]) {
  const arcs = new Map<string, Arc[]>();
  const wildcard: Arc[] = [];
  for (const c of converters) {
    for (const e of c.edges) {
      const cost = e.cost ?? c.cost;
      for (const to of e.to) {
        const arc = { converter: c.id, to, cost };
        if (e.from === '*') {
          wildcard.push(arc);
          continue;
        }
        for (const from of e.from) {
          if (from === to) continue;
          let list = arcs.get(from);
          if (!list) arcs.set(from, (list = []));
          list.push(arc);
        }
      }
    }
  }
  return { arcs, wildcard };
}

let cached: ReturnType<typeof buildGraph> | undefined;
function graph() {
  return (cached ??= buildGraph(CONVERTERS));
}

/** For testing with a custom set of converters. */
export function routesWith(converters: Converter[], from: string) {
  return computeRoutes(buildGraph(converters), from);
}

/** All formats reachable from `from`, each with its cheapest route. */
export function routesFrom(from: string): Map<string, Route> {
  return computeRoutes(graph(), from);
}

function computeRoutes({ arcs, wildcard }: ReturnType<typeof buildGraph>, from: string) {
  const best = new Map<string, Route>();
  best.set(from, { steps: [], cost: 0 });
  // Dijkstra over a small graph: a sorted array is plenty fast.
  const queue: string[] = [from];
  const done = new Set<string>();
  while (queue.length) {
    queue.sort((a, b) => best.get(a)!.cost - best.get(b)!.cost);
    const node = queue.shift()!;
    if (done.has(node)) continue;
    done.add(node);
    const route = best.get(node)!;
    if (route.steps.length >= MAX_STEPS) continue;
    for (const arc of arcs.get(node) ?? []) {
      if (arc.to === from) continue;
      // Never route through the same intermediate format twice.
      if (route.steps.some((s) => s.from === arc.to)) continue;
      const cost = route.cost + arc.cost + HOP_PENALTY;
      const prev = best.get(arc.to);
      if (!prev || cost < prev.cost) {
        best.set(arc.to, { cost, steps: [...route.steps, { converter: arc.converter, from: node, to: arc.to }] });
        queue.push(arc.to);
      }
    }
  }
  // Generic binary tools apply to the original file only.
  for (const arc of wildcard) {
    if (arc.to === from) continue;
    const cost = arc.cost + HOP_PENALTY;
    const prev = best.get(arc.to);
    if (!prev || cost < prev.cost) {
      best.set(arc.to, { cost, steps: [{ converter: arc.converter, from, to: arc.to }] });
    }
  }
  best.delete(from);
  return best;
}

export function findRoute(from: string, to: string): Route | undefined {
  return routesFrom(from).get(to);
}
