"""Applied QAOA 'Quantum for Your City' weighted MaxCut impact scenarios.

Runs genuine Qiskit Statevector evaluations inside SciPy COBYLA and compares
the QAOA solution directly against exact classical brute-force optimum.
"""

from typing import Any, Dict, List
import numpy as np
from qiskit import QuantumCircuit
from qiskit.quantum_info import SparsePauliOp, Statevector
from scipy.optimize import minimize

from app.quantum.simulator import acquire_simulation_slot


IMPACT_SCENARIOS: List[Dict[str, Any]] = [
    {
        "slug": "rural-vaccine-routing",
        "title": "Rural Vaccine Cold-Chain Partition",
        "sdg": "SDG 3 & 9 · Good Health & Infrastructure",
        "summary": "Split 4 rural clinic hubs across 2 independent solar cold-chain delivery vans to maximize high-demand inter-van coverage and avoid route bottlenecks.",
        "nodes": [
            {"id": 0, "label": "PHC North", "x": 90, "y": 55},
            {"id": 1, "label": "East Depot", "x": 270, "y": 55},
            {"id": 2, "label": "River Hub", "x": 270, "y": 175},
            {"id": 3, "label": "Hill Clinic", "x": 90, "y": 175},
        ],
        "edges": [
            {"u": 0, "v": 1, "weight": 3.0, "label": "3h road"},
            {"u": 1, "v": 2, "weight": 2.0, "label": "2h bridge"},
            {"u": 2, "v": 3, "weight": 4.0, "label": "4h ridge"},
            {"u": 3, "v": 0, "weight": 2.0, "label": "2h trail"},
            {"u": 0, "v": 2, "weight": 1.0, "label": "1h bypass"},
        ],
        "group_labels": {"0": "Van A (North)", "1": "Van B (South)"},
    },
    {
        "slug": "solar-microgrid-balancing",
        "title": "Village Solar Microgrid Peak Balancing",
        "sdg": "SDG 7 & 13 · Clean Energy & Climate",
        "summary": "Assign 4 village feeders across two staggered solar battery inverters so heavily coupled peak loads run on opposite phases, cutting blackout risk.",
        "nodes": [
            {"id": 0, "label": "Water Pump", "x": 90, "y": 55},
            {"id": 1, "label": "Grain Mill", "x": 270, "y": 55},
            {"id": 2, "label": "School Lab", "x": 270, "y": 175},
            {"id": 3, "label": "Cold Store", "x": 90, "y": 175},
        ],
        "edges": [
            {"u": 0, "v": 1, "weight": 5.0, "label": "5 kW conflict"},
            {"u": 1, "v": 2, "weight": 2.0, "label": "2 kW conflict"},
            {"u": 2, "v": 3, "weight": 3.0, "label": "3 kW conflict"},
            {"u": 3, "v": 0, "weight": 4.0, "label": "4 kW conflict"},
        ],
        "group_labels": {"0": "Inverter Phase A", "1": "Inverter Phase B"},
    },
    {
        "slug": "disaster-shift-scheduling",
        "title": "Emergency Response Shift Assignment",
        "sdg": "SDG 11 · Resilient Communities",
        "summary": "Divide 3 emergency field teams across Day vs. Night shifts to separate overlapping equipment/skill dependencies and maintain continuous coverage.",
        "nodes": [
            {"id": 0, "label": "Medical Unit", "x": 180, "y": 42},
            {"id": 1, "label": "Comms Crew", "x": 90, "y": 170},
            {"id": 2, "label": "Drone Recon", "x": 270, "y": 170},
        ],
        "edges": [
            {"u": 0, "v": 1, "weight": 3.0, "label": "shared radio"},
            {"u": 1, "v": 2, "weight": 2.0, "label": "shared battery"},
            {"u": 2, "v": 0, "weight": 2.0, "label": "overlap zone"},
        ],
        "group_labels": {"0": "Day Shift", "1": "Night Shift"},
    },
]


def get_impact_scenario(slug: str) -> Dict[str, Any] | None:
    return next((s for s in IMPACT_SCENARIOS if s["slug"] == slug), None)


