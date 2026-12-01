export type AntennaPoint = { x: number; y: number };

type TowerHandle = {
  getAntenna: () => AntennaPoint | null;
};

/** Distance from the pointer to the antenna at which the handshake line appears. */
export const HANDSHAKE_RADIUS = 220;
/** Tooltip and accessible name. Easy to edit. */
export const TOWER_TOOLTIP = "5G radio engineer";
/** The carrier tuner in Selected work. */
export const TOWER_HREF = "#radio-tuner";
export const TOWER_ARIA_LABEL = "Open the carrier tuner";

/** Shortest time a click packet takes to reach the tower, in milliseconds. */
export const PING_TRAVEL_MS = 900;
/** How fast a click packet moves, in pixels per millisecond. Longer trips take longer. */
export const PING_SPEED_PX_MS = 0.42;
/** How long the tower's reply ripple lasts, in milliseconds. */
export const PING_RIPPLE_MS = 700;
export const PING_RIPPLE_MAX_RADIUS = 36;
export const PING_COLOR = "#8C4A34";
export const HANDSHAKE_COLOR = "#241F1B";
export const HANDSHAKE_OPACITY = 0.32;
/** Multiplier applied to cursor-pulse opacity while the handshake is locked on. */
export const HANDSHAKE_PULSE_BOOST = 1.75;

const towerListeners = new Set<() => void>();
const pingListeners = new Set<(point: AntennaPoint) => void>();
const replyListeners = new Set<() => void>();

let tower: TowerHandle | null = null;

export function registerTower(handle: TowerHandle) {
  tower = handle;
  towerListeners.forEach((fn) => fn());
}

export function unregisterTower(handle: TowerHandle) {
  if (tower === handle) {
    tower = null;
    towerListeners.forEach((fn) => fn());
  }
}

export function getTowerAntenna(): AntennaPoint | null {
  return tower?.getAntenna() ?? null;
}

export function subscribeTower(fn: () => void) {
  towerListeners.add(fn);
  return () => {
    towerListeners.delete(fn);
  };
}

export function emitPing(point: AntennaPoint) {
  pingListeners.forEach((fn) => fn(point));
}

export function subscribePing(fn: (point: AntennaPoint) => void) {
  pingListeners.add(fn);
  return () => {
    pingListeners.delete(fn);
  };
}

export function emitTowerReply() {
  replyListeners.forEach((fn) => fn());
}

export function subscribeTowerReply(fn: () => void) {
  replyListeners.add(fn);
  return () => {
    replyListeners.delete(fn);
  };
}
