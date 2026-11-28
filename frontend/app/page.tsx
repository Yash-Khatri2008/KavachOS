"use client";

import React, { useEffect, useState } from "react";
import {
  ShieldAlert,
  ShieldCheck,
  Zap,
  Activity,
  DollarSign,
  Server,
  PlusCircle,
  RotateCcw,
  AlertTriangle,
  Lock,
  RefreshCw,
} from "lucide-react";

interface NodeData {
  id: string;
  name: string;
  zone: string;
  voltage: number;
  load: number;
  status: "HEALTHY" | "CYBER_TAMPER" | "OVERLOAD_CUTOFF" | "ISOLATED";
  threat_type: string | null;
}

interface GridState {
  mode: "CRISIS" | "PEACETIME";
  losses_prevented: number;
  active_alert: string | null;
  nodes: NodeData[];
  total_nodes: number;
  mrr: number;
}

const API_BASE = "https://kavachos.onrender.com";
const WS_URL = "wss://kavachos.onrender.com/ws";

export default function KavachDashboard() {
  const [grid, setGrid] = useState<GridState | null>(null);
  const [connected, setConnected] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string>("SUB-01");

  useEffect(() => {
    let ws: WebSocket;
    const connect = () => {
      ws = new WebSocket(WS_URL);
      ws.onopen = () => setConnected(true);
      ws.onclose = () => {
        setConnected(false);
        setTimeout(connect, 1500);
      };
      ws.onmessage = (event) => {
        try {
          const data: GridState = JSON.parse(event.data);
          setGrid(data);
        } catch (err) {
          console.error("WS parse error", err);
        }
      };
    };
    connect();
    return () => ws?.close();
  }, []);

  const triggerAction = async (endpoint: string, body?: object) => {
    await fetch(`${API_BASE}${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
  };

  if (!grid) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-200 flex flex-col items-center justify-center gap-3">
        <Activity className="w-10 h-10 text-emerald-400 animate-pulse" />
        <p className="text-lg font-mono">Connecting to KavachOS Telemetry Engine...</p>
        <p className="text-xs text-slate-500">Waking up cloud telemetry node...</p>
      </div>
    );
  }

  const compromisedCount = grid.nodes.filter(
    (n) => n.status === "CYBER_TAMPER" || n.status === "OVERLOAD_CUTOFF"
  ).length;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6 font-sans">
      {/* Top Navbar */}
      <header className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl">
            <ShieldCheck className="w-7 h-7 text-emerald-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight">KavachOS</h1>
              <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                OT XDR & Fleet Orchestrator
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Sub-Second Grid Containment & Zero-Touch Substation Provisioning
            </p>
          </div>
        </div>

        {/* Mode Toggle & Live Status */}
        <div className="flex items-center gap-3">
          <div className="flex items-center bg-slate-900 p-1 rounded-lg border border-slate-800">
            <button
              onClick={() => triggerAction("/api/mode", { mode: "PEACETIME" })}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition ${
                grid.mode === "PEACETIME"
                  ? "bg-amber-500 text-slate-950"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Peacetime (Manual)
            </button>
            <button
              onClick={() => triggerAction("/api/mode", { mode: "CRISIS" })}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition ${
                grid.mode === "CRISIS"
                  ? "bg-rose-600 text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Crisis Mode (Auto-Isolate)
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs font-mono px-3 py-2 rounded-lg bg-slate-900 border border-slate-800">
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                connected ? "bg-emerald-400 animate-ping" : "bg-rose-500"
              }`}
            />
            {connected ? "LIVE TELEMETRY" : "RECONNECTING"}
          </div>
        </div>
      </header>

      {/* Top KPI & Monetization Ribbon */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 my-6">
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
            <span>PROTECTED SUBSTATIONS</span>
            <Server className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-2xl font-bold font-mono">{grid.total_nodes} Nodes</div>
          <div className="text-xs text-emerald-400 mt-1">TLS 1.3 + Purdue Segmented</div>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
            <span>ACTIVE SAAS REVENUE (MRR)</span>
            <DollarSign className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-emerald-400">
            ${grid.mrr.toLocaleString()}/mo
          </div>
          <div className="text-xs text-slate-400 mt-1">
            $49/node • ${(grid.mrr * 12).toLocaleString()} ARR
          </div>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
            <span>AT&C & OUTAGE LOSSES PREVENTED</span>
            <Zap className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-amber-300">
            ${grid.losses_prevented.toLocaleString()}
          </div>
          <div className="text-xs text-slate-400 mt-1">Automated Feeder Rerouting</div>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
            <span>GRID THREAT POSTURE</span>
            <Activity className="w-4 h-4 text-rose-400" />
          </div>
          <div
            className={`text-2xl font-bold font-mono ${
              compromisedCount > 0 ? "text-rose-500" : "text-emerald-400"
            }`}
          >
            {compromisedCount > 0 ? `${compromisedCount} COMPROMISED` : "ALL ZONES SECURE"}
          </div>
          <div className="text-xs text-slate-400 mt-1">Sub-Second Circuit Breaker Armed</div>
        </div>
      </section>

      {/* Active Alert Banner */}
      {grid.active_alert && (
        <div className="mb-6 p-4 rounded-xl bg-rose-950/50 border border-rose-500/40 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-sm text-rose-200 font-medium">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
            <span>{grid.active_alert}</span>
          </div>
          {compromisedCount > 0 && (
            <button
              onClick={() => triggerAction("/api/contain")}
              className="px-4 py-1.5 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-lg shrink-0 transition"
            >
              Isolate All Compromised
            </button>
          )}
        </div>
      )}

      {/* Main Content: Left Grid + Right Command Deck */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Substation Cards (3 Columns) */}
        <div className="lg:col-span-3">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
              Live Distribution Substations & Feeders ({grid.total_nodes})
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {grid.nodes.map((node) => {
              const isTamper = node.status === "CYBER_TAMPER";
              const isCutoff = node.status === "OVERLOAD_CUTOFF";
              const isIsolated = node.status === "ISOLATED";
              const isHealthy = node.status === "HEALTHY";

              let cardStyle = "bg-slate-900/70 border-slate-800";
              let badgeStyle = "bg-emerald-500/10 text-emerald-400 border-emerald-500/30";

              if (isTamper) {
                cardStyle = "bg-rose-950/40 border-rose-500 animate-pulse";
                badgeStyle = "bg-rose-500/20 text-rose-300 border-rose-500/50";
              } else if (isCutoff) {
                cardStyle = "bg-amber-950/40 border-amber-500";
                badgeStyle = "bg-amber-500/20 text-amber-300 border-amber-500/50";
              } else if (isIsolated) {
                cardStyle = "bg-slate-900/40 border-sky-500/40 opacity-85";
                badgeStyle = "bg-sky-500/20 text-sky-300 border-sky-500/40";
              }

              return (
                <div
                  key={node.id}
                  onClick={() => setSelectedNodeId(node.id)}
                  className={`p-4 rounded-xl border transition-all cursor-pointer ${cardStyle} ${
                    selectedNodeId === node.id ? "ring-2 ring-sky-400/60" : ""
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono font-bold text-sm">{node.id}</span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${badgeStyle}`}>
                      {node.status}
                    </span>
                  </div>
                  <div className="text-xs text-slate-400 mb-3 truncate">{node.zone}</div>

                  <div className="grid grid-cols-2 gap-2 text-xs font-mono bg-slate-950/60 p-2.5 rounded-lg">
                    <div>
                      <span className="text-slate-500 block text-[10px]">VOLTAGE</span>
                      <span className="text-slate-200 font-semibold">{node.voltage} kV</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[10px]">FEEDER LOAD</span>
                      <span
                        className={`font-semibold ${
                          node.load > 90 ? "text-amber-400" : "text-slate-200"
                        }`}
                      >
                        {node.load}%
                      </span>
                    </div>
                  </div>

                  {node.threat_type && (
                    <div className="mt-2 text-[11px] text-rose-300 font-medium truncate">
                      ⚠ {node.threat_type}
                    </div>
                  )}

                  {/* Quick Per-Node Isolate / Restore Buttons */}
                  {!isHealthy && (
                    <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center gap-2">
                      {(isTamper || isCutoff) && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            triggerAction("/api/isolate-node", { node_id: node.id });
                          }}
                          className="flex-1 flex items-center justify-center gap-1 py-1.5 px-2 rounded bg-sky-600/25 hover:bg-sky-600/40 border border-sky-500/40 text-sky-300 text-[11px] font-semibold transition"
                        >
                          <Lock className="w-3 h-3" />
                          Isolate
                        </button>
                      )}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          triggerAction("/api/reset-node", { node_id: node.id });
                        }}
                        className="flex-1 flex items-center justify-center gap-1 py-1.5 px-2 rounded bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/40 text-emerald-300 text-[11px] font-semibold transition"
                      >
                        <RefreshCw className="w-3 h-3" />
                        Restore
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Simulation & Scale Command Panel */}
        <aside className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 h-fit space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
            Demo & Fleet Controls
          </h2>

          {/* Target Substation Selector */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-medium text-slate-400 block">
              Target Substation (or click any card)
            </label>
            <select
              value={selectedNodeId}
              onChange={(e) => setSelectedNodeId(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 text-slate-200 text-xs font-mono rounded-lg px-3 py-2 focus:outline-none focus:border-sky-500"
            >
              {grid.nodes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.id} — {n.status}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2.5">
            <button
              onClick={() => triggerAction("/api/simulate-attack", { node_id: selectedNodeId })}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/50 text-rose-300 text-xs font-semibold transition"
            >
              <ShieldAlert className="w-4 h-4" />
              Inject Attack on {selectedNodeId}
            </button>

            <button
              onClick={() => triggerAction("/api/simulate-cutoff", { node_id: selectedNodeId })}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-amber-600/20 hover:bg-amber-600/30 border border-amber-500/50 text-amber-300 text-xs font-semibold transition"
            >
              <Zap className="w-4 h-4" />
              Overload Cutoff on {selectedNodeId}
            </button>

            <button
              onClick={() => triggerAction("/api/isolate-node", { node_id: selectedNodeId })}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-sky-600/20 hover:bg-sky-600/30 border border-sky-500/50 text-sky-300 text-xs font-semibold transition"
            >
              <Lock className="w-4 h-4" />
              Isolate {selectedNodeId}
            </button>

            <button
              onClick={() => triggerAction("/api/reset-node", { node_id: selectedNodeId })}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/50 text-emerald-300 text-xs font-semibold transition"
            >
              <RefreshCw className="w-4 h-4" />
              Restore {selectedNodeId}
            </button>
          </div>

          <hr className="border-slate-800" />

          <div className="space-y-2.5">
            <div className="text-[11px] text-slate-400">
              Fleet Provisioning & Global Controls:
            </div>
            <button
              onClick={() => triggerAction("/api/scale-town")}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-slate-950 text-xs font-bold transition shadow-lg shadow-emerald-950"
            >
              <PlusCircle className="w-4 h-4" />
              + Onboard New Town (+12 Nodes)
            </button>

            <button
              onClick={() => triggerAction("/api/contain")}
              className="w-full flex items-center justify-center gap-2 py-2 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300 text-xs font-medium transition"
            >
              <Lock className="w-3.5 h-3.5" />
              Isolate All Threats
            </button>

            <button
              onClick={() => triggerAction("/api/reset")}
              className="w-full flex items-center justify-center gap-2 py-2 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset All Substations
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}