def _classical_brute_force_maxcut(n: int, edges: List[Dict[str, Any]]) -> tuple[float, List[str]]:
    best_val = -1.0
    best_bits: List[str] = []
    for mask in range(1 << n):
        # Canonical q0_left bitstring
        bits = format(mask, f"0{n}b")
        val = 0.0
        for e in edges:
            if bits[e["u"]] != bits[e["v"]]:
                val += float(e["weight"])
        if val > best_val + 1e-9:
            best_val = val
            best_bits = [bits]
        elif abs(val - best_val) <= 1e-9:
            best_bits.append(bits)
    return best_val, best_bits


def solve_impact_scenario_qaoa(
    slug: str,
    depth_p: int = 2,
    max_iter: int = 60,
) -> Dict[str, Any]:
    scenario = get_impact_scenario(slug)
    if not scenario:
        raise ValueError(f"Unknown impact scenario: {slug}")

    n = len(scenario["nodes"])
    edges = scenario["edges"]
    p = max(1, min(depth_p, 2))

    # Build Qiskit SparsePauliOp (Qiskit little-endian: qubit i is index n-1-i)
    pauli_terms = []
    total_w = 0.0
    for e in edges:
        w = float(e["weight"])
        total_w += w
        chars = ["I"] * n
        chars[n - 1 - e["u"]] = "Z"
        chars[n - 1 - e["v"]] = "Z"
        pauli_terms.append(("".join(chars), -0.5 * w))
    pauli_terms.append(("I" * n, 0.5 * total_w))
    cost_op = SparsePauliOp.from_list(pauli_terms)

    exact_opt, optimal_bitstrings = _classical_brute_force_maxcut(n, edges)
    history: List[Dict[str, float]] = []

    def _run_circuit(params: np.ndarray) -> Statevector:
        gammas = params[:p]
        betas = params[p:]
        qc = QuantumCircuit(n)
        for q in range(n):
            qc.h(q)
        for layer in range(p):
            g = float(gammas[layer])
            b = float(betas[layer])
            for e in edges:
                w = float(e["weight"])
                u, v = int(e["u"]), int(e["v"])
                qc.cx(u, v)
                qc.rz(-g * w, v)
                qc.cx(u, v)
            for q in range(n):
                qc.rx(2.0 * b, q)
        return Statevector.from_instruction(qc)

    def _objective(params: np.ndarray) -> float:
        sv = _run_circuit(params)
        val = float(np.real(sv.expectation_value(cost_op)))
        history.append({"iteration": len(history) + 1, "value": round(val, 5)})
        return -val

    # Exact RZ(-gamma * w) phase matches exp(-i * gamma * H_C); scale initial gamma accordingly
    x0 = np.concatenate([np.full(p, 0.225), np.full(p, 0.35)])
    with acquire_simulation_slot(timeout=3.0):
        res = minimize(
            _objective,
            x0=x0,
            method="COBYLA",
            options={"maxiter": max(10, min(max_iter, 100)), "rhobeg": 0.45},
        )
        sv_final = _run_circuit(res.x)
        expected_cut = float(np.real(sv_final.expectation_value(cost_op)))

    # Extract top bitstrings in canonical q0_left ordering
    probs: Dict[str, float] = {}
    for idx_qiskit, amp in enumerate(sv_final.data):
        bits = format(idx_qiskit, f"0{n}b")[::-1]
        probs[bits] = float(abs(amp) ** 2)
    ranked = sorted(probs.items(), key=lambda kv: kv[1], reverse=True)
    best_bitstring, best_prob = ranked[0]
    best_assignment_cut = sum(
        float(e["weight"]) for e in edges if best_bitstring[e["u"]] != best_bitstring[e["v"]]
    )
    opt_prob = sum(probs.get(b, 0.0) for b in optimal_bitstrings)

    return {
        "scenario": scenario,
        "optimizer": f"QAOA (p={p}) + SciPy COBYLA",
        "iterations": len(history),
        "history": history,
        "expected_cut_value": round(expected_cut, 4),
        "exact_classical_optimum": round(exact_opt, 4),
        "approximation_ratio": round(expected_cut / exact_opt, 4) if exact_opt > 0 else 1.0,
        "optimal_bitstrings_classical": optimal_bitstrings,
        "probability_of_exact_optimum": round(opt_prob, 4),
        "recommended_bitstring": best_bitstring,
        "recommended_bitstring_prob": round(best_prob, 4),
        "recommended_cut_value": round(best_assignment_cut, 4),
        "top_states": [{"bits": b, "probability": round(pr, 4), "is_optimal": b in optimal_bitstrings} for b, pr in ranked[:6]],
    }
