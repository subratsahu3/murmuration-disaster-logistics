import { useEffect, useMemo, useRef, useState } from 'react';
import { Compass, Download, Navigation, RotateCcw } from 'lucide-react';
import {
  createDefaultDisasterParams,
  murmurationToCsv,
  simulateMurmurationLogistics,
  type DisasterZoneParams,
} from '../models/murmurationModel';
import { ScientificPlot } from './ScientificPlot';
import { downloadTextFile, setupHiDpiCanvas, useElementWidth } from '../utils/ioUtils';

export function MurmurationPanel() {
  const [params, setParams] = useState<DisasterZoneParams>(() => createDefaultDisasterParams());
  const result = useMemo(() => simulateMurmurationLogistics(params), [params]);

  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const width = useElementWidth(boxRef, 680);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const h = 300;
    const ctx = setupHiDpiCanvas(canvas, width, h);
    if (!ctx) return;

    ctx.fillStyle = '#060a12';
    ctx.fillRect(0, 0, width, h);

    // Subtle disaster grid
    ctx.strokeStyle = '#111c30';
    ctx.lineWidth = 1;
    for (let x = 0; x < width; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    // Hazards (aftershock collapses)
    for (const hz of result.hazards) {
      const hx = hz.x * width;
      const hy = hz.y * h;
      const hr = hz.radius * Math.min(width, h);
      ctx.fillStyle = 'rgba(251, 113, 133, 0.14)';
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(hx, hy, hr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fecdd3';
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(hz.label, hx, hy + 3);
    }

    // Supply Depot
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(0.08 * width - 10, 0.5 * h - 10, 20, 20);
    ctx.fillStyle = '#bae6fd';
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('BASE DEPOT', 0.08 * width - 22, 0.5 * h + 24);

    // Demand Hubs
    for (const hub of result.hubs) {
      const x = hub.x * width;
      const y = hub.y * h;
      const pct = Math.min(1, hub.deliveredSwarmUnits / hub.demandUnits);
      ctx.fillStyle = pct > 0.85 ? '#34d399' : '#fbbf24';
      ctx.beginPath();
      ctx.arc(x, y, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${hub.label} (${Math.round(pct * 100)}%)`, x, y - 14);
    }

    // Convoy Agents with Starling heading vectors
    for (const a of result.agents) {
      const ax = a.x * width;
      const ay = a.y * h;
      const ang = Math.atan2(a.vy, a.vx);
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(ang);
      ctx.fillStyle = a.payloadUnits > 0 ? '#38bdf8' : '#94a3b8';
      ctx.beginPath();
      ctx.moveTo(7, 0);
      ctx.lineTo(-5, 4);
      ctx.lineTo(-5, -4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }, [width, result]);

  return (
    <div className="module-grid">
      <aside className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">
              <Navigation size={17} />
              Murmuration Swarm Rules
            </h2>
            <p className="panel-subtitle">Starling k-nearest local routing</p>
          </div>
        </div>

        <div className="control-group">
          <div className="control-label">
            <span>Convoy Fleet Size</span>
            <span className="control-value">{params.convoyCount} vehicles</span>
          </div>
          <input
            type="range"
            min={12}
            max={48}
            step={2}
            value={params.convoyCount}
            onChange={(e) => setParams((p) => ({ ...p, convoyCount: Number(e.target.value) }))}
          />
        </div>

        <div className="control-group">
          <div className="control-label">
            <span>Topological Neighbors (k)</span>
            <span className="control-value">k = {params.topologicalK}</span>
          </div>
          <input
            type="range"
            min={3}
            max={10}
            step={1}
            value={params.topologicalK}
            onChange={(e) => setParams((p) => ({ ...p, topologicalK: Number(e.target.value) }))}
          />
        </div>

        <div className="control-group">
          <div className="control-label">
            <span>Central Comms Blackout</span>
            <span className="control-value">{Math.round(params.blackoutFraction * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={0.95}
            step={0.05}
            value={params.blackoutFraction}
            onChange={(e) => setParams((p) => ({ ...p, blackoutFraction: Number(e.target.value) }))}
          />
        </div>

        <div className="control-group">
          <div className="control-label">
            <span>Aftershock Road Collapse</span>
            <span className="control-value">{Math.round(params.aftershockSeverity * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={0.8}
            step={0.05}
            value={params.aftershockSeverity}
            onChange={(e) => setParams((p) => ({ ...p, aftershockSeverity: Number(e.target.value) }))}
          />
        </div>

        <div className="control-group">
          <div className="control-label">
            <span>Flock Alignment Weight</span>
            <span className="control-value">{params.alignmentWeight.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={0}
            max={2}
            step={0.05}
            value={params.alignmentWeight}
            onChange={(e) => setParams((p) => ({ ...p, alignmentWeight: Number(e.target.value) }))}
          />
        </div>

        <div className="control-group">
          <div className="control-label">
            <span>Flock Cohesion Weight</span>
            <span className="control-value">{params.cohesionWeight.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={0}
            max={2}
            step={0.05}
            value={params.cohesionWeight}
            onChange={(e) => setParams((p) => ({ ...p, cohesionWeight: Number(e.target.value) }))}
          />
        </div>

        <div className="btn-row">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => downloadTextFile('murmuration_logistics.csv', murmurationToCsv(result))}
          >
            <Download size={14} />
            Export CSV
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => setParams(createDefaultDisasterParams())}
          >
            <RotateCcw size={14} />
            Reset
          </button>
        </div>
      </aside>

      <section className="canvas-stack">
        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-label">Swarm Supply Coverage</div>
            <div className="kpi-value">{result.finalSwarmCoveragePct.toFixed(1)}%</div>
            <div className="kpi-sub">Decentralized local rules</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Centralized Baseline</div>
            <div className="kpi-value">{result.finalCentralCoveragePct.toFixed(1)}%</div>
            <div className="kpi-sub">Under {Math.round(params.blackoutFraction * 100)}% blackout</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Resilience Advantage</div>
            <div className="kpi-value">+{result.resilienceGainPct.toFixed(1)}%</div>
            <div className="kpi-sub">Supply throughput delta</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Flock Polarization</div>
            <div className="kpi-value">{result.meanPolarization.toFixed(3)}</div>
            <div className="kpi-sub">Coordinated alignment</div>
          </div>
        </div>

        <div className="canvas-box">
          <div className="panel-header" style={{ marginBottom: '0.55rem' }}>
            <div>
              <h3 className="panel-title">
                <Compass size={16} />
                Post-Earthquake Swarm Supply Routing Snapshot
              </h3>
              <p className="panel-subtitle">
                Cyan triangles carry active medical/water relief; red zones mark aftershock collapses
              </p>
            </div>
            <span className="badge badge-ok">TOPOLOGICAL k={params.topologicalK}</span>
          </div>
          <div className="canvas-wrapper" ref={boxRef}>
            <canvas ref={canvasRef} style={{ height: '300px' }} />
          </div>
        </div>

        <ScientificPlot
          title="Relief Delivery Coverage: Murmuration Swarm vs. Centralized Dispatch"
          subtitle="Cumulative demand satisfied (%) across post-earthquake triage hubs"
          xLabel="Simulation Step"
          yLabel="Demand Fulfilled (%)"
          exportFilename="murmuration_coverage.png"
          series={[
            {
              label: 'Murmuration Swarm (%)',
              x: result.timeStep,
              y: result.swarmCoveragePct,
              color: '#34d399',
              lineWidth: 2.2,
            },
            {
              label: 'Centralized Dispatch (%)',
              x: result.timeStep,
              y: result.centralizedCoveragePct,
              color: '#fb7185',
              dashed: true,
            },
          ]}
        />
      </section>
    </div>
  );
}
