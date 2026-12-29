import type { CircuitIR } from "@/lib/types";

export interface ReferenceAlgorithm {
  slug: string;
  title: string;
  category: string;
  domains: string[];
  difficulty: "beginner" | "intermediate" | "advanced";
  qubits: number;
  summary: string;
  tldr: string;
  intuition: string;
  technical: string;
  mathematics: string;
  problem_statement: string;
  classical_vs_quantum: string;
  limitations: string;
  steps_walkthrough: string[];
  code_snippet: string;
  starter_circuit?: CircuitIR;
  source: "reference_guide";
}

export const ALGORITHM_DOMAINS: { slug: string; label: string }[] = [
  { slug: "all", label: "All Domains" },
  { slug: "search", label: "Search" },
  { slug: "cryptography", label: "Cryptography" },
  { slug: "communication", label: "Communication" },
  { slug: "optimization", label: "Optimization" },
  { slug: "chemistry", label: "Chemistry" },
  { slug: "physics", label: "Physics" },
  { slug: "machine-learning", label: "Machine Learning" },
  { slug: "linear-algebra", label: "Linear Algebra" },
  { slug: "signal-processing", label: "Signal Processing" },
  { slug: "finance", label: "Finance" },
  { slug: "graphs", label: "Graphs" },
  { slug: "logistics", label: "Logistics" },
  { slug: "materials", label: "Materials" },
  { slug: "biology", label: "Biology" },
  { slug: "sampling", label: "Sampling" },
  { slug: "error-correction", label: "Error Correction" },
];

export const EXECUTABLE_ALGO_DOMAINS: Record<string, string[]> = {
  "deutsch-jozsa": ["search", "linear-algebra"],
  "bernstein-vazirani": ["search", "cryptography"],
  "grover-search": ["search", "optimization", "finance"],
  "quantum-teleportation": ["communication", "error-correction"],
  qaoa: ["optimization", "graphs", "logistics", "finance"],
  vqe: ["chemistry", "materials", "biology", "optimization"],
};

