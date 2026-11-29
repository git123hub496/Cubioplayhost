/**
 * Player-vs-player contact rules for Room local multiplayer.
 * Pure functions (no game state), so they can be tested on their own.
 *
 * Every player simulates only their OWN body and treats everyone else as a solid box at the
 * position they last reported. Because each side resolves its own half of a contact, nobody
 * is ever "pulled" by someone else's screen, which keeps movement smooth without a physics server.
 */

export interface ContactBody {
  x: number;
  y: number;
  width: number;
  height: number;
  vx: number;
  vy: number;
}

export interface ContactPeer {
  x: number;
  y: number;
  /** size multiplier: 1 normal, 2 big, 0.5 small. Base body is 30x30. */
  scale: number;
}

export type ContactResult =
  | { kind: 'none' }
  /** Standing on / landing on the peer. `y` is the corrected top of my body. */
  | { kind: 'stand'; y: number; crush: boolean }
  /** I hit the peer from the "ceiling" side; stop moving into them. */
  | { kind: 'bonk'; vy: number }
  /** Side contact: move me `dx` out of the overlap and add `knock` to my horizontal speed. */
  | { kind: 'side'; dx: number; knock: number };

export const BASE_BODY = 30;
/** Big needs to be at least this many times bigger than the peer to crush it. */
export const CRUSH_SIZE_RATIO = 2;
/** Minimum downward speed (px/frame) for a landing to count as a crush. */
export const CRUSH_MIN_FALL_SPEED = 4;

/**
 * @param gravity 1 = normal, -1 = flipped gravity
 * @param myScale my size multiplier
 * @param tieBreak +1/-1 chosen deterministically (e.g. from comparing player ids) so two players
 *                 standing exactly on top of each other do not both pick the same side.
 */
export function resolvePeerContact(
  me: ContactBody,
  myScale: number,
  peer: ContactPeer,
  gravity: 1 | -1,
  tieBreak: 1 | -1
): ContactResult {
  const pw = BASE_BODY * peer.scale;
  const ph = BASE_BODY * peer.scale;
  const overlapX = Math.min(me.x + me.width, peer.x + pw) - Math.max(me.x, peer.x);
  const overlapY = Math.min(me.y + me.height, peer.y + ph) - Math.max(me.y, peer.y);
  if (overlapX <= 0 || overlapY <= 0) return { kind: 'none' };

  const myCx = me.x + me.width / 2;
  const myCy = me.y + me.height / 2;
  const theirCx = peer.x + pw / 2;
  const theirCy = peer.y + ph / 2;

  if (overlapY < overlapX) {
    // Vertical contact. "Supported" = the peer is on the floor side of me.
    const supported = gravity * (theirCy - myCy) > 0;
    if (supported) {
      const fall = me.vy * gravity;
      const y = gravity === 1 ? peer.y - me.height : peer.y + ph;
      const crush = fall > CRUSH_MIN_FALL_SPEED && myScale / peer.scale >= CRUSH_SIZE_RATIO;
      return { kind: 'stand', y, crush };
    }
    if (me.vy * gravity < 0) return { kind: 'bonk', vy: 0.5 * gravity };
    return { kind: 'none' };
  }

  // Side contact: each player takes half of the overlap, so both end up clear of each other.
  const dir = myCx === theirCx ? tieBreak : myCx < theirCx ? -1 : 1;
  const sizeRatio = Math.max(0.5, Math.min(2.5, peer.scale / myScale));
  const knock = dir * Math.min(5.5, 1.8 * sizeRatio);
  return { kind: 'side', dx: dir * (overlapX / 2 + 0.25), knock };
}
