/* Spark Lab — lesson task checking. Shared by the app and the self-test.
 * host: { circuit, sim, setProp(part,k,v), rebuild(), flip(part), move(part,dx,dy), repair(), wait(s) }
 */
(function () {
  'use strict';
  const SL = window.SL;
  const LIVE_KEYS = ['on', 'pressed'];

  class Tracker {
    constructor(host, lesson) {
      this.host = host; this.lesson = lesson;
      this.done = lesson.tasks.map(() => false);
      this.time = 0; this.lit = new Set(); this.pressed = new Set(); this.ons = new Map(); this.prev = new Map();
      this.q = this.makeQ();
    }
    part(n) { return this.host.circuit.parts.find(p => p.name === n); }
    makeQ() {
      const self = this, h = this.host;
      const P = n => { const p = self.part(n); if (!p) throw new Error('No part ' + n); return p; };
      const rt = n => P(n).rt || {};
      return {
        get t() { return self.time; },
        lit: n => !!rt(n).lit && !rt(n).broken,
        brightness: n => rt(n).broken ? 0 : (rt(n).b || 0),
        done: i => i >= 0 && !!self.done[i],
        prop: (n, k) => P(n).props[k],
        set: (n, k, v) => h.setProp(P(n), k, v),
        read: n => rt(n).read || 0,
        warn: k => h.sim.warn.has(k),
        broken: n => !!rt(n).broken,
        rt,
        ever: n => self.lit.has(n),
        ever2: n => self.pressed.has(n),
        count2: n => self.ons.get(n) || 0,
        state: n => rt(n).state,
        flip: n => h.flip(P(n)),
        isFlipped: n => !!P(n).flip,
        move: (n, dx, dy) => h.move(P(n), dx, dy),
        repair: () => h.repair(),
        wait: s => h.wait(s)
      };
    }
    // call after every simulation frame with the real time step; returns index of a newly completed task or -1
    tick(dt) {
      this.time += dt || 0;
      for (const p of this.host.circuit.parts) {
        const r = p.rt; if (!r) continue;
        if (r.lit && !r.broken) this.lit.add(p.name);
        if (p.props.pressed) this.pressed.add(p.name);
        const on = 'on' in p.props ? !!p.props.on : typeof p.props.pos === 'string' ? p.props.pos === 'A' : null;
        if (on !== null) { const was = this.prev.get(p.name); if (on && was !== true) this.ons.set(p.name, (this.ons.get(p.name) || 0) + 1); this.prev.set(p.name, on); }
      }
      const i = this.done.indexOf(false); if (i < 0) return -1;
      if (this.q.t < 0.15) return -1;
      let ok = false; try { ok = !!this.lesson.tasks[i].c(this.q); } catch (e) { ok = false; }
      if (ok) { this.done[i] = true; return i; }
      return -1;
    }
    get current() { return this.done.indexOf(false); }
    get complete() { return this.done.every(Boolean); }
  }
  SL.Tracker = Tracker;
  SL.LIVE_KEYS = LIVE_KEYS;
})();
