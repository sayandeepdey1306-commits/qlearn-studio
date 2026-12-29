"""Seed data for QLearn AI: 11 progressive lessons, 3 quizzes, and 4 hands-on challenges."""

from sqlalchemy.orm import Session
from app.core.config import get_settings
from app.core.security import hash_password
from app.models.models import Lesson, Quiz, Challenge, User


LESSONS_DATA = [
    {
        "slug": "classical-bits-vs-qubits",
        "order_index": 1,
        "title": "Classical Bits vs. Qubits",
        "difficulty": "Beginner",
        "duration_minutes": 8,
        "objective": "Distinguish deterministic classical bits (0 or 1) from quantum bits (qubits) represented as unit vectors in a 2D complex Hilbert space.",
        "intro": "Every classical computer stores information in bits that are strictly 0 or 1. Quantum computers use qubits, which obey the rules of quantum mechanics. Notably, in 2019 Google's Sycamore processor completed a specialized random circuit sampling task in ~200 seconds vs. classical supercomputer estimates often cited around ~10,000 years (subsequent classical algorithms narrowed that gap, showing why rigorous benchmarking matters). Platforms like QLearn AI also align with India's National Quantum Mission goal of building a quantum-ready workforce without requiring physical hardware in every college lab.",
        "concept_explanation": "A classical bit is like a light switch: either OFF (0) or ON (1). A qubit can exist in a linear combination (superposition) of both basis states |0⟩ and |1⟩ until it is measured, at which point it yields a single classical outcome 0 or 1.",
        "math_explanation": "A pure qubit state is a unit vector |ψ⟩ = α|0⟩ + β|1⟩ ∈ ℂ², where α, β ∈ ℂ satisfy the normalization condition |α|² + |β|² = 1.",
        "analogy_vs_math_note": "Analogy: A spinning coin or a point on a globe. Exact Math: A normalized vector in ℂ² with complex probability amplitudes α and β (a classical coin has no complex phase and cannot interfere).",
        "practical_example": "Initialize 1 qubit in |0⟩ (100% probability of 0) and apply an X gate to flip it deterministically to |1⟩.",
        "misconceptions": [
            "A qubit is NOT simply a classical bit that is secretly 0 or 1 before we look.",
            "Measuring a qubit does not reveal α and β directly; a single measurement returns only one bit (0 or 1)."
        ],
        "knowledge_check": {
            "question": "What mathematical condition must the complex amplitudes α and β of a valid single-qubit state |ψ⟩ = α|0⟩ + β|1⟩ satisfy?",
            "options": ["α + β = 1", "|α|² + |β|² = 1", "α × β = 0", "|α| + |β| = 1"],
            "correct_index": 1,
            "explanation": "By the Born rule, |α|² and |β|² are measurement probabilities, so they must sum to 1."
        },
        "starter_circuit": {
            "schema_version": 1,
            "qubits": 1,
            "classical_bits": 1,
            "operations": [{"gate": "x", "controls": [], "targets": [0], "parameters": []}],
            "measurements": [{"qubit": 0, "classical_bit": 0}],
        },
    },
    {
        "slug": "quantum-state-notation",
        "order_index": 2,
        "title": "Quantum State Notation (Dirac Bra-Ket)",
        "difficulty": "Beginner",
        "duration_minutes": 10,
        "objective": "Read and write computational basis states |0⟩, |1⟩, |+⟩, |−⟩ in Dirac notation and column vector form.",
        "intro": "Physicists and quantum engineers use Dirac's compact ket notation |ψ⟩ to represent quantum state vectors cleanly.",
        "concept_explanation": "The computational basis states are |0⟩ = [1, 0]ᵀ and |1⟩ = [0, 1]ᵀ. Together they form an orthonormal basis for a single qubit. Any pure state is written as α|0⟩ + β|1⟩.",
        "math_explanation": "|0⟩ = [1, 0]ᵀ, |1⟩ = [0, 1]ᵀ, |+⟩ = (|0⟩ + |1⟩)/√2, |−⟩ = (|0⟩ − |1⟩)/√2. Inner product ⟨0|1⟩ = 0 and ⟨0|0⟩ = 1.",
        "analogy_vs_math_note": "Analogy: |0⟩ and |1⟩ are like North and South directions on a coordinate grid. Exact Math: Orthonormal basis vectors in ℂ² with Hermitian inner product ⟨φ|ψ⟩.",
        "practical_example": "Apply H to |0⟩ to construct |+⟩ = (|0⟩ + |1⟩)/√2, then apply Z to obtain |−⟩ = (|0⟩ − |1⟩)/√2.",
        "misconceptions": [
            "The symbol |0⟩ is NOT the zero vector [0, 0]ᵀ; it is the unit vector [1, 0]ᵀ."
        ],
        "knowledge_check": {
            "question": "Which column vector represents the computational basis state |1⟩?",
            "options": ["[1, 0]ᵀ", "[0, 1]ᵀ", "[1, 1]ᵀ", "[0, 0]ᵀ"],
            "correct_index": 1,
            "explanation": "|0⟩ corresponds to [1, 0]ᵀ and |1⟩ corresponds to [0, 1]ᵀ."
        },
        "starter_circuit": {
            "schema_version": 1,
            "qubits": 1,
            "classical_bits": 1,
            "operations": [
                {"gate": "h", "controls": [], "targets": [0], "parameters": []},
                {"gate": "z", "controls": [], "targets": [0], "parameters": []},
            ],
            "measurements": [{"qubit": 0, "classical_bit": 0}],
        },
    },
    {
        "slug": "superposition",
        "order_index": 3,
        "title": "Superposition & the Hadamard Gate",
        "difficulty": "Beginner",
        "duration_minutes": 10,
        "objective": "Understand how the Hadamard gate creates equal superposition and how phase differentiates |+⟩ from |−⟩.",
        "intro": "Superposition allows a qubit to exist in a coherent combination of |0⟩ and |1⟩ simultaneously.",
        "concept_explanation": "Applying a Hadamard gate (H) to |0⟩ produces |+⟩ = (|0⟩ + |1⟩)/√2. Measuring |+⟩ yields 0 half the time and 1 half the time. Crucially, the amplitudes remain coherent until measurement.",
        "math_explanation": "H = (1/√2)[[1, 1], [1, -1]]. H|0⟩ = (|0⟩ + |1⟩)/√2 and H|1⟩ = (|0⟩ − |1⟩)/√2.",
        "analogy_vs_math_note": "Analogy: Tilting a vertical vector halfway to the equator. Exact Math: A unitary transformation H with H† = H and H² = I.",
        "practical_example": "Run a single H gate on q0 for 1024 shots in Circuit Lab and compare ideal 50%/50% probabilities with finite-shot measurement counts.",
        "misconceptions": [
            "Superposition does NOT mean a quantum computer simply tries all answers in parallel and prints the right one; interference is required."
        ],
        "knowledge_check": {
            "question": "What are the ideal measurement probabilities of H|0⟩ in the computational basis?",
            "options": ["100% for 0, 0% for 1", "50% for 0, 50% for 1", "25% for 0, 75% for 1", "0% for 0, 100% for 1"],
            "correct_index": 1,
            "explanation": "Both amplitudes have magnitude 1/√2, so P(0) = P(1) = (1/√2)² = 0.5."
        },
        "starter_circuit": {
            "schema_version": 1,
            "qubits": 1,
            "classical_bits": 1,
            "operations": [{"gate": "h", "controls": [], "targets": [0], "parameters": []}],
            "measurements": [{"qubit": 0, "classical_bit": 0}],
        },
    },
    {
        "slug": "measurement",
        "order_index": 4,
        "title": "Quantum Measurement & Collapse",
        "difficulty": "Beginner",
        "duration_minutes": 10,
        "objective": "Apply the Born rule to predict measurement outcomes and distinguish ideal probabilities from finite-shot sampling.",
        "intro": "Measurement is the bridge between the quantum statevector and classical bits we can read.",
        "concept_explanation": "When you measure |ψ⟩ = α|0⟩ + β|1⟩ in the Z-basis, you observe 0 with probability |α|² and 1 with probability |β|². In a real experiment or shot-based simulator, repeating the circuit 1024 times yields stochastic counts around the ideal probability.",
        "math_explanation": "P(0) = |⟨0|ψ⟩|² = |α|², P(1) = |⟨1|ψ⟩|² = |β|². Post-measurement state collapses to the observed eigenstate.",
        "analogy_vs_math_note": "Analogy: Rolling a weighted die many times to estimate its true bias. Exact Math: Projective measurement with projectors P₀ = |0⟩⟨0| and P₁ = |1⟩⟨1|.",
        "practical_example": "Rotate q0 with RY(π/3) so P(0) = cos²(π/6) = 75% and P(1) = 25%, then run 1024 shots.",
        "misconceptions": [
            "Expecting 1024 shots of H|0⟩ to always give exactly 512 zeros and 512 ones — finite shots have binomial variance σ = √(N·p·(1-p)) ≈ 16."
        ],
        "knowledge_check": {
            "question": "If |ψ⟩ = √(3/4)|0⟩ + (1/2)|1⟩, what is the probability of measuring 1?",
            "options": ["0.50", "0.25", "0.75", "0.125"],
            "correct_index": 1,
            "explanation": "P(1) = |β|² = (1/2)² = 0.25 (25%)."
        },
        "starter_circuit": {
            "schema_version": 1,
            "qubits": 1,
            "classical_bits": 1,
            "operations": [{"gate": "ry", "controls": [], "targets": [0], "parameters": [1.047198]}],
            "measurements": [{"qubit": 0, "classical_bit": 0}],
        },
    },
    {
        "slug": "probability-amplitudes",
        "order_index": 5,
        "title": "Probability Amplitudes & Phase",
        "difficulty": "Beginner",
        "duration_minutes": 12,
        "objective": "Distinguish global phase (unobservable) from relative phase (physically observable via interference).",
        "intro": "Unlike classical probabilities, quantum amplitudes can be negative or complex numbers.",
        "concept_explanation": "Two states |+⟩ = (|0⟩ + |1⟩)/√2 and |−⟩ = (|0⟩ − |1⟩)/√2 have the exact same Z-basis probabilities (50%/50%), yet they are orthogonal! Their relative minus sign becomes observable as soon as another gate (like H) interferes them.",
        "math_explanation": "Global phase e^{iγ}|ψ⟩ yields identical measurement statistics for all observables. Relative phase |0⟩ + e^{iφ}|1⟩ changes the azimuthal angle φ on the Bloch sphere.",
        "analogy_vs_math_note": "Analogy: Two waves of the same height can be in-sync or out-of-sync. Exact Math: Complex phase factor e^{iφ} in polar form r·e^{iφ}.",
        "practical_example": "Apply H -> Z -> H to |0⟩. The Z gate flips the relative phase from + to −, causing the second H to output |1⟩ with 100% probability!",
        "misconceptions": [
            "Thinking relative phase doesn't matter because Z-basis probabilities look identical before interference."
        ],
        "knowledge_check": {
            "question": "What is the output state of applying H, then Z, then H to |0⟩?",
            "options": ["|0⟩", "|1⟩", "|+⟩", "|−⟩"],
            "correct_index": 1,
            "explanation": "H|0⟩ = |+⟩, Z|+⟩ = |−⟩, and H|−⟩ = |1⟩."
        },
        "starter_circuit": {
            "schema_version": 1,
            "qubits": 1,
            "classical_bits": 1,
            "operations": [
                {"gate": "h", "controls": [], "targets": [0], "parameters": []},
                {"gate": "z", "controls": [], "targets": [0], "parameters": []},
                {"gate": "h", "controls": [], "targets": [0], "parameters": []},
            ],
            "measurements": [{"qubit": 0, "classical_bit": 0}],
        },
    },
    {
        "slug": "quantum-gates",
        "order_index": 6,
        "title": "Quantum Gates & Unitary Operations",
        "difficulty": "Beginner",
        "duration_minutes": 12,
        "objective": "Master single-qubit Pauli (X, Y, Z), phase (S, T), Hadamard (H), and rotation (RX, RY, RZ) gates.",
        "intro": "Quantum gates are reversible unitary matrices that rotate statevectors on the Bloch sphere.",
        "concept_explanation": "Every quantum gate U satisfies U†U = I, preserving total probability. X, Y, Z rotate by π around the X, Y, Z axes; S rotates by π/2 around Z; T rotates by π/4 around Z; RX(θ), RY(θ), RZ(θ) rotate by arbitrary angles θ.",
        "math_explanation": "X=[[0,1],[1,0]], Y=[[0,-i],[i,0]], Z=[[1,0],[0,-1]], S=diag(1,i), T=diag(1,e^{iπ/4}), RY(θ)=[[cos(θ/2),-sin(θ/2)],[sin(θ/2),cos(θ/2)]].",
        "analogy_vs_math_note": "Analogy: Precision 3D rotations of a needle inside a sphere. Exact Math: Elements of the unitary group U(2).",
        "practical_example": "Apply RY(π/2) to |0⟩ and compare with H|0⟩ — both land on |+⟩ with Bloch vector (1, 0, 0).",
        "misconceptions": [
            "Quantum gates cannot erase information like classical AND/OR gates; all unitary gates are strictly reversible."
        ],
        "knowledge_check": {
            "question": "Which gate applies a π/2 phase shift around the Z axis (mapping |1⟩ -> i|1⟩)?",
            "options": ["X gate", "S gate", "H gate", "SWAP gate"],
            "correct_index": 1,
            "explanation": "The S (Phase) gate is diag(1, i) = RZ(π/2) up to global phase."
        },
        "starter_circuit": {
            "schema_version": 1,
            "qubits": 1,
            "classical_bits": 1,
            "operations": [
                {"gate": "h", "controls": [], "targets": [0], "parameters": []},
                {"gate": "s", "controls": [], "targets": [0], "parameters": []},
            ],
            "measurements": [{"qubit": 0, "classical_bit": 0}],
        },
    },
    {
        "slug": "quantum-circuits",
        "order_index": 7,
        "title": "Reading & Building Quantum Circuits",
        "difficulty": "Beginner",
        "duration_minutes": 10,
        "objective": "Translate wire diagrams into matrix products and track left-to-right gate execution order.",
        "intro": "Quantum circuits read left to right in time, with each horizontal wire representing one qubit.",
        "concept_explanation": "Gates placed earlier (left) act on the state first. Note that in matrix multiplication order, applying U₁ then U₂ computes U₂(U₁|ψ⟩).",
        "math_explanation": "Circuit [U₁ -> U₂ -> U₃] on |ψ₀⟩ produces |ψ_out⟩ = U₃ U₂ U₁ |ψ₀⟩. Parallel gates on separate wires act via tensor product U_A ⊗ U_B.",
        "analogy_vs_math_note": "Analogy: Musical notes on a staff read left to right across instruments. Exact Math: Ordered composition of unitary operators on (ℂ²)^{⊗n}.",
        "practical_example": "Build a 2-qubit circuit with X on q0 and H on q1, then verify the output distribution |10⟩ (50%) and |11⟩ (50%).",
        "misconceptions": [
            "Confusing circuit order (left-to-right) with matrix multiplication order (right-to-left)."
        ],
        "knowledge_check": {
            "question": "In a 2-qubit circuit (q0-left convention), if we apply X to q0 and nothing to q1 starting from |00⟩, what state do we get?",
            "options": ["|01⟩", "|10⟩", "|11⟩", "|00⟩"],
            "correct_index": 1,
            "explanation": "q0 flips from 0 to 1 while q1 stays 0, giving |q0 q1⟩ = |10⟩."
        },
        "starter_circuit": {
            "schema_version": 1,
            "qubits": 2,
            "classical_bits": 2,
            "operations": [
                {"gate": "x", "controls": [], "targets": [0], "parameters": []},
                {"gate": "h", "controls": [], "targets": [1], "parameters": []},
            ],
            "measurements": [
                {"qubit": 0, "classical_bit": 0},
                {"qubit": 1, "classical_bit": 1},
            ],
        },
    },
    {
        "slug": "quantum-entanglement",
        "order_index": 8,
        "title": "Quantum Entanglement & Bell States",
        "difficulty": "Intermediate",
        "duration_minutes": 12,
        "objective": "Construct the Bell state |Φ+⟩ = (|00⟩ + |11⟩)/√2 using H and CNOT and verify entanglement via reduced Bloch vectors.",
        "intro": "Entanglement links multiple qubits so tightly that their joint state cannot be described as separate individual qubits.",
        "concept_explanation": "Applying H to q0 creates (|00⟩ + |10⟩)/√2. Applying CNOT(control=q0, target=q1) flips q1 only when q0 is 1, yielding (|00⟩ + |11⟩)/√2. Measuring q0 and q1 always gives matching outcomes (00 or 11), never 01 or 10!",
        "math_explanation": "|Φ+⟩ = CNOT(H ⊗ I)|00⟩ = (|00⟩ + |11⟩)/√2. Its single-qubit reduced density matrix is ρ₀ = Tr₁(|Φ+⟩⟨Φ+|) = I/2, which has Bloch radius 0 (maximally mixed).",
        "analogy_vs_math_note": "Analogy: Two magic coins that always land on the same face. Exact Math: Non-separable state vector in ℂ⁴ that cannot be written as |a⟩ ⊗ |b⟩.",
        "practical_example": "Run the Bell state circuit in Circuit Lab and observe 00 (~50%), 11 (~50%), 01 (0%), 10 (0%), and Bloch radius = 0.0 on both qubits.",
        "misconceptions": [
            "Entanglement does NOT allow faster-than-light communication — Bob's local statistics remain 50/50 until Alice sends classical bits."
        ],
        "knowledge_check": {
            "question": "For the Bell state (|00⟩ + |11⟩)/√2, which measurement outcomes are possible in an ideal noiseless simulation?",
            "options": ["Only 00 and 11", "Only 01 and 10", "All four (00, 01, 10, 11) equally", "Only 11"],
            "correct_index": 0,
            "explanation": "Amplitudes for |01⟩ and |10⟩ are strictly 0; only |00⟩ and |11⟩ have non-zero probability (50% each)."
        },
        "starter_circuit": {
            "schema_version": 1,
            "qubits": 2,
            "classical_bits": 2,
            "operations": [
                {"gate": "h", "controls": [], "targets": [0], "parameters": []},
                {"gate": "cx", "controls": [0], "targets": [1], "parameters": []},
            ],
            "measurements": [
                {"qubit": 0, "classical_bit": 0},
                {"qubit": 1, "classical_bit": 1},
            ],
        },
    },
    {
        "slug": "quantum-interference",
        "order_index": 9,
        "title": "Quantum Interference",
        "difficulty": "Intermediate",
        "duration_minutes": 12,
        "objective": "Explain how constructive and destructive amplitude interference powers quantum algorithms.",
        "intro": "Interference is the engine behind quantum speedups: amplifying correct answers while cancelling wrong ones.",
        "concept_explanation": "If you apply H to |0⟩ you get 50/50 randomness. If you apply a second H *without* measuring in between, the two paths to |1⟩ have opposite signs (+1/2 and −1/2) and cancel completely, while the two paths to |0⟩ add (+1/2 and +1/2 = 1)!",
        "math_explanation": "H(H|0⟩) = H((|0⟩ + |1⟩)/√2) = (1/2)(|0⟩+|1⟩) + (1/2)(|0⟩−|1⟩) = 1·|0⟩ + 0·|1⟩ = |0⟩.",
        "analogy_vs_math_note": "Analogy: Noise-cancelling headphones cancelling unwanted sound waves. Exact Math: Linear addition of complex probability amplitudes before squaring.",
        "practical_example": "Run H -> H on q0 and verify P(0) = 1.00 (100%).",
        "misconceptions": [
            "Thinking two 50/50 operations must stay 50/50 — that is true for classical probabilities, NOT for quantum amplitudes."
        ],
        "knowledge_check": {
            "question": "Why does applying two Hadamard gates in a row to |0⟩ return |0⟩ with 100% probability?",
            "options": [
                "The second H gate is ignored",
                "Amplitudes for |1⟩ destructively interfere (+1/2 − 1/2 = 0) while |0⟩ constructively interferes",
                "Measurement resets the qubit",
                "H is the identity matrix"
            ],
            "correct_index": 1,
            "explanation": "Destructive interference cancels |1⟩ and constructive interference reinforces |0⟩."
        },
        "starter_circuit": {
            "schema_version": 1,
            "qubits": 1,
            "classical_bits": 1,
            "operations": [
                {"gate": "h", "controls": [], "targets": [0], "parameters": []},
                {"gate": "h", "controls": [], "targets": [0], "parameters": []},
            ],
            "measurements": [{"qubit": 0, "classical_bit": 0}],
        },
    },
    {
        "slug": "multi-qubit-systems",
        "order_index": 10,
        "title": "Multi-Qubit Systems & Tensor Products",
        "difficulty": "Intermediate",
        "duration_minutes": 14,
        "objective": "Compute multi-qubit state space dimensions (2ⁿ) and apply CNOT, CZ, and SWAP gates cleanly.",
        "intro": "Adding each new qubit doubles the size of the quantum statevector.",
        "concept_explanation": "An n-qubit register spans a 2ⁿ-dimensional complex vector space. Three qubits have 8 amplitudes (|000⟩ to |111⟩); eight qubits have 256 amplitudes. Multi-qubit gates like CNOT, CZ, and SWAP couple wires together.",
        "math_explanation": "State space is (ℂ²)^{⊗n} ≅ ℂ^{2^n}. For product states, |a⟩ ⊗ |b⟩ = |ab⟩. A 3-qubit GHZ state is (|000⟩ + |111⟩)/√2.",
        "analogy_vs_math_note": "Analogy: Exponentially growing configuration space. Exact Math: Kronecker (tensor) product of Hilbert spaces.",
        "practical_example": "Construct a 3-qubit GHZ state using H(0), CX(0,1), CX(1,2) and observe 50% |000⟩ and 50% |111⟩.",
        "misconceptions": [
            "Assuming n qubits require only 2n parameters — entangled n-qubit states require 2ⁿ complex amplitudes."
        ],
        "knowledge_check": {
            "question": "How many complex basis amplitudes describe a general 4-qubit pure quantum state?",
            "options": ["4", "8", "16", "32"],
            "correct_index": 2,
            "explanation": "An n-qubit state has 2ⁿ computational basis states: 2⁴ = 16."
        },
        "starter_circuit": {
            "schema_version": 1,
            "qubits": 3,
            "classical_bits": 3,
            "operations": [
                {"gate": "h", "controls": [], "targets": [0], "parameters": []},
                {"gate": "cx", "controls": [0], "targets": [1], "parameters": []},
                {"gate": "cx", "controls": [1], "targets": [2], "parameters": []},
            ],
            "measurements": [
                {"qubit": 0, "classical_bit": 0},
                {"qubit": 1, "classical_bit": 1},
                {"qubit": 2, "classical_bit": 2},
            ],
        },
    },
    {
        "slug": "quantum-algorithms",
        "order_index": 11,
        "title": "Introduction to Quantum Algorithms",
        "difficulty": "Intermediate",
        "duration_minutes": 15,
        "objective": "Connect superposition, phase kickback, entanglement, interference, and variational loops to Deutsch-Jozsa, Bernstein-Vazirani, Grover's Search, Quantum Teleportation, QAOA, and VQE.",
        "intro": "Quantum algorithms combine all the building blocks you have mastered to outperform classical algorithms on structured problems.",
        "concept_explanation": "Most foundational quantum algorithms follow a clear pattern: (1) Prepare uniform superposition with H gates, (2) Apply a problem-specific oracle that marks answers in phase, (3) Apply an interference/diffusion layer to convert phase into measurable probabilities.",
        "math_explanation": "Oracle queries encode f(x) into phases (-1)^{f(x)} via phase kickback; interference transforms phase structure into peak probabilities |α_target|² ≈ 1.",
        "analogy_vs_math_note": "Analogy: Tagging the right key with a phase flip and amplifying its echo. Exact Math: Unitary query complexity O(1) for DJ/BV and O(√N) for Grover.",
        "practical_example": "Launch the Algorithm Explorer to simulate Deutsch-Jozsa, Bernstein-Vazirani, Grover's Search, Quantum Teleportation, QAOA, and VQE live on Qiskit Aer.",
        "misconceptions": [
            "Quantum computers do not speed up every problem exponentially — Grover gives a quadratic O(√N) speedup for unstructured search."
        ],
        "knowledge_check": {
            "question": "What query complexity does Grover's algorithm achieve for unstructured search over N items?",
            "options": ["O(1)", "O(log N)", "O(√N)", "O(N²)"],
            "correct_index": 2,
            "explanation": "Grover's algorithm achieves a provably optimal O(√N) quadratic speedup for unstructured search."
        },
        "starter_circuit": {
            "schema_version": 1,
            "qubits": 2,
            "classical_bits": 1,
            "operations": [
                {"gate": "x", "controls": [], "targets": [1], "parameters": []},
                {"gate": "h", "controls": [], "targets": [0], "parameters": []},
                {"gate": "h", "controls": [], "targets": [1], "parameters": []},
                {"gate": "cx", "controls": [0], "targets": [1], "parameters": []},
                {"gate": "h", "controls": [], "targets": [0], "parameters": []},
            ],
            "measurements": [{"qubit": 0, "classical_bit": 0}],
        },
    },
]

