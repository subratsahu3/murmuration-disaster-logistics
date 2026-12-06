export interface DisasterZoneParams {
  convoyCount: number; // 12..48
  topologicalK: number; // 3..10 (starling rule k=7)
  cohesionWeight: number; // 0..2
  alignmentWeight: number; // 0..2
  separationWeight: number; // 0..2.5
  blackoutFraction: number; // 0..0.95 (central comms failure)
  aftershockSeverity: number; // 0..0.8 (dynamic road collapses)
  steps: number; // 60..240
}

export interface DemandHub {
  id: string;
  label: string;
  x: number;
  y: number;
  priority: number;
  demandUnits: number;
  deliveredSwarmUnits: number;
  deliveredCentralUnits: number;
}

export interface HazardZone {
  x: number;
  y: number;
  radius: number;
  label: string;
}

export interface ConvoyAgent {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  payloadUnits: number;
  deliveries: number;
}

export interface MurmurationResult {
  timeStep: number[];
  swarmCoveragePct: number[];
  centralizedCoveragePct: number[];
  swarmLatencyMin: number[];
  agents: ConvoyAgent[];
  hubs: DemandHub[];
  hazards: HazardZone[];
  finalSwarmCoveragePct: number;
  finalCentralCoveragePct: number;
  resilienceGainPct: number;
  meanPolarization: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createDefaultDisasterParams(): DisasterZoneParams {
  return {
    convoyCount: 28,
    topologicalK: 7,
    cohesionWeight: 0.75,
    alignmentWeight: 1.15,
    separationWeight: 1.25,
    blackoutFraction: 0.78,
    aftershockSeverity: 0.45,
    steps: 140,
  };
}

export function simulateMurmurationLogistics(raw: DisasterZoneParams): MurmurationResult {
  const convoyCount = Math.round(clamp(raw.convoyCount, 12, 48));
  const topK = Math.round(clamp(raw.topologicalK, 3, 10));
  const wCoh = clamp(raw.cohesionWeight, 0, 2);
  const wAli = clamp(raw.alignmentWeight, 0, 2);
  const wSep = clamp(raw.separationWeight, 0, 2.5);
  const blackout = clamp(raw.blackoutFraction, 0, 0.95);
  const aftershock = clamp(raw.aftershockSeverity, 0, 0.8);
  const totalSteps = Math.round(clamp(raw.steps, 60, 240));

  const rand = mulberry32(9012 + convoyCount * 13);

  const hubs: DemandHub[] = [
    { id: 'H1', label: 'Hospital North', x: 0.22, y: 0.22, priority: 1.0, demandUnits: 120, deliveredSwarmUnits: 0, deliveredCentralUnits: 0 },
    { id: 'H2', label: 'Shelter East', x: 0.82, y: 0.28, priority: 0.9, demandUnits: 100, deliveredSwarmUnits: 0, deliveredCentralUnits: 0 },
    { id: 'H3', label: 'Water Clinic', x: 0.76, y: 0.78, priority: 0.95, demandUnits: 110, deliveredSwarmUnits: 0, deliveredCentralUnits: 0 },
    { id: 'H4', label: 'Bridge Cutoff', x: 0.24, y: 0.76, priority: 0.85, demandUnits: 95, deliveredSwarmUnits: 0, deliveredCentralUnits: 0 },
    { id: 'H5', label: 'Triage Core', x: 0.52, y: 0.50, priority: 1.0, demandUnits: 130, deliveredSwarmUnits: 0, deliveredCentralUnits: 0 },
  ];

  const baseHazards: HazardZone[] = [
    { x: 0.42, y: 0.36, radius: 0.08 + 0.06 * aftershock, label: 'Collapsed Overpass' },
    { x: 0.64, y: 0.60, radius: 0.07 + 0.06 * aftershock, label: 'Liquefaction Rift' },
    { x: 0.34, y: 0.63, radius: 0.06 + 0.05 * aftershock, label: 'Aftershock Landslide' },
  ];

  const agents: ConvoyAgent[] = [];
  for (let i = 0; i < convoyCount; i++) {
    const angle = (i / convoyCount) * Math.PI * 2;
    agents.push({
      id: i,
      x: 0.1 + 0.06 * rand(),
      y: 0.45 + 0.1 * (rand() - 0.5),
      vx: Math.cos(angle) * 0.015,
      vy: Math.sin(angle) * 0.015,
      payloadUnits: 24,
      deliveries: 0,
    });
  }

  const timeStep: number[] = [];
  const swarmCoveragePct: number[] = [];
  const centralizedCoveragePct: number[] = [];
  const swarmLatencyMin: number[] = [];

  const totalDemand = hubs.reduce((acc, h) => acc + h.demandUnits, 0);
  let centralDeliveredTotal = 0;
  let polarizationSum = 0;

  for (let t = 0; t <= totalSteps; t++) {
    timeStep.push(t);

    // Update each swarm convoy using Starling topological k-nearest neighbors
    let vxSum = 0;
    let vySum = 0;

    for (let i = 0; i < agents.length; i++) {
      const a = agents[i];

      // Find k nearest neighbors
      const dists: { idx: number; d: number }[] = [];
      for (let j = 0; j < agents.length; j++) {
        if (i === j) continue;
        dists.push({ idx: j, d: Math.hypot(agents[j].x - a.x, agents[j].y - a.y) });
      }
      dists.sort((p, q) => p.d - q.d);
      const neighbors = dists.slice(0, topK);

      let cohX = 0;
      let cohY = 0;
      let aliX = 0;
      let aliY = 0;
      let sepX = 0;
      let sepY = 0;

      for (const nb of neighbors) {
        const b = agents[nb.idx];
        cohX += b.x - a.x;
        cohY += b.y - a.y;
        aliX += b.vx;
        aliY += b.vy;
        if (nb.d < 0.065 && nb.d > 1e-5) {
          sepX += (a.x - b.x) / (nb.d * nb.d + 0.002);
          sepY += (a.y - b.y) / (nb.d * nb.d + 0.002);
        }
      }

      const kN = Math.max(1, neighbors.length);
      cohX /= kN;
      cohY /= kN;
      aliX /= kN;
      aliY /= kN;

      // Local urgency attraction to nearest unsatisfied demand hub (or return to depot at x=0.08, y=0.5 if empty)
      let goalX = 0.08;
      let goalY = 0.5;
      if (a.payloadUnits > 0) {
        let bestScore = -1;
        for (const h of hubs) {
          const rem = Math.max(0, h.demandUnits - h.deliveredSwarmUnits);
          if (rem <= 0) continue;
          const d = Math.hypot(h.x - a.x, h.y - a.y);
          const score = (rem * h.priority) / (d + 0.12);
          if (score > bestScore) {
            bestScore = score;
            goalX = h.x;
            goalY = h.y;
          }
        }
      }

      const goalDx = goalX - a.x;
      const goalDy = goalY - a.y;
      const goalDist = Math.max(1e-4, Math.hypot(goalDx, goalDy));

      // Hazard avoidance (local obstacle repulsion)
      let hazX = 0;
      let hazY = 0;
      for (const hz of baseHazards) {
        const dx = a.x - hz.x;
        const dy = a.y - hz.y;
        const d = Math.hypot(dx, dy);
        if (d < hz.radius + 0.06 && d > 1e-4) {
          const push = (hz.radius + 0.06 - d) * 0.45;
          hazX += (dx / d) * push;
          hazY += (dy / d) * push;
        }
      }

      a.vx +=
        0.006 * (goalDx / goalDist) +
        0.045 * wCoh * cohX +
        0.18 * wAli * (aliX - a.vx) +
        0.0007 * wSep * sepX +
        hazX;
      a.vy +=
        0.006 * (goalDy / goalDist) +
        0.045 * wCoh * cohY +
        0.18 * wAli * (aliY - a.vy) +
        0.0007 * wSep * sepY +
        hazY;

      const speed = Math.hypot(a.vx, a.vy);
      const maxSpeed = 0.022;
      if (speed > maxSpeed) {
        a.vx = (a.vx / speed) * maxSpeed;
        a.vy = (a.vy / speed) * maxSpeed;
      } else if (speed < 0.006) {
        a.vx = (a.vx / Math.max(1e-4, speed)) * 0.008;
        a.vy = (a.vy / Math.max(1e-4, speed)) * 0.008;
      }

      a.x = clamp(a.x + a.vx, 0.03, 0.97);
      a.y = clamp(a.y + a.vy, 0.05, 0.95);

      const nSpd = Math.max(1e-6, Math.hypot(a.vx, a.vy));
      vxSum += a.vx / nSpd;
      vySum += a.vy / nSpd;

      // Reload at depot
      if (a.payloadUnits <= 0 && Math.hypot(a.x - 0.08, a.y - 0.5) < 0.08) {
        a.payloadUnits = 24;
      }
      // Deliver at hubs
      if (a.payloadUnits > 0) {
        for (const h of hubs) {
          const rem = h.demandUnits - h.deliveredSwarmUnits;
          if (rem > 0 && Math.hypot(a.x - h.x, a.y - h.y) < 0.075) {
            const drop = Math.min(rem, a.payloadUnits, 12);
            h.deliveredSwarmUnits += drop;
            a.payloadUnits -= drop;
            a.deliveries += 1;
          }
        }
      }
    }

    const pol = Math.hypot(vxSum, vySum) / Math.max(1, agents.length);
    polarizationSum += pol;

    const swarmDelivered = hubs.reduce((acc, h) => acc + h.deliveredSwarmUnits, 0);
    const swarmPct = (swarmDelivered / totalDemand) * 100;
    swarmCoveragePct.push(swarmPct);

    // Centralized router degrades sharply with central comms blackout & aftershock road cutoffs
    const centralEfficiency = Math.max(0.06, (1 - 0.85 * blackout) * (1 - 0.65 * aftershock));
    centralDeliveredTotal = Math.min(totalDemand, centralDeliveredTotal + convoyCount * 0.16 * centralEfficiency);
    centralizedCoveragePct.push((centralDeliveredTotal / totalDemand) * 100);

    swarmLatencyMin.push(clamp(65 * (1 - swarmPct / 115) + 8 * aftershock, 6, 90));
  }

  const finalSwarmCoveragePct = swarmCoveragePct[swarmCoveragePct.length - 1];
  const finalCentralCoveragePct = centralizedCoveragePct[centralizedCoveragePct.length - 1];

  return {
    timeStep,
    swarmCoveragePct,
    centralizedCoveragePct,
    swarmLatencyMin,
    agents,
    hubs,
    hazards: baseHazards,
    finalSwarmCoveragePct,
    finalCentralCoveragePct,
    resilienceGainPct: finalSwarmCoveragePct - finalCentralCoveragePct,
    meanPolarization: polarizationSum / (totalSteps + 1),
  };
}

export function murmurationToCsv(res: MurmurationResult): string {
  const lines = ['step,swarm_coverage_pct,centralized_coverage_pct,swarm_latency_min'];
  for (let i = 0; i < res.timeStep.length; i++) {
    lines.push(
      `${res.timeStep[i]},${res.swarmCoveragePct[i].toFixed(2)},${res.centralizedCoveragePct[i].toFixed(2)},${res.swarmLatencyMin[i].toFixed(2)}`
    );
  }
  return lines.join('\n');
}
