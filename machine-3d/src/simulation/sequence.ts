/**
 * Machine control sequence. Mirrors the steps a real controller would run,
 * but every reading comes from the simulated engine and every movement is
 * a GSAP animation of the 3D rig.
 */
import gsap from 'gsap';
import { LAYOUT } from '../config/layout';
import { CATEGORY_TO_BIN, WASTE_BY_KIND, type Category } from '../config/waste';
import { ecoPointsFor, settlingReadings, simulateClassification, simulateWeight } from './engine';
import { rig } from './rig';
import { useSim } from './store';
import { issueTicket } from '../tickets/ticket';
import { ApiError, createMachineTx, currentSession, qrLink } from '../online/greenwayApi';

const BELT_SPEED = 0.32;
const GATE_ANGLE: Record<Exclude<Category, 'Unknown'>, number> = {
  Plastic: -LAYOUT.gate.angle,
  Paper: 0,
  Metal: LAYOUT.gate.angle,
};

let active: gsap.core.Timeline | null = null;

// Keep the machine sequence on real time even if the frame rate drops,
// so the log, dashboard and 3D motion stay in sync on slow devices.
gsap.ticker.lagSmoothing(0);

function run() {
  const s = useSim.getState();
  const current = s.current;
  const { waste, gate, platform, pusher, intakeFlap } = rig;
  if (!current || !waste || !gate || !platform || !pusher || !intakeFlap) {
    s.setPhase('idle');
    return;
  }

  const def = WASTE_BY_KIND[current.kind];
  const result = simulateClassification(def, s.failureChance);
  const grams = simulateWeight(def);
  const points = ecoPointsFor(grams);
  const onlineMode = !!currentSession() && !!s.online;

  const ix = LAYOUT.intake.center[0];
  const tunnelY = LAYOUT.intake.center[1] - LAYOUT.intake.height / 2 + 0.006;
  const platformTop = LAYOUT.platform.center[1] + LAYOUT.platform.size[1] / 2;
  const pz = LAYOUT.platform.center[2];
  const { startX, endX, y: beltY, z: beltZ } = LAYOUT.conveyor;
  const pusherRest = pusher.position.x;

  const set = useSim.getState();
  const log = set.addLog;

  // reset transforms
  if (rig.ticket) {
    gsap.killTweensOf(rig.ticket.scale);
    rig.ticket.scale.y = 0.001;
  }
  gsap.set(waste.position, { x: ix, y: tunnelY, z: 1.35 });
  gsap.set(waste.rotation, { x: 0, y: 0, z: 0 });
  gsap.set(waste.scale, { x: 0.001, y: 0.001, z: 0.001 });

  const tl = gsap.timeline({
    onComplete: () => {
      active = null;
    },
  });
  active = tl;
  tl.timeScale(s.speed);

  // ── 1. Intake ────────────────────────────────────────────────
  tl.call(() => {
    set.setPhase('intake');
    log('log.placed', { item: { waste: def.kind } });
  })
    .to(waste.scale, { x: 1, y: 1, z: 1, duration: 0.45, ease: 'back.out(1.6)' })
    .to(intakeFlap.rotation, { x: 1.35, duration: 0.45, ease: 'power2.out' }, '<0.15')
    // ── 2. Into the inspection chamber ─────────────────────────
    .to(waste.position, { z: 0.5, duration: 0.9, ease: 'power1.inOut' })
    .to(waste.position, { z: pz, y: platformTop, duration: 0.45, ease: 'power2.in' })
    .to(intakeFlap.rotation, { x: 0, duration: 0.4, ease: 'power2.inOut' }, '<');

  // ── 3. Camera scan ───────────────────────────────────────────
  tl.call(() => {
    set.setPhase('scanning');
    set.setScanning(true);
    log('log.scan');
  })
    .to(waste.rotation, { y: Math.PI * 0.12, duration: 1.1, ease: 'sine.inOut', yoyo: true, repeat: 1 })
    .call(() => set.setScanning(false));

  // ── 4. Classification result ─────────────────────────────────
  tl.call(() => {
    set.patchCurrent({ category: result.category, confidence: result.confidence });
    set.setPhase('classified');
    log(
      'log.classified',
      { cat: { t: `cat.${result.category}` as const }, conf: (result.confidence * 100).toFixed(1) },
      result.category === 'Unknown' ? 'warn' : 'ok',
    );
  }).to({}, { duration: 0.9 });

  if (result.category === 'Unknown') {
    // ── Reject path: return the item to the user ────────────────
    tl.call(() => {
      set.setPhase('rejecting');
      log('log.reject', undefined, 'warn');
      log('log.noTx', undefined, 'warn');
    })
      .to(intakeFlap.rotation, { x: 1.35, duration: 0.4 })
      .to(waste.position, { y: tunnelY, z: 0.5, duration: 0.5, ease: 'power2.out' })
      .to(waste.position, { z: 1.35, duration: 0.9, ease: 'power1.inOut' })
      .to(intakeFlap.rotation, { x: 0, duration: 0.4 })
      .to(waste.scale, { x: 0.001, y: 0.001, z: 0.001, duration: 0.35, ease: 'back.in(1.5)' }, '<')
      .call(() => {
        set.recordRejected();
        set.setPhase('idle');
      });
    return;
  }

  const category = result.category as Exclude<Category, 'Unknown'>;
  const bin = CATEGORY_TO_BIN[category];

  // ── 5. Weighing ─────────────────────────────────────────────────
  const readings = settlingReadings(grams);
  tl.call(() => {
    set.setPhase('weighing');
    log('log.weigh');
  });
  tl.to(platform.position, { y: platform.position.y - 0.008, duration: 0.25, ease: 'power2.out' });
  readings.forEach((r) => {
    tl.call(() => set.patchCurrent({ liveWeightG: r })).to({}, { duration: 0.09 });
  });
  tl.call(() => {
    set.patchCurrent({ weightG: grams, liveWeightG: null, points });
    log('log.weight', { g: grams.toFixed(1), pts: points }, 'ok');
    const printTalon = (animate: boolean) => {
      // recognised + weighed → the printer issues a paper talon with the EcoPoints
      const tk = issueTicket({ itemKind: def.kind, category, weightGrams: grams });
      set.setTicket(tk);
      log('log.ticket', { no: tk.number, pts: tk.ecopoints, check: tk.check }, 'ok');
      if (animate && rig.ticket) gsap.fromTo(rig.ticket.scale, { y: 0.001 }, { y: 1, duration: 1.6, ease: 'steps(14)' });
    };
    if (onlineMode) {
      // online: the server creates the transaction; the screen shows a QR link to the student app
      const runAt = useSim.getState().runId;
      createMachineTx({ category, weightGrams: grams, itemName: def.label })
        .then((tx) => {
          if (useSim.getState().runId !== runAt) return;
          set.setQr({ ...tx, link: qrLink(tx.code), status: 'pending' });
          set.patchCurrent({ points: tx.points }); // the server's figure is the one that counts
          log('log.qrCreated', { code: tx.code, pts: tx.points, g: tx.grams }, 'ok');
        })
        .catch((e) => {
          if (useSim.getState().runId !== runAt) return;
          if (e instanceof ApiError && e.code === 'auth') set.setOnline(null);
          log('log.qrFail', undefined, 'warn');
          printTalon(true);
        });
    } else {
      printTalon(false);
    }
  })
    .to(platform.position, { y: LAYOUT.platform.center[1], duration: 0.2 })
    .to({}, { duration: 0.35 });

  // ── 6. Conveyor ─────────────────────────────────────────────────
  const beltEntry = startX + 0.14;
  const beltDist = endX - 0.06 - beltEntry;
  if (rig.ticket && !onlineMode) {
    const paper = rig.ticket;
    // the printer feeds the talon out of the slot in small steps (thermal printer)
    tl.to(paper.scale, { y: 1, duration: 1.6, ease: 'steps(14)' }, '<');
  }
  tl.call(() => {
    set.setPhase('conveying');
    set.setConveyor(true);
    log('log.push');
  })
    .to(pusher.position, { x: -0.62, duration: 0.7, ease: 'power2.inOut' })
    .to(waste.position, { x: beltEntry, y: beltY, z: beltZ, duration: 0.7, ease: 'power2.inOut' }, '<0.12')
    .to(pusher.position, { x: pusherRest, duration: 0.5, ease: 'power2.inOut' })
    .to(waste.position, { x: endX - 0.06, duration: beltDist / BELT_SPEED, ease: 'none' }, '<');

  // ── 7. Sorting gate ───────────────────────────────────────────────
  const angle = GATE_ANGLE[category];
  const [gx, gy, gz] = LAYOUT.gate.pivot;
  const L = LAYOUT.gate.length;
  const outX = gx + Math.sin(angle) * (L - 0.05);
  const outY = gy - Math.cos(angle) * (L - 0.05);
  const binX = LAYOUT.bins.xs[bin];
  const binCount = useSim.getState().stats.bins[bin].count;
  const restY = LAYOUT.bins.y + 0.03 + Math.min(0.85, (binCount + 1) * 0.045) * LAYOUT.bins.height;

  tl.call(() => {
    set.setPhase('sorting');
    set.setGateTarget(bin);
    log('log.gate', { cat: { t: `cat.${category}` as const } });
  })
    .to(gate.rotation, { z: angle, duration: 0.6, ease: 'power2.inOut' })
    // tip off the belt into the funnel
    .to(waste.position, { x: endX + 0.12, duration: 0.25, ease: 'none' }, '-=0.1')
    .to(waste.rotation, { z: -Math.PI / 2, duration: 0.45, ease: 'power1.in' }, '<')
    .call(() => set.setConveyor(false))
    .to(waste.position, { x: gx, y: gy + 0.05, z: gz, duration: 0.35, ease: 'power2.in' })
    // slide down the chute
    .to(waste.position, { x: outX, y: outY, duration: 0.45, ease: 'power2.in' })
    .to(waste.rotation, { z: -Math.PI / 2 + angle, duration: 0.45 }, '<')
    // drop into the container
    .to(waste.position, { x: binX, y: restY, z: LAYOUT.bins.z, duration: 0.55, ease: 'power2.in' })
    .to(waste.rotation, { x: 0.4, y: 0.8, duration: 0.55 }, '<');

  // ── 8. Statistics ─────────────────────────────────────────────────
  tl.call(() => {
    set.recordAccepted(bin, grams, points);
    set.setPhase('complete');
    log('log.stored', { cat: { t: `cat.${category}` as const } }, 'ok');
  })
    .to(waste.scale, { x: 0.001, y: 0.001, z: 0.001, duration: 0.35, delay: 0.25 })
    .to(gate.rotation, { z: 0, duration: 0.6, ease: 'power2.inOut' }, '<')
    .call(() => {
      set.setGateTarget(null);
      set.setPhase('idle');
    });
}

/** Subscribes to insert requests. Returns an unsubscribe function. */
export function startSequenceRunner() {
  let lastRun = useSim.getState().runId;
  const unsubRun = useSim.subscribe((st) => {
    if (st.runId !== lastRun) {
      lastRun = st.runId;
      run();
    }
  });
  const unsubSpeed = useSim.subscribe((st) => {
    if (active) active.timeScale(st.speed);
  });
  return () => {
    unsubRun();
    unsubSpeed();
    active?.kill();
  };
}