QUIZZES_DATA = [
    {
        "slug": "quantum-fundamentals",
        "title": "Quantum Fundamentals Checkpoint",
        "topic": "Fundamentals",
        "difficulty": "Beginner",
        "description": "Test your grasp of qubits, Dirac notation, superposition, and the Born rule.",
        "questions": [
            {
                "id": "q1",
                "prompt": "If a qubit is in state |ψ⟩ = (1/√2)|0⟩ − (1/√2)|1⟩, what is P(1) upon Z-basis measurement?",
                "options": ["0.0", "0.5", "-0.5", "1.0"],
                "correct_index": 1,
                "explanation": "P(1) = |-1/√2|² = 0.5. Probabilities are always non-negative."
            },
            {
                "id": "q2",
                "prompt": "Which gate maps |0⟩ to |1⟩ and |1⟩ to |0⟩?",
                "options": ["Z", "H", "X", "S"],
                "correct_index": 2,
                "explanation": "Pauli-X is the quantum bit-flip (NOT) gate."
            },
            {
                "id": "q3",
                "prompt": "Applying H twice in sequence (H · H) to |0⟩ produces which state?",
                "options": ["|0⟩", "|1⟩", "|+⟩", "|−⟩"],
                "correct_index": 0,
                "explanation": "H is its own inverse (H² = I), so H·H|0⟩ = |0⟩ via interference."
            },
            {
                "id": "q4",
                "prompt": "What is the dimension of the statevector for a 5-qubit system?",
                "options": ["5", "10", "25", "32"],
                "correct_index": 3,
                "explanation": "An n-qubit register has 2ⁿ = 2⁵ = 32 basis amplitudes."
            },
        ],
    },
    {
        "slug": "gates-and-entanglement",
        "title": "Quantum Gates & Entanglement Quiz",
        "topic": "Entanglement",
        "difficulty": "Intermediate",
        "description": "Verify your understanding of multi-qubit gates, Bell states, and reduced Bloch vectors.",
        "questions": [
            {
                "id": "e1",
                "prompt": "Which two gates applied to |00⟩ create the Bell state (|00⟩ + |11⟩)/√2?",
                "options": ["X(0), X(1)", "H(0), CNOT(0, 1)", "H(0), H(1)", "Z(0), CZ(0, 1)"],
                "correct_index": 1,
                "explanation": "H(0) creates superposition on q0 and CNOT(0,1) entangles q1 with q0."
            },
            {
                "id": "e2",
                "prompt": "What is the length (radius) of the reduced Bloch vector for each qubit in a maximally entangled Bell pair?",
                "options": ["1.0 (on the surface)", "0.5", "0.0 (at the center)", "√2"],
                "correct_index": 2,
                "explanation": "Tracing out the partner qubit leaves the maximally mixed state ρ = I/2, with Bloch vector (0, 0, 0)."
            },
            {
                "id": "e3",
                "prompt": "How does the CZ(0, 1) gate transform the 2-qubit basis state |11⟩?",
                "options": ["Flips it to |00⟩", "Applies a -1 phase: -|11⟩", "Swaps the qubits", "Leaves it unchanged"],
                "correct_index": 1,
                "explanation": "Controlled-Z multiplies the amplitude of |11⟩ by -1 and leaves |00⟩, |01⟩, |10⟩ unchanged."
            },
        ],
    },
    {
        "slug": "algorithms-mastery",
        "title": "Quantum Algorithms Mastery",
        "topic": "Algorithms",
        "difficulty": "Intermediate",
        "description": "Check your understanding of Deutsch-Jozsa, Bernstein-Vazirani, Grover's Search, Quantum Teleportation, QAOA, and VQE.",
        "questions": [
            {
                "id": "a1",
                "prompt": "In the Deutsch-Jozsa algorithm, measuring the input register as |0...0⟩ with 100% probability indicates the oracle is:",
                "options": ["Balanced", "Constant", "Random", "Entangled"],
                "correct_index": 1,
                "explanation": "A constant oracle causes constructive interference onto |0...0⟩; a balanced oracle gives 0% probability for |0...0⟩."
            },
            {
                "id": "a2",
                "prompt": "How many oracle queries does Bernstein-Vazirani need to recover an n-bit secret string s?",
                "options": ["1", "n", "log₂(n)", "2ⁿ"],
                "correct_index": 0,
                "explanation": "Bernstein-Vazirani recovers the entire n-bit string s in a single quantum query."
            },
            {
                "id": "a3",
                "prompt": "For a 2-qubit Grover search (N = 4 items), how many Grover iterations reach 100% probability on the marked item?",
                "options": ["1", "2", "4", "8"],
                "correct_index": 0,
                "explanation": "With N = 4, one oracle + diffusion iteration rotates the statevector exactly onto the target state."
            },
            {
                "id": "a4",
                "prompt": "Why does Quantum Teleportation NOT violate special relativity (no faster-than-light signaling)?",
                "options": [
                    "It only works over short wires",
                    "Bob must receive 2 classical bits from Alice before applying corrective gates",
                    "It clones the qubit instead",
                    "It does not use entanglement"
                ],
                "correct_index": 1,
                "explanation": "Without Alice's 2 classical measurement bits, Bob's qubit appears completely random (maximally mixed)."
            },
            {
                "id": "a5",
                "prompt": "In QAOA for MaxCut, what are the two alternating quantum layers tuned by the classical optimizer?",
                "options": [
                    "Oracle and Hadamard only",
                    "Problem/Cost unitary e^(-iγH_C) and Mixer unitary e^(-iβH_B)",
                    "SWAP and Reset layers",
                    "Measurement and Cloning layers"
                ],
                "correct_index": 1,
                "explanation": "QAOA alternates a problem-encoding cost Hamiltonian layer (parameter γ) with a transverse mixer layer (parameter β)."
            },
            {
                "id": "a6",
                "prompt": "In VQE, what role does the classical optimizer perform?",
                "options": [
                    "It physically cools the quantum processor",
                    "It iteratively updates ansatz parameters θ to minimize the measured energy expectation ⟨ψ(θ)|H|ψ(θ)⟩",
                    "It replaces the quantum circuit completely",
                    "It clones the trial statevector"
                ],
                "correct_index": 1,
                "explanation": "VQE is a hybrid loop: the quantum circuit estimates ⟨ψ(θ)|H|ψ(θ)⟩ and the classical optimizer adjusts θ toward the ground-state energy."
            },
        ],
    },
]

