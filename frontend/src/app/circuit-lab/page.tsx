"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Activity,
  Bot,
  ChevronDown,
  ChevronUp,
  Download,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  SkipBack,
  SkipForward,
  Trash2,
  Undo2,
  Upload,
  WifiOff,
} from "lucide-react";
import { api, ApiError, getStoredUser } from "@/lib/api";
import { OFFLINE_MAX_QUBITS, runOfflineSimulation } from "@/lib/offlineSim";
import type {
  CircuitIR,
  GateName,
  GateOperation,
  MeasurementOperation,
  NoiseConfig,
  SimulationResult,
} from "@/lib/types";
import SimulationResults, { BlochSphereMini } from "@/components/SimulationResults";
import MentorDrawer from "@/components/MentorDrawer";

const GATES: {
  name: GateName;
  label: string;
  short: string;
  kind: "single" | "rotation" | "controlled" | "swap";
  category: "Basic" | "Rotation" | "Two-qubit";
  desc: string;
}[] = [
  { name: "h", label: "H", short: "H", kind: "single", category: "Basic", desc: "Hadamard superposition" },
  { name: "x", label: "X", short: "X", kind: "single", category: "Basic", desc: "Pauli-X bit flip" },
  { name: "y", label: "Y", short: "Y", kind: "single", category: "Basic", desc: "Pauli-Y bit & phase flip" },
  { name: "z", label: "Z", short: "Z", kind: "single", category: "Basic", desc: "Pauli-Z phase flip" },
  { name: "s", label: "S", short: "S", kind: "single", category: "Basic", desc: "π/2 phase gate" },
  { name: "t", label: "T", short: "T", kind: "single", category: "Basic", desc: "π/4 phase gate" },
  { name: "rx", label: "RX(θ)", short: "RX", kind: "rotation", category: "Rotation", desc: "X-axis rotation" },
  { name: "ry", label: "RY(θ)", short: "RY", kind: "rotation", category: "Rotation", desc: "Y-axis rotation" },
  { name: "rz", label: "RZ(θ)", short: "RZ", kind: "rotation", category: "Rotation", desc: "Z-axis rotation" },
  { name: "cx", label: "CNOT", short: "CX", kind: "controlled", category: "Two-qubit", desc: "Controlled-NOT" },
  { name: "cz", label: "CZ", short: "CZ", kind: "controlled", category: "Two-qubit", desc: "Controlled-Z phase" },
  { name: "swap", label: "SWAP", short: "SW", kind: "swap", category: "Two-qubit", desc: "Swap two qubits" },
];

const GATE_CATEGORIES: ("Basic" | "Rotation" | "Two-qubit")[] = ["Basic", "Rotation", "Two-qubit"];
const VALID_GATE_NAMES = new Set<string>(GATES.map((g) => g.name));
const SINGLE_GATE_NAMES = new Set<string>(GATES.filter((g) => g.kind === "single").map((g) => g.name));
const ROTATION_GATE_NAMES = new Set<string>(GATES.filter((g) => g.kind === "rotation").map((g) => g.name));
const CONTROLLED_GATE_NAMES = new Set<string>(GATES.filter((g) => g.kind === "controlled").map((g) => g.name));

const DEFAULT_BELL_IR: CircuitIR = {
  schema_version: 1,
  qubits: 2,
  classical_bits: 2,
  operations: [
    { gate: "h", controls: [], targets: [0], parameters: [] },
    { gate: "cx", controls: [0], targets: [1], parameters: [] },
  ],
  measurements: [
    { qubit: 0, classical_bit: 0 },
    { qubit: 1, classical_bit: 1 },
  ],
};

function isIdentityFullMeasurement(qubits: number, measurements: MeasurementOperation[]): boolean {
  if (measurements.length !== qubits) return false;
  const byQubit = [...measurements].sort((a, b) => a.qubit - b.qubit);
  return byQubit.every((m, idx) => m.qubit === idx && m.classical_bit === idx);
}

function validateLoadedIR(raw: unknown): CircuitIR | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== 1) return null;
  if (typeof obj.qubits !== "number" || !Number.isInteger(obj.qubits) || obj.qubits < 1 || obj.qubits > 8) {
    return null;
  }
  const nQubits = obj.qubits;
  if (!Array.isArray(obj.operations) || obj.operations.length > 128) return null;

  const cleanOps: GateOperation[] = [];
  for (const rawOp of obj.operations) {
    if (!rawOp || typeof rawOp !== "object" || Array.isArray(rawOp)) return null;
    const op = rawOp as Record<string, unknown>;
    if (typeof op.gate !== "string" || !VALID_GATE_NAMES.has(op.gate)) return null;
    if (!Array.isArray(op.targets) || !Array.isArray(op.controls) || !Array.isArray(op.parameters)) return null;
    if (op.targets.length > 2 || op.controls.length > 2 || op.parameters.length > 4) return null;

    const targets = op.targets as unknown[];
    const controls = op.controls as unknown[];
    const parameters = op.parameters as unknown[];
    if ([...targets, ...controls].some((q) => typeof q !== "number" || !Number.isInteger(q) || q < 0 || q >= nQubits)) {
      return null;
    }
    if (parameters.some((p) => typeof p !== "number" || !Number.isFinite(p) || Math.abs(p) > 1e6)) {
      return null;
    }

    if (SINGLE_GATE_NAMES.has(op.gate)) {
      if (targets.length !== 1 || controls.length !== 0 || parameters.length !== 0) return null;
    } else if (ROTATION_GATE_NAMES.has(op.gate)) {
      if (targets.length !== 1 || controls.length !== 0 || parameters.length !== 1) return null;
    } else if (CONTROLLED_GATE_NAMES.has(op.gate)) {
      if (controls.length !== 1 || targets.length !== 1 || parameters.length !== 0) return null;
      if (controls[0] === targets[0]) return null;
    } else if (op.gate === "swap") {
      if (targets.length !== 2 || controls.length !== 0 || parameters.length !== 0) return null;
      if (targets[0] === targets[1]) return null;
    }

    cleanOps.push({
      gate: op.gate as GateName,
      controls: controls.slice() as number[],
      targets: targets.slice() as number[],
      parameters: parameters.slice() as number[],
    });
  }

  let rawMeas: unknown[] = [];
  if (obj.measurements !== undefined) {
    if (!Array.isArray(obj.measurements) || obj.measurements.length > 8) return null;
    rawMeas = obj.measurements;
  }

  let classicalBits: number;
  if (obj.classical_bits === undefined) {
    classicalBits = rawMeas.length;
  } else if (
    typeof obj.classical_bits === "number" &&
    Number.isInteger(obj.classical_bits) &&
    obj.classical_bits >= 0 &&
    obj.classical_bits <= 8
  ) {
    classicalBits = obj.classical_bits;
  } else {
    return null;
  }

  const seenC = new Set<number>();
  const seenQ = new Set<number>();
  const measurements: MeasurementOperation[] = [];
  for (const rawM of rawMeas) {
    if (!rawM || typeof rawM !== "object" || Array.isArray(rawM)) return null;
    const m = rawM as Record<string, unknown>;
    if (
      typeof m.qubit !== "number" ||
      !Number.isInteger(m.qubit) ||
      typeof m.classical_bit !== "number" ||
      !Number.isInteger(m.classical_bit) ||
      m.qubit < 0 ||
      m.qubit >= nQubits ||
      classicalBits === 0 ||
      m.classical_bit < 0 ||
      m.classical_bit >= classicalBits ||
      seenC.has(m.classical_bit) ||
      seenQ.has(m.qubit)
    ) {
      return null;
    }
    seenC.add(m.classical_bit);
    seenQ.add(m.qubit);
    measurements.push({ qubit: m.qubit, classical_bit: m.classical_bit });
  }

  return {
    schema_version: 1,
    qubits: nQubits,
    classical_bits: classicalBits,
    operations: cleanOps,
    measurements,
  };
}