export const REFERENCE_ALGORITHMS: ReferenceAlgorithm[] = [
  {
    slug: "qft",
    title: "Quantum Fourier Transform (QFT)",
    category: "Transforms",
    domains: ["signal-processing", "cryptography", "linear-algebra", "sampling"],
    difficulty: "intermediate",
    qubits: 2,
    summary: "Maps computational-basis amplitudes into phase frequencies in O(n²) gates versus O(n·2ⁿ) for classical FFT.",
    tldr: "The quantum analogue of the discrete Fourier transform: a building block inside Shor's algorithm and Quantum Phase Estimation.",
    intuition: "Instead of computing frequency bins one by one, QFT encodes periodic patterns across basis states directly into relative phases between qubits.",
    technical: "Applies Hadamard gates interleaved with controlled-phase rotations CP(π/2ᵏ) followed by qubit-order reversal SWAP gates.",
    mathematics: "|j⟩ ↦ (1/√N) Σₖ exp(2πi·j·k / N) |k⟩, where N = 2ⁿ. On 2 qubits, CP(π/2) maps |11⟩ → i|11⟩.",
    problem_statement: "Transform an n-qubit quantum state into its frequency-domain representation exponentially faster in gate count than classical FFT (noting readout still requires sampling).",
    classical_vs_quantum: "Classical FFT uses O(n·2ⁿ) operations; QFT uses O(n²) quantum gates: though extracting all 2ⁿ amplitudes directly is not possible in one shot.",
    limitations: "You cannot read out the full Fourier vector directly; QFT shines only as a subroutine inside algorithms like QPE and Shor's.",
    steps_walkthrough: [
      "Prepare |01⟩ input (Qiskit little-endian: apply X on q0).",
      "Apply Hadamard H on q1 (MSB) to begin the standard QFT.",
      "Apply controlled-phase rotation CP(π/2) between q0 and q1 (decomposed here via RZ + CX).",
      "Apply Hadamard H on q0.",
      "Swap q0 and q1 to match Qiskit QFTGate(2) output bit ordering.",
    ],
    code_snippet: `from qiskit import QuantumCircuit
import math

qc = QuantumCircuit(2, 2)
qc.x(0)              # Prepare |01⟩ (q1q0)
qc.h(1)
qc.rz(math.pi/4, 0)
qc.rz(math.pi/4, 1)  # Controlled-phase CP(π/2) decomposition
qc.cx(0, 1)
qc.rz(-math.pi/4, 1)
qc.cx(0, 1)
qc.h(0)
qc.swap(0, 1)
qc.measure([0, 1], [0, 1])`,
    starter_circuit: {
      schema_version: 1,
      qubits: 2,
      classical_bits: 2,
      operations: [
        { gate: "x", controls: [], targets: [0], parameters: [] },
        { gate: "h", controls: [], targets: [1], parameters: [] },
        { gate: "rz", controls: [], targets: [0], parameters: [0.785398] },
        { gate: "rz", controls: [], targets: [1], parameters: [0.785398] },
        { gate: "cx", controls: [0], targets: [1], parameters: [] },
        { gate: "rz", controls: [], targets: [1], parameters: [-0.785398] },
        { gate: "cx", controls: [0], targets: [1], parameters: [] },
        { gate: "h", controls: [], targets: [0], parameters: [] },
        { gate: "swap", controls: [], targets: [0, 1], parameters: [] },
      ],
      measurements: [
        { qubit: 0, classical_bit: 0 },
        { qubit: 1, classical_bit: 1 },
      ],
    },
    source: "reference_guide",
  },
  {
    slug: "superdense-coding",
    title: "Superdense Coding",
    category: "Communication",
    domains: ["communication", "cryptography"],
    difficulty: "beginner",
    qubits: 2,
    summary: "Transmit 2 classical bits by sending just 1 qubit using a pre-shared Bell entangled pair.",
    tldr: "Dual protocol to teleportation: pre-shared entanglement doubles the classical capacity of a single sent qubit.",
    intuition: "Alice applies one of {I, X, Z, XZ} locally to her half of a Bell pair to rotate the global two-qubit state into one of the four orthogonal Bell states.",
    technical: "Bob decodes the received pair by reversing Bell creation: CNOT(0,1) followed by H(0) and computational-basis measurement.",
    mathematics: "|Φ⁺⟩ → (I⊗I)|Φ⁺⟩=|Φ⁺⟩ (00), (X⊗I)|Φ⁺⟩=|Ψ⁺⟩ (q0_left: 01 / q1q0: 10), (Z⊗I)|Φ⁺⟩=|Φ⁻⟩ (q0_left: 10 / q1q0: 01), (ZX⊗I)|Φ⁺⟩=|Ψ⁻⟩ (11).",
    problem_statement: "Send a 2-bit message (here `11` via Z·X encoding) across a quantum channel carrying only 1 qubit.",
    classical_vs_quantum: "Without entanglement, sending 1 qubit can transmit at most 1 classical bit (Holevo bound). Pre-shared entanglement enables 2 bits per qubit sent.",
    limitations: "Requires distributing an entangled Bell pair ahead of time over a low-noise channel.",
    steps_walkthrough: [
      "Create shared Bell pair |Φ⁺⟩ via H(0) and CNOT(0,1).",
      "Alice encodes message `11` on q0 using X(0) then Z(0).",
      "Alice transmits q0 to Bob (q1 stays with Bob).",
      "Bob applies Bell decoding: CNOT(0,1) then H(0).",
      "Measuring both qubits deterministically recovers `11`.",
    ],
    code_snippet: `from qiskit import QuantumCircuit

qc = QuantumCircuit(2, 2)
qc.h(0); qc.cx(0, 1)  # Shared Bell pair
qc.x(0); qc.z(0)      # Alice encodes 11
qc.cx(0, 1); qc.h(0)  # Bob decodes
qc.measure([0, 1], [0, 1])`,
    starter_circuit: {
      schema_version: 1,
      qubits: 2,
      classical_bits: 2,
      operations: [
        { gate: "h", controls: [], targets: [0], parameters: [] },
        { gate: "cx", controls: [0], targets: [1], parameters: [] },
        { gate: "x", controls: [], targets: [0], parameters: [] },
        { gate: "z", controls: [], targets: [0], parameters: [] },
        { gate: "cx", controls: [0], targets: [1], parameters: [] },
        { gate: "h", controls: [], targets: [0], parameters: [] },
      ],
      measurements: [
        { qubit: 0, classical_bit: 0 },
        { qubit: 1, classical_bit: 1 },
      ],
    },
    source: "reference_guide",
  },
  {
    slug: "bb84",
    title: "BB84 Quantum Key Distribution",
    category: "Cryptography",
    domains: ["cryptography", "communication"],
    difficulty: "beginner",
    qubits: 1,
    summary: "Distribute a shared secret key where eavesdropping introduces detectable measurement disturbance.",
    tldr: "Uses non-orthogonal Z {|0⟩,|1⟩} and X {|+⟩,|−⟩} bases so an intercept-resend attacker inevitably causes errors.",
    intuition: "By the no-cloning theorem, an eavesdropper cannot copy unknown quantum states; guessing the wrong basis destroys the original state 50% of the time.",
    technical: "Matching bases yield deterministic key bits; mismatched bases yield random 50/50 outcomes. Sifted key error rate reveals Eve (~25% QBER under full intercept-resend).",
    mathematics: "P(wrong bit | Eve guesses wrong basis) = ½ × ½ = ¼ (25% Quantum Bit Error Rate).",
    problem_statement: "Establish a provably tamper-evident cryptographic key between Alice and Bob across an untrusted quantum channel.",
    classical_vs_quantum: "Classical public-key exchange relies on computational hardness; BB84 security rests on quantum measurement disturbance and no-cloning.",
    limitations: "Requires authenticated classical channel to prevent man-in-the-middle attacks and physical photon-loss engineering.",
    steps_walkthrough: [
      "Alice picks bit `1` (X gate) and X basis (H gate → |−⟩).",
      "In the starter circuit, Bob measures in the matching X basis (H gate → |1⟩).",
      "Remove Bob's H gate in Circuit Lab to simulate a mismatched basis → random 50/50 outcome!",
      "Publicly sift only matching-basis rounds and estimate QBER to detect eavesdroppers.",
    ],
    code_snippet: `from qiskit import QuantumCircuit

qc = QuantumCircuit(1, 1)
qc.x(0); qc.h(0)  # Alice sends |−⟩ (bit=1, X basis)
qc.h(0)           # Bob measures in matching X basis
qc.measure(0, 0)  # Always recovers 1 (0% error)`,
    starter_circuit: {
      schema_version: 1,
      qubits: 1,
      classical_bits: 1,
      operations: [
        { gate: "x", controls: [], targets: [0], parameters: [] },
        { gate: "h", controls: [], targets: [0], parameters: [] },
        { gate: "h", controls: [], targets: [0], parameters: [] },
      ],
      measurements: [{ qubit: 0, classical_bit: 0 }],
    },
    source: "reference_guide",
  },
  {
    slug: "qpe",
    title: "Quantum Phase Estimation (QPE)",
    category: "Transforms",
    domains: ["chemistry", "linear-algebra", "physics", "cryptography"],
    difficulty: "intermediate",
    qubits: 2,
    summary: "Estimates the eigenphase φ of a unitary operator U|ψ⟩ = e^(2πiφ)|ψ⟩ using inverse QFT.",
    tldr: "Reads out eigenvalues of unitary matrices into binary bits: the engine behind Shor's algorithm and quantum chemistry.",
    intuition: "Phase kickback transfers powers of the eigenvalue phase onto a counting register; inverse QFT converts those phases into a sharp binary peak.",
    technical: "Applies Hadamards to counting qubits, controlled-U^(2ᵏ) operations, and inverse QFT to recover φ to t-bit precision.",
    mathematics: "U|ψ⟩ = e^(2πiφ)|ψ⟩ ⇒ (1/√2ᵗ) Σₖ e^(2πiφk)|k⟩  - (QFT†)→ |2ᵗφ⟩.",
    problem_statement: "Estimate the eigenphase φ ∈ [0, 1) of a phase gate S/Z on eigenstate |1⟩ using counting qubits.",
    classical_vs_quantum: "Classical matrix diagonalization scales polynomially in 2ⁿ; QPE extracts eigenvalues directly when an approximate eigenstate can be prepared.",
    limitations: "Deep controlled-U powers require fault-tolerant error correction for high precision.",
    steps_walkthrough: [
      "Prepare target qubit q1 in eigenstate |1⟩ using X(1).",
      "Put counting qubit q0 in superposition via H(0).",
      "Apply controlled-Z (phase π = 2π · 0.5) so q0 picks up phase kickback (−1).",
      "Apply H(0) (1-qubit inverse QFT) → q0 deterministically reads |1⟩ (φ = 0.5).",
    ],
    code_snippet: `from qiskit import QuantumCircuit

qc = QuantumCircuit(2, 1)
qc.x(1)        # Eigenstate |1⟩ of Z (phase π => φ = 0.5)
qc.h(0)        # Counting register
qc.cz(0, 1)    # Controlled-U phase kickback
qc.h(0)        # 1-qubit inverse QFT
qc.measure(0, 0)`,
    starter_circuit: {
      schema_version: 1,
      qubits: 2,
      classical_bits: 1,
      operations: [
        { gate: "x", controls: [], targets: [1], parameters: [] },
        { gate: "h", controls: [], targets: [0], parameters: [] },
        { gate: "cz", controls: [0], targets: [1], parameters: [] },
        { gate: "h", controls: [], targets: [0], parameters: [] },
      ],
      measurements: [{ qubit: 0, classical_bit: 0 }],
    },
    source: "reference_guide",
  },
  {
    slug: "shor",
    title: "Shor's Factoring Algorithm",
    category: "Cryptography",
    domains: ["cryptography", "linear-algebra", "signal-processing"],
    difficulty: "advanced",
    qubits: 4,
    summary: "Factors composite integers in polynomial time by reducing factoring to quantum period finding.",
    tldr: "Exponentially speeds up integer factoring relative to known classical algorithms, threatening RSA when fault-tolerant qubits exist.",
    intuition: "Finding the period r of f(x) = aˣ mod N turns directly into non-trivial factors gcd(aʳ/² ± 1, N).",
    technical: "Uses QPE + inverse QFT over modular exponentiation U|y⟩ = |a·y mod N⟩ followed by classical continued-fractions post-processing.",
    mathematics: "f(x) = aˣ mod N has period r; QPE yields peaks near s/r, recovered classically via continued fractions.",
    problem_statement: "Find non-trivial prime factors of a composite odd integer N = p · q (classic toy example: N = 15, a = 7, r = 4).",
    classical_vs_quantum: "General Number Field Sieve is sub-exponential; Shor's runs in O((log N)³) gates on a fault-tolerant quantum computer.",
    limitations: "Factoring RSA-2048 requires thousands of logical qubits (millions of noisy physical qubits): far beyond today's NISQ devices.",
    steps_walkthrough: [
      "Choose random coprime base a < N (verify gcd(a, N) = 1).",
      "Prepare superposition over exponent register x.",
      "Apply modular exponentiation oracle |x⟩|1⟩ → |x⟩|aˣ mod N⟩.",
      "Apply inverse QFT to extract peak frequencies s/r.",
      "Use continued fractions classically to get period r and compute gcd(aʳ/² ± 1, N).",
    ],
    code_snippet: `# Conceptual overview for N=15, a=7 (full modular exponentiation exceeds 8q toy budget)
# 1. Superpose exponent register: qc.h(range(t))
# 2. Controlled a^(2^k) mod 15 multiplication
# 3. Inverse QFT on exponent register -> peaks at multiples of 2^t / r (r = 4)
# 4. Classical: gcd(7^2 - 1, 15) = 3, gcd(7^2 + 1, 15) = 5`,
    source: "reference_guide",
  },
  {
    slug: "hamiltonian-simulation",
    title: "Hamiltonian Simulation (Trotterization)",
    category: "Physics",
    domains: ["physics", "chemistry", "materials"],
    difficulty: "advanced",
    qubits: 2,
    summary: "Simulates quantum time evolution e^(−iHt) on gate-based qubits via Suzuki–Trotter decomposition.",
    tldr: "Feynman's original vision: use controllable qubits to simulate interacting quantum spins and molecules directly.",
    intuition: "When H = H₁ + H₂ contains non-commuting terms, break total time t into tiny slices Δt so each short step approximates accurately.",
    technical: "First-order Lie–Trotter formula: e^(−i(A+B)t) ≈ (e^(−iAt/r) · e^(−iBt/r))ʳ with error O(t²/r).",
    mathematics: "|ψ(t)⟩ = e^(−iHt)|ψ(0)⟩; for Ising ZZ term, implement via CNOT–RZ(2Jt)–CNOT.",
    problem_statement: "Approximate 1-step time evolution under a 2-qubit transverse-field Ising model H = −ZZ − 0.5*(X₀ + X₁).",
    classical_vs_quantum: "Classical exact statevector memory grows as 2ⁿ; gate count for local Hamiltonians grows polynomially in system size n and time t.",
    limitations: "Long evolution times accumulate Trotter error and gate noise on near-term hardware.",
    steps_walkthrough: [
      "Start in |00⟩.",
      "Apply ZZ interaction step: CNOT(0,1), RZ(−2·J·dt, 1), CNOT(0,1).",
      "Apply transverse field X rotations RX(−2·h·dt) on each qubit.",
      "Repeat r Trotter slices to approximate total evolution time t = r·dt.",
    ],
    code_snippet: `from qiskit import QuantumCircuit

qc = QuantumCircuit(2, 2)
dt = 0.4
# One first-order Trotter slice for H = -ZZ - 0.5*(X0 + X1)
qc.cx(0, 1); qc.rz(-2*dt, 1); qc.cx(0, 1)
qc.rx(-dt, 0); qc.rx(-dt, 1)
qc.measure([0, 1], [0, 1])`,
    starter_circuit: {
      schema_version: 1,
      qubits: 2,
      classical_bits: 2,
      operations: [
        { gate: "cx", controls: [0], targets: [1], parameters: [] },
        { gate: "rz", controls: [], targets: [1], parameters: [-0.8] },
        { gate: "cx", controls: [0], targets: [1], parameters: [] },
        { gate: "rx", controls: [], targets: [0], parameters: [-0.4] },
        { gate: "rx", controls: [], targets: [1], parameters: [-0.4] },
      ],
      measurements: [
        { qubit: 0, classical_bit: 0 },
        { qubit: 1, classical_bit: 1 },
      ],
    },
    source: "reference_guide",
  },
  {
    slug: "qsvm",
    title: "Quantum Support Vector Machine (QSVM)",
    category: "Quantum ML",
    domains: ["machine-learning", "linear-algebra"],
    difficulty: "intermediate",
    qubits: 2,
    summary: "Estimates kernel inner products K(x, x′) = |⟨φ(x)|φ(x′)⟩|² in Hilbert feature space for classification.",
    tldr: "Replaces the classical kernel matrix inside an SVM with a quantum feature-map overlap circuit.",
    intuition: "Mapping classical points into exponentially large quantum state spaces can separate nonlinear patterns.",
    technical: "Evaluates U†(x′)U(x)|0⟩ and measures P(0…0) to estimate K(x, x′), then passes the matrix to a classical SVM.",
    mathematics: "K(x, x′) = |⟨0ⁿ| U†(x′) U(x) |0ⁿ⟩|².",
    problem_statement: "Compute similarity between two encoded classical feature vectors using a quantum state overlap kernel.",
    classical_vs_quantum: "Quantum advantage requires feature maps hard to simulate classically and matched to real dataset structure.",
    limitations: "Evaluating all O(M²) kernel pairs is shot-intensive; exponential concentration can make kernels trivial at large n.",
    steps_walkthrough: [
      "Encode data vector x via parameterized RY/RZ rotations + entangling gates U(x).",
      "Apply inverse feature map U†(x′) for second point x′.",
      "Measure probability of returning to |0…0⟩: equal to K(x, x′).",
      "Feed kernel matrix into classical convex SVM optimization.",
    ],
    code_snippet: `from qiskit import QuantumCircuit
# Overlap test: x = [0.6, 1.1], x' = [0.6, 1.1] -> K = 1.0
qc = QuantumCircuit(2, 2)
qc.ry(0.6, 0); qc.ry(1.1, 1); qc.cx(0, 1)
qc.cx(0, 1); qc.ry(-1.1, 1); qc.ry(-0.6, 0)
qc.measure([0, 1], [0, 1])`,
    starter_circuit: {
      schema_version: 1,
      qubits: 2,
      classical_bits: 2,
      operations: [
        { gate: "ry", controls: [], targets: [0], parameters: [0.6] },
        { gate: "ry", controls: [], targets: [1], parameters: [1.1] },
        { gate: "cx", controls: [0], targets: [1], parameters: [] },
        { gate: "cx", controls: [0], targets: [1], parameters: [] },
        { gate: "ry", controls: [], targets: [1], parameters: [-1.1] },
        { gate: "ry", controls: [], targets: [0], parameters: [-0.6] },
      ],
      measurements: [
        { qubit: 0, classical_bit: 0 },
        { qubit: 1, classical_bit: 1 },
      ],
    },
    source: "reference_guide",
  },
  {
    slug: "vqc",
    title: "Variational Quantum Classifier (VQC)",
    category: "Quantum ML",
    domains: ["machine-learning", "optimization"],
    difficulty: "intermediate",
    qubits: 2,
    summary: "Hybrid quantum-classical neural classifier combining angle encoding with a trainable parameterized circuit.",
    tldr: "Encodes inputs into rotations, applies trainable variational layers, and updates angles via classical optimization.",
    intuition: "Analogous to a small feed-forward layer whose weights are rotation angles θ tuned to minimize classification loss.",
    technical: "Uses feature map U_enc(x), hardware-efficient ansatz U_θ, Pauli-Z expectation readout, and COBYLA/Adam updates.",
    mathematics: "ŷ(x; θ) = ⟨0ⁿ| U_enc†(x) U_θ† Z₀ U_θ U_enc(x) |0ⁿ⟩.",
    problem_statement: "Classify labeled inputs using expectation values measured from a parameterized quantum circuit.",
    classical_vs_quantum: "Data loading bandwidth and barren plateaus remain major open research hurdles vs classical neural nets.",
    limitations: "Deep random variational circuits suffer exponentially vanishing gradients (barren plateaus).",
    steps_walkthrough: [
      "Encode input features x into qubit rotations.",
      "Apply trainable RY(θ) + CNOT entangling layer.",
      "Measure expectation value ⟨Z₀⟩ to compute class probability.",
      "Update parameters θ classically to minimize cross-entropy loss.",
    ],
    code_snippet: `from qiskit import QuantumCircuit
qc = QuantumCircuit(2, 2)
qc.ry(0.8, 0); qc.ry(0.4, 1)  # Feature encoding
qc.cx(0, 1)
qc.ry(1.2, 0); qc.ry(-0.5, 1) # Trainable layer
qc.measure([0, 1], [0, 1])`,
    source: "reference_guide",
  },
  {
    slug: "qnn",
    title: "Quantum Neural Network (QNN)",
    category: "Quantum ML",
    domains: ["machine-learning", "optimization", "sampling"],
    difficulty: "advanced",
    qubits: 2,
    summary: "Parameterized quantum circuits stacked with data re-uploading and hybrid classical backpropagation.",
    tldr: "Generalizes VQC into multi-layer quantum models trained via the parameter-shift gradient rule.",
    intuition: "Repeating data encoding between variational gates unlocks higher Fourier frequency expressivity.",
    technical: "Computes exact analytic gradients via parameter-shift: ∂f/∂θ = ½[f(θ + π/2) − f(θ − π/2)].",
    mathematics: "L(θ) = (1/M) Σ (ŷ(xᵢ; θ) − yᵢ)², updated using exact parameter-shift circuit evaluations.",
    problem_statement: "Learn nonlinear mappings from classical or quantum inputs using trainable unitary layers.",
    classical_vs_quantum: "Requires 2 circuit evaluations per parameter per step; best suited to structured quantum data.",
    limitations: "NISQ noise and barren plateaus restrict practical depth without careful ansatz design.",
    steps_walkthrough: [
      "Encode input x and apply trainable entangling ansatz.",
      "Optionally re-upload x across layers to enrich Fourier spectrum.",
      "Evaluate ⟨O⟩ and shift each θ by ±π/2 to estimate exact gradients.",
      "Step classical optimizer to reduce training loss.",
    ],
    code_snippet: `# Parameter-shift gradient concept:
# d⟨O⟩/dθ = 0.5 * (⟨O⟩(θ + π/2) - ⟨O⟩(θ - π/2))`,
    source: "reference_guide",
  },
  {
    slug: "qpca",
    title: "Quantum Principal Component Analysis (qPCA)",
    category: "Linear Algebra",
    domains: ["linear-algebra", "machine-learning", "finance"],
    difficulty: "advanced",
    qubits: 2,
    summary: "Reveals dominant eigenvectors/eigenvalues of a density matrix ρ by treating ρ as a Hamiltonian.",
    tldr: "Exponentiates multiple copies of a quantum state ρ to run phase estimation and extract top principal components.",
    intuition: "Large eigenvalues correspond to high-frequency eigenphases that QPE isolates directly.",
    technical: "Uses density-matrix exponentiation e^(−iρt) combined with QPE to project into dominant eigenspaces.",
    mathematics: "ρ = Σ λⱼ |vⱼ⟩⟨vⱼ|; QPE outputs |λⱼ⟩|vⱼ⟩.",
    problem_statement: "Identify dominant variance directions of high-dimensional covariance matrices represented as quantum states.",
    classical_vs_quantum: "Exponentially faster only when data arrives natively as quantum states (and under strict QRAM assumptions).",
    limitations: "End-to-end speedup for classical datasets is dequantized in many low-rank settings (Tang 2019).",
    steps_walkthrough: [
      "Prepare multiple identical copies of density matrix ρ.",
      "Apply approximate density-matrix exponentiation e^(−iρt).",
      "Execute QPE against counting register.",
      "Sample dominant eigenvalues λⱼ and eigenstate projections.",
    ],
    code_snippet: `# Conceptual pipeline (requires multi-copy state preparation + QPE)
# ρ -> density-matrix exponentiation e^(-iρt) -> QPE -> sample top λ_j`,
    source: "reference_guide",
  },
  {
    slug: "quantum-annealing",
    title: "Quantum Annealing (Adiabatic Optimization)",
    category: "Optimization",
    domains: ["optimization", "logistics", "finance", "materials"],
    difficulty: "intermediate",
    qubits: 2,
    summary: "Evolves slowly from an easy transverse-field ground state into the minimum of an Ising/QUBO problem.",
    tldr: "Continuous-time cousin of QAOA used on specialized quantum annealers for combinatorial optimization.",
    intuition: "Start at a flat superposition where every answer is equally likely, then slowly dial up problem penalties while dialing down quantum tunneling.",
    technical: "Evolves under H(s) = (1 − s)·H_mixer + s·H_problem from s = 0 to s = 1; minimum energy gap governs required anneal time.",
    mathematics: "H(s) = −A(s) Σ Xᵢ + B(s) (Σ hᵢ Zᵢ + Σ Jᵢⱼ Zᵢ Zⱼ).",
    problem_statement: "Find low-energy assignments of NP-hard Ising/QUBO problems such as scheduling, routing, and portfolio selection.",
    classical_vs_quantum: "Specialized annealers operate on thousands of sparse qubits, though proving universal speedup over simulated annealing remains open.",
    limitations: "Thermal noise, minor-embedding overhead on sparse graphs, and small spectral gaps limit global optimality guarantees.",
    steps_walkthrough: [
      "Encode optimization objective + penalties as a QUBO / Ising Hamiltonian.",
      "Initialize system in ground state |+⟩⊗ⁿ of transverse mixer −Σ Xᵢ.",
      "Adiabatically sweep s: 0 → 1 toward problem Hamiltonian.",
      "Measure bitstring candidates and select lowest exact energy sample.",
    ],
    code_snippet: `# Digital analog of annealing is Trotterized QAOA (see /algorithms/qaoa & /impact-lab)
# H(s) = (1 - s)*(-Σ X_i) + s*H_problem`,
    source: "reference_guide",
  },
];

export function getReferenceAlgorithm(slug: string): ReferenceAlgorithm | undefined {
  return REFERENCE_ALGORITHMS.find((a) => a.slug === slug);
}