CHALLENGES_DATA = [
    {
        "slug": "challenge-equal-superposition",
        "title": "Challenge 1: Create Equal Superposition",
        "difficulty": "Beginner",
        "topic": "Superposition",
        "description": "Build a 1-qubit circuit starting from |0⟩ that produces 50% probability for |0⟩ and 50% probability for |1⟩.",
        "required_qubits": 1,
        "target_probabilities": {"0": 0.5, "1": 0.5},
        "tolerance": 0.02,
        "hint": "Use a single Hadamard (H) gate or RY(π/2) on qubit 0.",
    },
    {
        "slug": "challenge-bell-state",
        "title": "Challenge 2: Entangle Bell Pair |Φ+⟩",
        "difficulty": "Beginner",
        "topic": "Entanglement",
        "description": "Build a 2-qubit circuit that creates the Bell state |Φ+⟩ = (|00⟩ + |11⟩)/√2 (50% |00⟩, 50% |11⟩, positive relative phase).",
        "required_qubits": 2,
        "target_probabilities": {"00": 0.5, "11": 0.5, "01": 0.0, "10": 0.0},
        "tolerance": 0.02,
        "hint": "Apply H to qubit 0, then CNOT with control=0 and target=1.",
    },
    {
        "slug": "challenge-anti-correlated-bell",
        "title": "Challenge 3: Anti-Correlated Bell State |Ψ+⟩",
        "difficulty": "Intermediate",
        "topic": "Entanglement",
        "description": "Build a 2-qubit circuit producing 50% |01⟩ and 50% |10⟩ (always opposite outcomes).",
        "required_qubits": 2,
        "target_probabilities": {"00": 0.0, "01": 0.5, "10": 0.5, "11": 0.0},
        "tolerance": 0.02,
        "hint": "Start with X on qubit 1, then apply H(0) and CNOT(0, 1).",
    },
    {
        "slug": "challenge-ghz-3",
        "title": "Challenge 4: 3-Qubit GHZ State",
        "difficulty": "Intermediate",
        "topic": "Multi-Qubit Systems",
        "description": "Entangle 3 qubits into the GHZ state (|000⟩ + |111⟩)/√2 with 50% |000⟩ and 50% |111⟩.",
        "required_qubits": 3,
        "target_probabilities": {"000": 0.5, "111": 0.5, "001": 0.0, "010": 0.0, "011": 0.0, "100": 0.0, "101": 0.0, "110": 0.0},
        "tolerance": 0.02,
        "hint": "Apply H(0), then CNOT(0, 1), then CNOT(1, 2).",
    },
]


