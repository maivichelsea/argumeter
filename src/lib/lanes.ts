import type { Session } from '../data/types';
import { toMin } from './time';

export type Laned<T> = T & { lane: number; lanes: number };

/**
 * Reparte en carriles los elementos de un mismo día que se solapan,
 * para dibujarlos lado a lado en lugar de uno encima de otro.
 */
export function layoutLanes<T extends { session: Session }>(items: T[]): Laned<T>[] {
  const sorted = [...items].sort(
    (a, b) => toMin(a.session.start) - toMin(b.session.start) || toMin(b.session.end) - toMin(a.session.end),
  );
  const out: Laned<T>[] = [];
  let cluster: Laned<T>[] = [];
  let clusterEnd = -1;
  const flush = () => {
    const lanes = Math.max(1, ...cluster.map((b) => b.lane + 1));
    cluster.forEach((b) => (b.lanes = lanes));
    out.push(...cluster);
    cluster = [];
  };
  for (const item of sorted) {
    const start = toMin(item.session.start);
    if (start >= clusterEnd && cluster.length) flush();
    const laneEnds: number[] = [];
    cluster.forEach((c) => (laneEnds[c.lane] = Math.max(laneEnds[c.lane] ?? 0, toMin(c.session.end))));
    let lane = laneEnds.findIndex((end) => end <= start);
    if (lane < 0) lane = laneEnds.length;
    cluster.push({ ...item, lane, lanes: 1 });
    clusterEnd = Math.max(clusterEnd, toMin(item.session.end));
  }
  if (cluster.length) flush();
  return out;
}