interface HistorySnapshot {
  qubits: number;
  operations: GateOperation[];
  measureAll: boolean;
  customMeasurements: MeasurementOperation[] | null;
  explicitClassicalBits: number | null;
}

function CircuitLabContent() {
  const searchParams = useSearchParams();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const resultsRef = useRef<HTMLDivElement | null>(null);
  const activeAbortRef = useRef<AbortController | null>(null);
  const simSeqRef = useRef(0);
  const inFlightRef = useRef(false);
  const circuitVersionRef = useRef(0);

  const [qubits, setQubits] = useState(2);
  const [operations, setOperations] = useState<GateOperation[]>(DEFAULT_BELL_IR.operations);
  const [customMeasurements, setCustomMeasurements] = useState<MeasurementOperation[] | null>(null);
  const [explicitClassicalBits, setExplicitClassicalBits] = useState<number | null>(null);
  const [measureAll, setMeasureAll] = useState(true);
  const [shots, setShots] = useState(1024);
  const [autoSimulate, setAutoSimulate] = useState(false);
  const [templateChoice, setTemplateChoice] = useState("");
  const [loadedCircuitId, setLoadedCircuitId] = useState<string | null>(null);
  const [rightTab, setRightTab] = useState<"results" | "tutor">("results");
  const [qtPrompt, setQtPrompt] = useState("Explain what my current circuit does and why it produces these probabilities.");
  const [noisePanelOpen, setNoisePanelOpen] = useState(false);

  // Undo / Redo history
  const [undoStack, setUndoStack] = useState<HistorySnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<HistorySnapshot[]>([]);

  // Real-Hardware Noise Lab controls
  const [noiseEnabled, setNoiseEnabled] = useState(false);
  const [depol1q, setDepol1q] = useState(0.02);
  const [depol2q, setDepol2q] = useState(0.05);
  const [readoutErr, setReadoutErr] = useState(0.02);
  const [offlineFallbackNotice, setOfflineFallbackNotice] = useState<string | null>(null);

  // Gate builder controls
  const [selectedGate, setSelectedGate] = useState<GateName>("h");
  const [targetQubit, setTargetQubit] = useState(0);
  const [controlQubit, setControlQubit] = useState(0);
  const [secondTarget, setSecondTarget] = useState(1);
  const [theta, setTheta] = useState("1.5708");

  // Simulation, step playback & save states
  const [running, setRunning] = useState(false);
  const [simId, setSimId] = useState<string | undefined>(undefined);
  const [simResult, setSimResult] = useState<SimulationResult | null>(null);
  const [staleCircuit, setStaleCircuit] = useState(false);
  const [stepIdx, setStepIdx] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [saveName, setSaveName] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<{ msg: string; isError: boolean } | null>(null);
  const [draggedGate, setDraggedGate] = useState<GateName | null>(null);
  const hasAutoMountedRef = useRef(false);

  const snapshotCurrent = (): HistorySnapshot => ({
    qubits,
    operations: operations.map((op) => ({
      gate: op.gate,
      controls: [...op.controls],
      targets: [...op.targets],
      parameters: [...op.parameters],
    })),
    measureAll,
    customMeasurements: customMeasurements ? customMeasurements.map((m) => ({ ...m })) : null,
    explicitClassicalBits,
  });

  const pushUndo = () => {
    setUndoStack((prev) => [...prev.slice(-39), snapshotCurrent()]);
    setRedoStack([]);
  };

  const cancelActiveSimulation = () => {
    simSeqRef.current += 1;
    if (activeAbortRef.current) {
      activeAbortRef.current.abort();
      activeAbortRef.current = null;
    }
    inFlightRef.current = false;
    setRunning(false);
  };

  useEffect(() => {
    return () => {
      if (activeAbortRef.current) activeAbortRef.current.abort();
    };
  }, []);

  const markModified = () => {
    circuitVersionRef.current += 1;
    if (simResult) {
      setStaleCircuit(true);
    }
  };

  const clampQubitSelectors = (n: number) => {
    setTargetQubit((prev) => (prev >= n ? 0 : prev));
    setControlQubit((prev) => (prev >= n ? 0 : prev));
    setSecondTarget((prev) => {
      if (n < 2) return 0;
      if (prev >= n) return n - 1;
      return prev;
    });
  };

  const resolveDistinctPair = (
    g: GateName,
    n: number,
    currentCtrl: number,
    currentTgt: number,
    currentTgt2: number
  ) => {
    if (n < 2) return;
    if ((g === "cx" || g === "cz") && currentCtrl === currentTgt) {
      setTargetQubit(currentCtrl === 0 ? 1 : 0);
    } else if (g === "swap" && currentTgt === currentTgt2) {
      setSecondTarget(currentTgt === 0 ? 1 : 0);
    }
  };

  const loadCircuitIR = (
    ir: CircuitIR,
    opts?: { preserveId?: string | null; resetSaveName?: string; recordUndo?: boolean }
  ) => {
    if (opts?.recordUndo) pushUndo();
    cancelActiveSimulation();
    circuitVersionRef.current += 1;
    setQubits(ir.qubits);
    setOperations(ir.operations);
    if (ir.measurements.length === 0) {
      setCustomMeasurements(null);
      setExplicitClassicalBits(null);
      setMeasureAll(false);
    } else if (isIdentityFullMeasurement(ir.qubits, ir.measurements) && ir.classical_bits === ir.qubits) {
      setCustomMeasurements(null);
      setExplicitClassicalBits(null);
      setMeasureAll(true);
    } else {
      setCustomMeasurements(ir.measurements);
      setExplicitClassicalBits(ir.classical_bits);
      setMeasureAll(false);
    }
    clampQubitSelectors(ir.qubits);
    if (ir.qubits >= 2) {
      setControlQubit(0);
      setTargetQubit((prev) => (prev >= ir.qubits ? Math.min(1, ir.qubits - 1) : prev));
      setSecondTarget((prev) => (prev >= ir.qubits || prev === 0 ? 1 : prev));
    }
    setSimId(undefined);
    setSimResult(null);
    setStaleCircuit(false);
    setStepIdx(0);
    setError(null);
    setOfflineFallbackNotice(null);
    setLoadedCircuitId(opts?.preserveId ?? null);
    if (opts?.resetSaveName !== undefined) setSaveName(opts.resetSaveName);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((s) => [...s.slice(-39), snapshotCurrent()]);
    cancelActiveSimulation();
    circuitVersionRef.current += 1;
    setQubits(prev.qubits);
    setOperations(prev.operations);
    setMeasureAll(prev.measureAll);
    setCustomMeasurements(prev.customMeasurements);
    setExplicitClassicalBits(prev.explicitClassicalBits);
    clampQubitSelectors(prev.qubits);
    markModified();
    setError(null);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((s) => s.slice(0, -1));
    setUndoStack((s) => [...s.slice(-39), snapshotCurrent()]);
    cancelActiveSimulation();
    circuitVersionRef.current += 1;
    setQubits(next.qubits);
    setOperations(next.operations);
    setMeasureAll(next.measureAll);
    setCustomMeasurements(next.customMeasurements);
    setExplicitClassicalBits(next.explicitClassicalBits);
    clampQubitSelectors(next.qubits);
    markModified();
    setError(null);
  };

  useEffect(() => {
    const circuitId = searchParams.get("circuit_id");
    if (circuitId) {
      let cancelled = false;
      api
        .getCircuit(circuitId)
        .then((saved) => {
          if (cancelled) return;
          const validated = validateLoadedIR(saved.circuit_ir);
          if (validated) {
            loadCircuitIR(validated, { preserveId: saved.id, resetSaveName: saved.name });
          } else {
            setError("Saved circuit has an invalid Circuit IR v1 payload.");
          }
        })
        .catch((err) => {
          if (!cancelled) setError(err instanceof Error ? err.message : "Could not load saved circuit.");
        });
      return () => {
        cancelled = true;
      };
    }

    const raw = searchParams.get("load");
    if (raw) {
      if (raw.length > 32 * 1024) {
        setError("Circuit payload in ?load= parameter exceeds maximum size (32 KB).");
        return;
      }
      try {
        const validated = validateLoadedIR(JSON.parse(raw));
        if (validated) {
          loadCircuitIR(validated);
        } else {
          setError("Ignored invalid circuit JSON passed in ?load= parameter.");
        }
      } catch {
        setError("Could not parse circuit JSON passed in ?load= parameter.");
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const activeMeasurements: MeasurementOperation[] = customMeasurements
    ? customMeasurements
    : measureAll
    ? Array.from({ length: qubits }, (_, i) => ({ qubit: i, classical_bit: i }))
    : [];

  const activeCbits = customMeasurements
    ? Math.max(explicitClassicalBits ?? 0, ...customMeasurements.map((m) => m.classical_bit + 1))
    : measureAll
    ? qubits
    : 0;

  const currentIR: CircuitIR = {
    schema_version: 1,
    qubits,
    classical_bits: activeCbits,
    operations,
    measurements: activeMeasurements,
  };

  const gateMeta = GATES.find((g) => g.name === selectedGate) || GATES[0];

  const appendGateOp = (gateName: GateName, tgt: number, ctrl?: number, tgt2?: number) => {
    setError(null);
    if (operations.length >= 128) {
      setError("Circuit reached maximum allowed operations (128). Remove a gate before adding more.");
      return;
    }
    if (tgt < 0 || tgt >= qubits) {
      setError(`Target qubit q${tgt} is out of range for a ${qubits}-qubit circuit.`);
      return;
    }
    const meta = GATES.find((g) => g.name === gateName) || GATES[0];
    let op: GateOperation;
    if (meta.kind === "single") {
      op = { gate: gateName, controls: [], targets: [tgt], parameters: [] };
    } else if (meta.kind === "rotation") {
      const trimmed = theta.trim();
      const val = Number(trimmed);
      if (trimmed === "" || !Number.isFinite(val) || Math.abs(val) > 1e6) {
        setError("Rotation angle θ must be a finite number within [-1e6, 1e6] radians.");
        return;
      }
      op = { gate: gateName, controls: [], targets: [tgt], parameters: [val] };
    } else if (meta.kind === "controlled") {
      const c =
        ctrl !== undefined
          ? ctrl
          : controlQubit >= qubits || controlQubit === tgt
          ? tgt === 0
            ? Math.min(1, qubits - 1)
            : 0
          : controlQubit;
      if (c === tgt || c < 0 || c >= qubits) {
        setError("Need at least 2 qubits with distinct control and target.");
        return;
      }
      op = { gate: gateName, controls: [c], targets: [tgt], parameters: [] };
    } else {
      const s2 =
        tgt2 !== undefined
          ? tgt2
          : secondTarget >= qubits || secondTarget === tgt
          ? tgt === 0
            ? Math.min(1, qubits - 1)
            : 0
          : secondTarget;
      if (tgt === s2 || s2 < 0 || s2 >= qubits) {
        setError("SWAP requires two distinct qubits.");
        return;
      }
      op = { gate: "swap", controls: [], targets: [tgt, s2], parameters: [] };
    }
    pushUndo();
    setOperations((prev) => [...prev, op]);
    markModified();
  };

  const handleRemoveOp = (idx: number) => {
    pushUndo();
    setOperations((prev) => prev.filter((_, i) => i !== idx));
    markModified();
  };

  const handleQubitCountChange = (n: number) => {
    const clamped = Math.max(1, Math.min(8, n));
    if (clamped === qubits) return;
    pushUndo();
    cancelActiveSimulation();
    circuitVersionRef.current += 1;
    setQubits(clamped);
    setCustomMeasurements((prev) => {
      if (!prev) return null;
      const kept = prev.filter((m) => m.qubit < clamped && m.classical_bit < clamped);
      return kept.length > 0 ? kept : null;
    });
    setExplicitClassicalBits((prev) => (prev !== null ? Math.min(prev, clamped) : null));
    setOperations((prev) => prev.filter((op) => [...op.controls, ...op.targets].every((q) => q < clamped)));
    const nextTgt = targetQubit >= clamped ? 0 : targetQubit;
    const nextCtrl = controlQubit >= clamped ? 0 : controlQubit;
    const nextTgt2 = clamped < 2 ? 0 : secondTarget >= clamped ? clamped - 1 : secondTarget;
    setTargetQubit(nextTgt);
    setControlQubit(nextCtrl);
    setSecondTarget(nextTgt2);
    if (clamped >= 2) {
      if ((selectedGate === "cx" || selectedGate === "cz") && nextCtrl === nextTgt) {
        setTargetQubit(nextCtrl === 0 ? 1 : 0);
      } else if (selectedGate === "swap" && nextTgt === nextTgt2) {
        setSecondTarget(nextTgt === 0 ? 1 : 0);
      }
    }
    setSimId(undefined);
    setSimResult(null);
    setStaleCircuit(false);
    setStepIdx(0);
    setError(null);
    setOfflineFallbackNotice(null);
  };

  const runOfflineWithGuard = (
    irToRun: CircuitIR,
    noiseConfig: NoiseConfig | undefined,
    notice: string,
    seq: number,
    startedVersion: number
  ) => {
    try {
      const offlineRes = runOfflineSimulation(irToRun, shots, 42, true, noiseConfig);
      if (seq !== simSeqRef.current) return;
      setSimId(undefined);
      setSimResult(offlineRes);
      setStaleCircuit(circuitVersionRef.current !== startedVersion);
      setStepIdx(offlineRes.steps ? offlineRes.steps.length - 1 : 0);
      setOfflineFallbackNotice(notice);
      setRightTab("results");
    } catch (offlineErr) {
      if (seq !== simSeqRef.current) return;
      setError(offlineErr instanceof Error ? offlineErr.message : "Offline simulation failed.");
    }
  };

  const handleRunSimulation = async (irOverride?: CircuitIR, isManual = false) => {
    if (isManual && inFlightRef.current) return;
    if (activeAbortRef.current) {
      activeAbortRef.current.abort();
      activeAbortRef.current = null;
    }
    const seq = ++simSeqRef.current;
    const startedVersion = circuitVersionRef.current;
    const controller = new AbortController();
    activeAbortRef.current = controller;
    inFlightRef.current = true;
    setRunning(true);
    setError(null);
    const irToRun = irOverride || currentIR;
    const noiseConfig: NoiseConfig | undefined = noiseEnabled
      ? { enabled: true, depolarizing_1q: depol1q, depolarizing_2q: depol2q, readout_error: readoutErr }
      : undefined;

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      if (irToRun.qubits <= OFFLINE_MAX_QUBITS) {
        runOfflineWithGuard(
          irToRun,
          noiseConfig,
          "Offline mode: executed locally with the ≤4q Browser Engine (Aer-aligned Kraus noise — not Qiskit Aer).",
          seq,
          startedVersion
        );
      } else {
        setError(`Offline browser engine supports up to ${OFFLINE_MAX_QUBITS} qubits. Reduce qubits or reconnect for Qiskit Aer.`);
      }
      if (seq === simSeqRef.current) {
        activeAbortRef.current = null;
        inFlightRef.current = false;
        setRunning(false);
      }
      return;
    }

    try {
      const res = await api.simulate(irToRun, shots, undefined, true, noiseConfig, controller.signal);
      if (seq !== simSeqRef.current) return;
      setSimId(res.simulation_id);
      setSimResult(res.result);
      setStaleCircuit(circuitVersionRef.current !== startedVersion);
      setOfflineFallbackNotice(null);
      setStepIdx(res.result.steps ? res.result.steps.length - 1 : 0);
      if (isManual) setRightTab("results");
    } catch (err) {
      if (seq !== simSeqRef.current) return;
      if (err instanceof ApiError && err.errorCode === "USER_ABORTED") return;
      if (err instanceof ApiError && (err.errorCode === "NETWORK_ERROR" || err.errorCode === "TIMEOUT")) {
        if (irToRun.qubits <= OFFLINE_MAX_QUBITS) {
          runOfflineWithGuard(
            irToRun,
            noiseConfig,
            "Backend unreachable — executed locally with the ≤4q Browser Engine (not Qiskit Aer).",
            seq,
            startedVersion
          );
        } else {
          setError(
            `${err.message} (Offline browser engine only supports up to ${OFFLINE_MAX_QUBITS} qubits.)`
          );
        }
      } else {
        setError(err instanceof Error ? err.message : "Simulation failed.");
      }
    } finally {
      if (seq === simSeqRef.current) {
        activeAbortRef.current = null;
        inFlightRef.current = false;
        setRunning(false);
      }
    }
  };

  useEffect(() => {
    if (!autoSimulate) {
      hasAutoMountedRef.current = false;
      return;
    }
    if (!hasAutoMountedRef.current) {
      hasAutoMountedRef.current = true;
    }
    const t = setTimeout(() => {
      handleRunSimulation(currentIR, false);
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoSimulate, qubits, operations, measureAll, customMeasurements, explicitClassicalBits, shots, noiseEnabled, depol1q, depol2q, readoutErr]);

  const handleSaveCircuit = async () => {
    if (saving) return;
    if (!getStoredUser()) {
      setSaveStatus({ msg: "Sign in to save circuits.", isError: true });
      return;
    }
    if (!saveName.trim()) {
      setSaveStatus({ msg: "Enter a circuit name.", isError: true });
      return;
    }
    setSaving(true);
    setSaveStatus(null);
    try {
      const payload = {
        name: saveName.trim(),
        description: `${qubits}-qubit circuit with ${operations.length} gate(s)`,
        circuit_ir: currentIR,
        tags: ["circuit-lab"],
      };
      if (loadedCircuitId) {
        await api.updateCircuit(loadedCircuitId, payload);
        setSaveStatus({ msg: "Updated saved circuit.", isError: false });
      } else {
        const created = await api.saveCircuit(payload);
        setLoadedCircuitId(created.id);
        setSaveStatus({ msg: "Saved to Progress.", isError: false });
      }
    } catch (err) {
      setSaveStatus({ msg: err instanceof Error ? err.message : "Save failed.", isError: true });
    } finally {
      setSaving(false);
    }
  };

  const handleExportIR = () => {
    const blob = new Blob([JSON.stringify(currentIR, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `qlearn-circuit-${qubits}q.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleImportIR = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 256 * 1024) {
      setError("Circuit JSON file exceeds maximum size (256 KB).");
      e.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => setError("Could not read JSON file from disk.");
    reader.onload = () => {
      try {
        const validated = validateLoadedIR(JSON.parse(String(reader.result)));
        if (!validated) {
          setError("Invalid Circuit IR v1 JSON file.");
          return;
        }
        loadCircuitIR(validated, { recordUndo: true });
      } catch {
        setError("Could not parse JSON file.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const steps = simResult?.steps;
  const activeStep = steps && steps[stepIdx] ? steps[stepIdx] : null;
  const qubitLabel = qubits === 1 ? "1 qubit" : `${qubits} qubits`;
  const gateLabel = operations.length === 1 ? "1 gate" : `${operations.length} gates`;
  const showOfflineBanner =
    simResult && (simResult.metadata.sdk === "offline_ts" || offlineFallbackNotice)
      ? offlineFallbackNotice || "Displayed result was computed by the Offline Browser Engine (≤4q TS — not Qiskit Aer)."
      : null;

  return (
    <div className="flex flex-col">
      {/* Compact Utility-First Top Toolbar (Zero marketing hero above the canvas) */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface px-3 pb-2.5 pt-4 sm:px-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <h1 className="mr-2 font-sans text-sm font-semibold text-ink">Circuit Lab</h1>
          <button
            type="button"
            onClick={handleUndo}
            disabled={undoStack.length === 0}
            aria-label="Undo"
            title="Undo"
            className="sci-btn-secondary h-7 px-2 text-xs"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={redoStack.length === 0}
            aria-label="Redo"
            title="Redo"
            className="sci-btn-secondary h-7 px-2 text-xs"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => loadCircuitIR(DEFAULT_BELL_IR, { recordUndo: true })}
            className="sci-btn-secondary h-7 px-2.5 text-xs"
          >
            Bell Preset
          </button>
          <button
            type="button"
            onClick={() =>
              loadCircuitIR(
                {
                  schema_version: 1,
                  qubits,
                  classical_bits: measureAll ? qubits : 0,
                  operations: [],
                  measurements: measureAll
                    ? Array.from({ length: qubits }, (_, i) => ({ qubit: i, classical_bit: i }))
                    : [],
                },
                { recordUndo: true }
              )
            }
            className="sci-btn-secondary h-7 px-2.5 text-xs"
          >
            <RotateCcw className="h-3 w-3" /> Clear
          </button>
          <select
            value={templateChoice}
            onChange={(e) => {
              const key = e.target.value;
              const map: Record<string, { q: number; ops: GateOperation[] }> = {
                bell: { q: 2, ops: DEFAULT_BELL_IR.operations },
                super: { q: 1, ops: [{ gate: "h", controls: [], targets: [0], parameters: [] }] },
                phase: {
                  q: 1,
                  ops: [
                    { gate: "h", controls: [], targets: [0], parameters: [] },
                    { gate: "s", controls: [], targets: [0], parameters: [] },
                  ],
                },
                ghz: {
                  q: 3,
                  ops: [
                    { gate: "h", controls: [], targets: [0], parameters: [] },
                    { gate: "cx", controls: [0], targets: [1], parameters: [] },
                    { gate: "cx", controls: [1], targets: [2], parameters: [] },
                  ],
                },
              };
              const preset = map[key];
              if (preset) {
                loadCircuitIR(
                  {
                    schema_version: 1,
                    qubits: preset.q,
                    classical_bits: preset.q,
                    operations: preset.ops,
                    measurements: Array.from({ length: preset.q }, (_, i) => ({ qubit: i, classical_bit: i })),
                  },
                  { recordUndo: true }
                );
              }
              setTemplateChoice("");
            }}
            aria-label="Load circuit template"
            className="sci-input h-7 px-2 text-xs"
          >
            <option value="">Load template…</option>
            <option value="bell">Bell |Φ+⟩ (2q)</option>
            <option value="super">Superposition |+⟩ (1q)</option>
            <option value="phase">Phase |+i⟩ (1q)</option>
            <option value="ghz">GHZ Network (3q)</option>
          </select>
          <span className="hidden pl-1 font-mono text-[11px] text-ink-subtle xl:inline">
            {qubitLabel} · {gateLabel} · IR v1
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <select
            value={shots}
            onChange={(e) => {
              setShots(Number(e.target.value));
              markModified();
            }}
            aria-label="Shots"
            className="sci-input h-7 px-2 font-mono text-xs"
          >
            <option value={256}>256 shots</option>
            <option value={1024}>1024 shots</option>
            <option value={4096}>4096 shots</option>
          </select>
          <button type="button" onClick={handleExportIR} className="sci-btn-secondary h-7 px-2 text-xs">
            <Download className="h-3 w-3" />
            <span className="hidden sm:inline">Export</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="sci-btn-secondary h-7 px-2 text-xs"
          >
            <Upload className="h-3 w-3" />
            <span className="hidden sm:inline">Import</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={handleImportIR}
          />
          <button
            type="button"
            onClick={() => handleRunSimulation(undefined, true)}
            disabled={running}
            className="sci-btn-primary h-7 px-3 text-xs"
          >
            <Play className="h-3 w-3" />
            {running ? "Simulating…" : "Run"}
          </button>
          {simResult && !running && (
            <button
              type="button"
              onClick={() => {
                setRightTab("results");
                resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
              }}
              className="rounded border border-ok/30 bg-ok-soft px-2 py-1 font-mono text-[11px] font-medium text-ok"
            >
              ✓ {simResult.metadata.runtime_ms} ms
            </button>
          )}
        </div>
      </div>

      {/* Three-Pane Scientific Workbench */}
      <div className="grid min-h-[calc(100vh-105px)] grid-cols-1 lg:grid-cols-[248px_minmax(0,1fr)_390px] xl:grid-cols-[260px_minmax(0,1fr)_420px]">
        {/* LEFT RAIL: Gate Palette, Qubits, Placement & Noise */}
        <aside className="flex flex-col gap-4 border-b border-line bg-surface p-3.5 lg:border-b-0 lg:border-r">
          {/* Qubit count */}
          <div className="flex items-center justify-between border-b border-line pb-3">
            <span className="text-xs font-medium text-ink">Qubits</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={qubits <= 1}
                onClick={() => qubits > 1 && handleQubitCountChange(qubits - 1)}
                aria-label="Remove qubit"
                className="sci-btn-secondary h-7 w-7 text-sm"
              >
                −
              </button>
              <span className="w-6 text-center font-mono text-xs font-semibold text-ink">{qubits}</span>
              <button
                type="button"
                disabled={qubits >= 8}
                onClick={() => qubits < 8 && handleQubitCountChange(qubits + 1)}
                aria-label="Add qubit"
                className="sci-btn-secondary h-7 w-7 text-sm"
              >
                +
              </button>
            </div>
          </div>

          {/* Categorized gate palette */}
          <div className="space-y-3">
            {GATE_CATEGORIES.map((cat) => (
              <div key={cat} className="space-y-1.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">{cat}</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {GATES.filter((g) => g.category === cat).map((g) => {
                    const active = selectedGate === g.name;
                    return (
                      <button
                        key={g.name}
                        type="button"
                        draggable
                        title={`${g.desc} (click to select or drag onto a wire)`}
                        onDragStart={(e) => {
                          setDraggedGate(g.name);
                          e.dataTransfer.setData("text/plain", g.name);
                        }}
                        onDragEnd={() => setDraggedGate(null)}
                        onClick={() => {
                          setSelectedGate(g.name);
                          resolveDistinctPair(g.name, qubits, controlQubit, targetQubit, secondTarget);
                        }}
                        className={`cursor-grab rounded border py-1.5 font-mono text-[11px] font-medium transition active:cursor-grabbing ${
                          active
                            ? "border-accent bg-accent-soft text-accent"
                            : "border-line bg-canvas text-ink hover:border-line-strong hover:bg-subtle"
                        }`}
                      >
                        {g.short}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Gate placement controls */}
          <div className="space-y-2.5 border-t border-line pt-3">
            <div>
              <label htmlFor="cl-selected-gate" className="mb-1 block text-[11px] font-medium text-ink-muted">
                Selected gate
              </label>
              <select
                id="cl-selected-gate"
                aria-label="Selected gate"
                value={selectedGate}
                onChange={(e) => {
                  const g = e.target.value as GateName;
                  setSelectedGate(g);
                  resolveDistinctPair(g, qubits, controlQubit, targetQubit, secondTarget);
                }}
                className="sci-input w-full px-2 py-1.5 text-xs"
              >
                {GATES.map((g) => (
                  <option key={g.name} value={g.name}>
                    {g.label} — {g.desc}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {gateMeta.kind === "controlled" && (
                <div>
                  <label htmlFor="cl-control-qubit" className="mb-1 block text-[11px] font-medium text-ink-muted">
                    Control
                  </label>
                  <select
                    id="cl-control-qubit"
                    aria-label="Control qubit"
                    value={controlQubit}
                    onChange={(e) => {
                      const nextC = Number(e.target.value);
                      setControlQubit(nextC);
                      if (nextC === targetQubit && qubits >= 2) {
                        setTargetQubit(nextC === 0 ? 1 : 0);
                      }
                    }}
                    className="sci-input w-full px-2 py-1.5 font-mono text-xs"
                  >
                    {Array.from({ length: qubits }, (_, i) => (
                      <option key={i} value={i}>
                        q{i}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className={gateMeta.kind === "single" ? "col-span-2" : ""}>
                <label htmlFor="cl-target-qubit" className="mb-1 block text-[11px] font-medium text-ink-muted">
                  Target
                </label>
                <select
                  id="cl-target-qubit"
                  aria-label="Target qubit"
                  value={targetQubit}
                  onChange={(e) => {
                    const nextT = Number(e.target.value);
                    setTargetQubit(nextT);
                    if (gateMeta.kind === "controlled" && nextT === controlQubit && qubits >= 2) {
                      setControlQubit(nextT === 0 ? 1 : 0);
                    } else if (gateMeta.kind === "swap" && nextT === secondTarget && qubits >= 2) {
                      setSecondTarget(nextT === 0 ? 1 : 0);
                    }
                  }}
                  className="sci-input w-full px-2 py-1.5 font-mono text-xs"
                >
                  {Array.from({ length: qubits }, (_, i) => (
                    <option key={i} value={i}>
                      q{i}
                    </option>
                  ))}
                </select>
              </div>

              {gateMeta.kind === "swap" && (
                <div>
                  <label htmlFor="cl-second-target" className="mb-1 block text-[11px] font-medium text-ink-muted">
                    With
                  </label>
                  <select
                    id="cl-second-target"
                    aria-label="Second SWAP qubit"
                    value={secondTarget}
                    onChange={(e) => {
                      const nextS = Number(e.target.value);
                      setSecondTarget(nextS);
                      if (nextS === targetQubit && qubits >= 2) {
                        setTargetQubit(nextS === 0 ? 1 : 0);
                      }
                    }}
                    className="sci-input w-full px-2 py-1.5 font-mono text-xs"
                  >
                    {Array.from({ length: qubits }, (_, i) => (
                      <option key={i} value={i}>
                        q{i}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {gateMeta.kind === "rotation" && (
                <div>
                  <label htmlFor="cl-theta" className="mb-1 block text-[11px] font-medium text-ink-muted">
                    θ (rad)
                  </label>
                  <input
                    id="cl-theta"
                    aria-label="Rotation angle in radians"
                    type="number"
                    step="0.1"
                    value={theta}
                    onChange={(e) => setTheta(e.target.value)}
                    className="sci-input w-full px-2 py-1.5 font-mono text-xs"
                  />
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => appendGateOp(selectedGate, targetQubit)}
              className="sci-btn-secondary w-full py-1.5 text-xs"
            >
              <Plus className="h-3.5 w-3.5" /> Add {gateMeta.label} gate
            </button>
          </div>

          {/* Measurement & Auto-run toggles */}
          <div className="space-y-2 border-t border-line pt-3 text-xs text-ink-muted">
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={measureAll}
                onChange={(e) => {
                  pushUndo();
                  setCustomMeasurements(null);
                  setExplicitClassicalBits(null);
                  setMeasureAll(e.target.checked);
                  markModified();
                }}
                aria-label="Explicitly measure all qubits"
              />
              <span>Explicit Measure All</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={autoSimulate}
                onChange={(e) => setAutoSimulate(e.target.checked)}
                aria-label="Auto-simulate on edit"
              />
              <span>Auto-simulate on edit</span>
            </label>
          </div>

          {/* Collapsible Noise Lab */}
          <div className="border-t border-line pt-3">
            <button
              type="button"
              onClick={() => setNoisePanelOpen((v) => !v)}
              className="flex w-full items-center justify-between text-xs font-medium text-ink"
            >
              <span className="inline-flex items-center gap-1.5">
                <Activity className="h-3.5 w-3.5 text-accent" />
                Noise Model {noiseEnabled ? "(On)" : ""}
              </span>
              {noisePanelOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
            {(noisePanelOpen || noiseEnabled) && (
              <div className="mt-2.5 space-y-2.5 text-[11px] text-ink-muted">
                <label className="flex cursor-pointer items-center gap-2 text-ink">
                  <input
                    type="checkbox"
                    checked={noiseEnabled}
                    onChange={(e) => {
                      setNoiseEnabled(e.target.checked);
                      markModified();
                    }}
                    aria-label="Enable hardware noise simulation"
                  />
                  <span>Enable Aer NoiseModel</span>
                </label>
                {noiseEnabled && (
                  <>
                    <label className="block">
                      <div className="mb-0.5 flex justify-between">
                        <span>1q depolarizing</span>
                        <span className="font-mono text-ink">{(depol1q * 100).toFixed(1)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={0.2}
                        step={0.005}
                        value={depol1q}
                        onChange={(e) => {
                          setDepol1q(Number(e.target.value));
                          markModified();
                        }}
                        aria-label="1-Qubit depolarizing error rate"
                        className="w-full accent-[var(--accent)]"
                      />
                    </label>
                    <label className="block">
                      <div className="mb-0.5 flex justify-between">
                        <span>2q depolarizing</span>
                        <span className="font-mono text-ink">{(depol2q * 100).toFixed(1)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={0.4}
                        step={0.01}
                        value={depol2q}
                        onChange={(e) => {
                          setDepol2q(Number(e.target.value));
                          markModified();
                        }}
                        aria-label="2-Qubit depolarizing error rate"
                        className="w-full accent-[var(--accent)]"
                      />
                    </label>
                    <label className="block">
                      <div className="mb-0.5 flex justify-between">
                        <span>Readout flip</span>
                        <span className="font-mono text-ink">{(readoutErr * 100).toFixed(1)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={0.2}
                        step={0.005}
                        value={readoutErr}
                        onChange={(e) => {
                          setReadoutErr(Number(e.target.value));
                          markModified();
                        }}
                        aria-label="Readout flip error rate"
                        className="w-full accent-[var(--accent)]"
                      />
                    </label>
                  </>
                )}
              </div>
            )}
          </div>
        </aside>

        {/* CENTER CANVAS: Primary Qubit Wires, Sequence Strip, Save & Step Scrubber */}
        <section className="flex min-w-0 flex-col gap-4 bg-canvas p-4 sm:p-5">
          {showOfflineBanner && (
            <div className="flex items-center gap-2 rounded-md border border-warn/30 bg-warn-soft px-3 py-2 text-xs text-warn">
              <WifiOff className="h-3.5 w-3.5 shrink-0" />
              <span>{showOfflineBanner}</span>
            </div>
          )}
          {error && (
            <p className="rounded-md border border-err/25 bg-err-soft px-3 py-2 text-xs text-err">{error}</p>
          )}
          {staleCircuit && (
            <p className="rounded-md border border-warn/30 bg-warn-soft px-3 py-2 text-xs text-warn">
              Circuit or simulation settings modified since last run. Click <strong>Run</strong> to update results and QT grounding.
            </p>
          )}

          {/* Primary Wire Canvas */}
          <div className="rounded-md border border-line bg-surface">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">
              <span className="text-xs font-semibold text-ink">
                Circuit Canvas ({qubitLabel} · {gateLabel})
              </span>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-ink-subtle">
                {customMeasurements && (
                  <span className="rounded border border-line bg-subtle px-2 py-0.5 font-mono text-ink">
                    {customMeasurements.map((m) => `q${m.qubit}→c${m.classical_bit}`).join(", ")}
                  </span>
                )}
                {!customMeasurements && !measureAll && (
                  <span className="rounded border border-warn/30 bg-warn-soft px-2 py-0.5 text-warn">
                    Implicit measure_all() on run
                  </span>
                )}
                <span>Drag gates onto wires · click placed gate to remove</span>
              </div>
            </div>

            <div className="sci-scroll overflow-x-auto px-4 py-5">
              <div className="min-w-[460px] space-y-1.5">
                {Array.from({ length: qubits }, (_, q) => (
                  <div
                    key={q}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const g = (e.dataTransfer.getData("text/plain") || draggedGate) as GateName;
                      if (g && VALID_GATE_NAMES.has(g)) {
                        appendGateOp(g, q);
                      }
                      setDraggedGate(null);
                    }}
                    className="relative flex h-12 items-center gap-2 rounded transition hover:bg-accent-soft/40"
                  >
                    <span className="w-16 shrink-0 font-mono text-xs font-medium text-ink">
                      q{q} <span className="text-ink-subtle">|0⟩</span>
                    </span>
                    <div className="relative flex flex-1 items-center gap-2">
                      <div className="pointer-events-none absolute left-0 right-0 top-1/2 h-px -translate-y-1/2 bg-line-strong" />
                      {operations.length === 0 && q === 0 && (
                        <span className="relative z-10 rounded border border-dashed border-line-strong bg-surface px-2.5 py-1 text-[11px] text-ink-subtle">
                          Drop a gate here or use Add gate
                        </span>
                      )}
                      {operations.map((op, idx) => {
                        const isTarget = op.targets.includes(q);
                        const isControl = op.controls.includes(q);
                        const allQs = [...op.controls, ...op.targets];
                        const minQ = Math.min(...allQs);
                        const maxQ = Math.max(...allQs);
                        const spansWire = allQs.length > 1 && q >= minQ && q <= maxQ;
                        const connectsDown = spansWire && q < maxQ;
                        const connectsUp = spansWire && q > minQ;
                        const isHighlighted = !staleCircuit && activeStep && activeStep.step_index === idx + 1;

                        return (
                          <div
                            key={idx}
                            className="relative z-10 flex h-12 w-14 shrink-0 items-center justify-center"
                          >
                            {connectsUp && (
                              <div className="pointer-events-none absolute left-1/2 top-0 h-1/2 w-[1.5px] -translate-x-1/2 bg-accent" />
                            )}
                            {connectsDown && (
                              <div className="pointer-events-none absolute bottom-0 left-1/2 h-1/2 w-[1.5px] -translate-x-1/2 bg-accent" />
                            )}
                            {isControl ? (
                              <button
                                type="button"
                                onClick={() => handleRemoveOp(idx)}
                                title={`Remove ${op.gate.toUpperCase()} gate`}
                                aria-label={`Remove ${op.gate.toUpperCase()} control at q${q}`}
                                className={`relative z-10 h-3.5 w-3.5 rounded-full bg-accent transition hover:bg-err ${
                                  isHighlighted ? "ring-2 ring-warn ring-offset-2 ring-offset-surface" : ""
                                }`}
                              />
                            ) : isTarget ? (
                              <button
                                type="button"
                                onClick={() => handleRemoveOp(idx)}
                                title={`Remove ${op.gate.toUpperCase()} gate`}
                                aria-label={`Remove ${op.gate.toUpperCase()} at q${q}`}
                                className={`relative z-10 flex h-9 min-w-[2.6rem] flex-col items-center justify-center rounded border bg-surface px-1 font-mono text-[11px] font-semibold transition hover:border-err hover:bg-err-soft hover:text-err ${
                                  op.gate === "cx" || op.gate === "cz" || op.gate === "swap"
                                    ? "border-accent text-accent"
                                    : "border-line-strong text-ink"
                                } ${
                                  isHighlighted ? "ring-2 ring-warn ring-offset-1 ring-offset-surface" : ""
                                }`}
                              >
                                <span>{op.gate === "cx" ? "⊕" : op.gate.toUpperCase()}</span>
                                {op.parameters.length > 0 && (
                                  <span className="text-[8px] font-normal text-ink-subtle">
                                    {op.parameters[0].toFixed(2)}
                                  </span>
                                )}
                              </button>
                            ) : (
                              <span className="h-9 w-1" />
                            )}
                          </div>
                        );
                      })}
                      {(() => {
                        const meas = activeMeasurements.find((m) => m.qubit === q);
                        if (!meas) return null;
                        return (
                          <div
                            title={`Measured into classical bit c${meas.classical_bit}`}
                            className="relative z-10 ml-auto flex h-8 min-w-[2.25rem] shrink-0 items-center justify-center rounded border border-line-strong bg-subtle px-1 font-mono text-[10px] font-semibold text-ink-muted"
                          >
                            {customMeasurements ? `M→c${meas.classical_bit}` : "M"}
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Gate Sequence & Save Bar */}
            <div className="space-y-3 border-t border-line bg-subtle/40 px-4 py-3">
              {operations.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-[11px] text-ink-subtle">Sequence:</span>
                  {operations.map((op, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleRemoveOp(idx)}
                      className="inline-flex items-center gap-1 rounded border border-line bg-surface px-2 py-0.5 font-mono text-[11px] text-ink hover:border-err hover:text-err"
                    >
                      {op.gate.toUpperCase()}({[...op.controls, ...op.targets].join(",")}
                      {op.parameters.length > 0 ? `, θ=${op.parameters[0].toFixed(2)}` : ""})
                      <Trash2 className="h-2.5 w-2.5 opacity-60" />
                    </button>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={saveName}
                  maxLength={150}
                  onChange={(e) => setSaveName(e.target.value)}
                  placeholder="Circuit name to save…"
                  aria-label="Circuit name to save"
                  className="sci-input min-w-[180px] flex-1 px-2.5 py-1.5 text-xs sm:max-w-xs"
                />
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveCircuit}
                  className="sci-btn-secondary px-3 py-1.5 text-xs"
                >
                  <Save className="h-3.5 w-3.5" />
                  {saving ? "Saving…" : loadedCircuitId ? "Update circuit" : "Save circuit"}
                </button>
                {saveStatus && (
                  <span className={`text-xs ${saveStatus.isError ? "text-err" : "text-ok"}`}>
                    {saveStatus.msg}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Step-by-step state scrubber */}
          {steps && steps.length > 0 && activeStep && (
            <div className="space-y-3 rounded-md border border-line bg-surface p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="flex flex-wrap items-center gap-2 text-xs font-semibold text-ink">
                    <span>
                      Step {activeStep.step_index} / {steps.length - 1}: {activeStep.label}
                    </span>
                    {staleCircuit && (
                      <span className="rounded border border-warn/30 bg-warn-soft px-1.5 py-0.5 text-[10px] font-medium uppercase text-warn">
                        Previous run
                      </span>
                    )}
                  </h2>
                  <p className="mt-0.5 text-xs text-ink-muted">{activeStep.narration}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                    disabled={stepIdx === 0}
                    aria-label="Previous gate step"
                    className="sci-btn-secondary p-1"
                  >
                    <SkipBack className="h-3.5 w-3.5" />
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={steps.length - 1}
                    value={stepIdx}
                    onChange={(e) => setStepIdx(Number(e.target.value))}
                    aria-label="Gate step scrubber"
                    className="w-28 accent-[var(--accent)]"
                  />
                  <button
                    type="button"
                    onClick={() => setStepIdx((i) => Math.min(steps.length - 1, i + 1))}
                    disabled={stepIdx === steps.length - 1}
                    aria-label="Next gate step"
                    className="sci-btn-secondary p-1"
                  >
                    <SkipForward className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
                {activeStep.bloch_vectors.map((vec) => (
                  <BlochSphereMini key={vec.qubit} vec={vec} />
                ))}
              </div>
            </div>
          )}
        </section>

        {/* RIGHT INSPECTOR PANEL: Results vs QT Tutor */}
        <aside
          ref={resultsRef}
          className="flex min-w-0 flex-col border-t border-line bg-surface lg:border-l lg:border-t-0"
        >
          <div className="flex border-b border-line px-3">
            <button
              type="button"
              onClick={() => setRightTab("results")}
              className={`border-b-2 px-3 py-2.5 text-xs font-medium transition ${
                rightTab === "results"
                  ? "border-accent text-accent"
                  : "border-transparent text-ink-muted hover:text-ink"
              }`}
            >
              Simulation Results
            </button>
            <button
              type="button"
              onClick={() => setRightTab("tutor")}
              className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-medium transition ${
                rightTab === "tutor"
                  ? "border-accent text-accent"
                  : "border-transparent text-ink-muted hover:text-ink"
              }`}
            >
              <Bot className="h-3.5 w-3.5" /> QT Tutor
            </button>
          </div>

          <div className="sci-scroll flex-1 overflow-y-auto p-3.5">
            {rightTab === "results" ? (
              simResult ? (
                <SimulationResults result={simResult} compact />
              ) : (
                <div className="space-y-2 rounded-md border border-dashed border-line-strong bg-canvas p-6 text-center text-xs text-ink-muted">
                  <p className="font-medium text-ink">No simulation executed yet</p>
                  <p>
                    Click <strong>Run</strong> in the toolbar to execute your circuit on Qiskit Aer and inspect the statevector, probabilities, counts, and reduced Bloch spheres.
                  </p>
                </div>
              )
            ) : (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <p className="text-[10.5px] font-medium uppercase tracking-wider text-ink-subtle">
                    Quick prompts
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      "Explain what just happened",
                      "Why did the Bloch vector move?",
                      "Why are the probabilities like this?",
                    ].map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => setQtPrompt(prompt)}
                        className={`rounded-md border px-2 py-1 text-[11px] transition ${
                          qtPrompt === prompt
                            ? "border-accent bg-accent-soft text-accent"
                            : "border-line bg-canvas text-ink-muted hover:border-line-strong hover:text-ink"
                        }`}
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
                <MentorDrawer
                  circuit={currentIR}
                  simulationId={simId}
                  staleCircuit={staleCircuit}
                  compact
                  defaultQuestion={qtPrompt}
                />
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

export default function CircuitLabPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-ink-muted">Loading Circuit Lab…</p>}>
      <CircuitLabContent />
    </Suspense>
  );
}