def seed_database(db: Session) -> None:
    """Idempotently seed/sync all 11 lessons, 3 quizzes, and 4 challenges (safe under concurrent workers)."""
    from sqlalchemy.exc import IntegrityError

    for model_cls, items in (
        (Lesson, LESSONS_DATA),
        (Quiz, QUIZZES_DATA),
        (Challenge, CHALLENGES_DATA),
    ):
        for item in items:
            try:
                existing = db.query(model_cls).filter(model_cls.slug == item["slug"]).first()
                if not existing:
                    db.add(model_cls(**item))
                    db.commit()
                else:
                    changed = False
                    for k, v in item.items():
                        if k != "slug" and getattr(existing, k) != v:
                            setattr(existing, k, v)
                            changed = True
                    if changed:
                        db.commit()
            except IntegrityError:
                db.rollback()

    # Optional env-only administrator bootstrap (zero hardcoded credentials)
    settings = get_settings()
    admin_email = settings.admin_bootstrap_email.strip().lower()
    admin_pw = settings.admin_bootstrap_password
    if admin_email and admin_pw and len(admin_pw) >= 12:
        try:
            existing_admin = db.query(User).filter(User.email == admin_email).first()
            if not existing_admin:
                db.add(
                    User(
                        email=admin_email,
                        full_name="Platform Administrator",
                        password_hash=hash_password(admin_pw),
                        role="admin",
                        learner_level="advanced",
                        account_status="active",
                        public_passport_enabled=False,
                    )
                )
                db.commit()
        except IntegrityError:
            db.rollback()

    # Seed demo educator account in development/test ONLY (never in production).
    if settings.environment.lower() in {"development", "dev", "test", "testing"}:
        demo_email = "instructor@qlearn.ai"
        try:
            if not db.query(User).filter(User.email == demo_email).first():
                db.add(
                    User(
                        email=demo_email,
                        full_name="Dr. Demo Faculty",
                        password_hash=hash_password(settings.demo_instructor_password),
                        role="instructor",
                        learner_level="advanced",
                        faculty_verified=True,
                        public_passport_enabled=False,
                    )
                )
                db.commit()
        except IntegrityError:
            db.rollback()
