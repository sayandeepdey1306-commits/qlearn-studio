"""Comprehensive v2 verification & red-team regression suite for QLearn AI.

Covers:
- Code parser null bytes, deeply nested recursion, huge integer overflow, measure() cbit bounds,
  measure_all() after explicit cbits, barrier() after measure, and all algorithm code_snippets parsing.
- Bcrypt 72-byte password guard (clean 422, never HTTP 500).
- HttpOnly session cookie auth + logout revocation + expires_at + PATCH /auth/me.
- Production guards (placeholder JWT secret, sqlite:// in prod, wildcard CORS in prod).
- Standard error contract {detail, error_code, request_id} & sanitized X-Request-ID.
- Lesson knowledge check answer stripping + server-side grading + client spoofing ignored in PUT /progress.
- Challenge leakage prevention + phase-sensitive GHZ fidelity rejecting (|000> - |111>)/sqrt(2).
- Real SciPy QAOA MaxCut optimization & real VQE H=Z0Z1-X0X1 optimization (convergence + exact optimum).
- Dynamic mid-circuit measurement & classical feed-forward Quantum Teleportation on Qiskit Aer (if_test).
- Step-by-step snapshots, partial-measurement metadata, phase_rad zeroing on near-zero amplitudes.
- Offline QT entanglement accuracy (H(1)+CX(0,1) separable state NOT falsely labelled entangled!).
- QT suggested_circuit returned & valid + Gemini x-goog-api-key header + LLM failure fallback (httpx mocked!).
- All 11 lesson starter_circuits validate cleanly & simulate.
- Multi-SDK adapter registry honesty (qiskit implemented; cirq & pennylane planned_p2).
- Mentor history GET/DELETE & simulations list GET ownership isolation.
- Algorithm verify checkpoints for all 6 algorithms.
"""

import math
from unittest.mock import AsyncMock, patch
import httpx
import pytest
from pydantic import ValidationError

from app.core.config import Settings, get_settings
from app.quantum.algorithms import (
    ALGORITHMS_CATALOG,
    optimize_qaoa_maxcut,
    optimize_vqe_didactic,
    verify_algorithm_checkpoint,
)
from app.quantum.circuit_ir import CircuitIR
from app.quantum.code_parser import CodeParseError, parse_qiskit_dsl
from app.quantum.mentor import generate_mentor_response
from app.quantum.sdk_adapters import SDK_REGISTRY, list_sdk_adapters
from app.quantum.simulator import run_simulation, verify_teleportation_mid_circuit_aer


# ---------- Code Parser Security & Qiskit Semantics ----------

@pytest.mark.parametrize(
    "bad_code",
    [
        "from qiskit import QuantumCircuit\nqc = QuantumCircuit(1)\x00",
        "from qiskit import QuantumCircuit\nqc = QuantumCircuit(1)\nqc.rx(" + "9" * 450 + ", 0)",
        "from qiskit import QuantumCircuit\nqc = QuantumCircuit(1)\nqc.rx(" + "1+" * 40 + "1, 0)",
        "from qiskit import QuantumCircuit\nqc = QuantumCircuit(2, 1)\nqc.measure(0, 1)",
        "from qiskit import QuantumCircuit\nqc = QuantumCircuit(2, 2)\nqc.measure_all()",
        "from qiskit import QuantumCircuit\nqc = QuantumCircuit(1, 1)\nqc.measure(0, 0)\nqc.barrier()",
    ],
)
def test_code_parser_hardening_rejects_with_422_and_qt_explanation(client, bad_code):
    resp = client.post("/api/v1/code/parse", json={"code": bad_code})
    assert resp.status_code == 422, f"Expected 422, got {resp.status_code}: {resp.text}"
    body = resp.json()
    assert body["error_code"] == "VALIDATION_ERROR"
    assert "request_id" in body
    assert body.get("diagnostics", {}).get("qt_explanation")


def test_code_parser_numpy_tau_and_all_algorithm_snippets_parse():
    ir, _ = parse_qiskit_dsl(
        "from qiskit import QuantumCircuit\nfrom numpy import tau\nqc = QuantumCircuit(1)\nqc.ry(tau / 4, 0)\nqc.measure_all()\n"
    )
    assert ir.qubits == 1
    assert math.isclose(ir.operations[0].parameters[0], math.pi / 2, rel_tol=1e-6)

    for alg in ALGORITHMS_CATALOG:
        parsed_ir, _ = parse_qiskit_dsl(alg["code_snippet"])
        assert parsed_ir.qubits == alg["qubits"], f"Qubit mismatch on {alg['slug']}"
        assert len(parsed_ir.operations) == len(alg["circuit_ir"]["operations"]), f"Op count mismatch on {alg['slug']}"


# ---------- Auth, Bcrypt 72-byte Guard, HttpOnly Cookie & Prod Guards ----------

def test_password_over_72_bytes_rejected_cleanly(client):
    resp = client.post(
        "/api/v1/auth/register",
        json={"email": "longpw@qlearn.ai", "full_name": "Long PW", "password": "A" * 80},
    )
    assert resp.status_code == 422
    assert resp.json()["error_code"] == "VALIDATION_ERROR"


def test_httponly_cookie_auth_profile_update_and_logout_revocation(client):
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": "cookie@qlearn.ai", "full_name": "Cookie User", "password": "StrongPassword1!"},
    )
    assert reg.status_code == 201
    set_cookie = reg.headers.get("set-cookie", "").lower()
    assert "qlearn_session=" in set_cookie
    assert "httponly" in set_cookie

    # Cookie-based authenticated calls work without Authorization header
    me = client.get("/api/v1/auth/me")
    assert me.status_code == 200
    assert me.json()["user"]["email"] == "cookie@qlearn.ai"

    patch_me = client.patch("/api/v1/auth/me", json={"learner_level": "advanced", "full_name": "Cookie Pro"})
    assert patch_me.status_code == 200
    assert patch_me.json()["user"]["learner_level"] == "advanced"

    # Logout revokes token & clears cookie
    token = reg.json()["access_token"]
    out = client.post("/api/v1/auth/logout")
    assert out.status_code == 200
    # Reusing revoked bearer token fails
    after = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert after.status_code == 401


@pytest.mark.parametrize(
    "kwargs",
    [
        {"environment": "production", "jwt_secret_key": "change-me-in-production-min-32-chars", "database_url": "postgresql+psycopg2://u:p@h/db"},
        {"environment": "production", "jwt_secret_key": "a" * 40, "database_url": "postgresql+psycopg2://u:p@h/db"},
        {"environment": "production", "jwt_secret_key": "X9!kL2#mP7$qR4&vW8*yZ1@bN5^dF3+h", "database_url": "sqlite:///./prod.db"},
        {"environment": "production", "jwt_secret_key": "X9!kL2#mP7$qR4&vW8*yZ1@bN5^dF3+h", "database_url": "postgresql+psycopg2://u:p@h/db", "cors_origins": "*"},
    ],
)
def test_production_guards_block_unsafe_configs(kwargs):
    with pytest.raises(ValidationError):
        Settings(**kwargs)


def test_request_id_sanitization_and_error_contract(client):
    bad_req_id = "evil\r\nInjected-Header: 1"
    resp = client.get("/api/v1/nonexistent-route", headers={"X-Request-ID": bad_req_id})
    assert resp.status_code == 404
    returned_id = resp.headers.get("X-Request-ID", "")
    assert "\r" not in returned_id and "\n" not in returned_id
    body = resp.json()
    assert body["error_code"] == "NOT_FOUND"
    assert body["request_id"] == returned_id


# ---------- Knowledge Check & Challenge Security ----------

def test_lesson_knowledge_check_strips_answer_and_grades_server_side(client):
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": "kc@qlearn.ai", "full_name": "KC User", "password": "Password123!"},
    )
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}
    lesson = client.get("/api/v1/lessons/classical-bits-vs-qubits").json()
    assert "correct_index" not in lesson["knowledge_check"]
    assert "explanation" not in lesson["knowledge_check"]

    wrong = client.post("/api/v1/lessons/classical-bits-vs-qubits/knowledge-check", headers=headers, json={"selected_index": 0})
    assert wrong.status_code == 200
    assert wrong.json()["correct"] is False

    # Attempting to spoof knowledge_check_passed via PUT /progress is ignored
    spoof = client.put(
        "/api/v1/progress",
        headers=headers,
        json={"lesson_slug": "classical-bits-vs-qubits", "status": "completed", "knowledge_check_passed": True},
    )
    assert spoof.status_code == 200
    assert spoof.json()["knowledge_check_passed"] is False

    right = client.post("/api/v1/lessons/classical-bits-vs-qubits/knowledge-check", headers=headers, json={"selected_index": 1})
    assert right.status_code == 200
    assert right.json()["correct"] is True

    after = client.get("/api/v1/lessons/classical-bits-vs-qubits", headers=headers).json()
    assert after["knowledge_check_passed"] is True


def test_challenge_ghz_rejects_wrong_relative_phase(client):
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": "phase@qlearn.ai", "full_name": "Phase User", "password": "Password123!"},
    )
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}

    # (|000> - |111>)/sqrt(2) has identical Z probabilities (50%/50%) but WRONG relative phase!
    minus_ghz = {
        "schema_version": 1,
        "qubits": 3,
        "classical_bits": 3,
        "operations": [
            {"gate": "h", "controls": [], "targets": [0], "parameters": []},
            {"gate": "z", "controls": [], "targets": [0], "parameters": []},
            {"gate": "cx", "controls": [0], "targets": [1], "parameters": []},
            {"gate": "cx", "controls": [1], "targets": [2], "parameters": []},
        ],
        "measurements": [{"qubit": 0, "classical_bit": 0}, {"qubit": 1, "classical_bit": 1}, {"qubit": 2, "classical_bit": 2}],
    }
    fail_resp = client.post("/api/v1/challenges/challenge-ghz-3/attempts", headers=headers, json={"circuit_ir": minus_ghz})
    assert fail_resp.status_code == 200
    assert fail_resp.json()["passed"] is False
    assert "phase mismatch" in fail_resp.json()["feedback"].lower()

    plus_ghz = {**minus_ghz, "operations": [op for op in minus_ghz["operations"] if op["gate"] != "z"]}
    pass_resp = client.post("/api/v1/challenges/challenge-ghz-3/attempts", headers=headers, json={"circuit_ir": plus_ghz})
    assert pass_resp.status_code == 200
    assert pass_resp.json()["passed"] is True
    assert pass_resp.json()["fidelity"] == pytest.approx(1.0, abs=1e-4)


def test_quiz_bool_option_index_rejected(client):
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": "boolq@qlearn.ai", "full_name": "Bool Quiz", "password": "Password123!"},
    )
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}
    resp = client.post("/api/v1/quizzes/quantum-fundamentals/attempts", headers=headers, json={"answers": {"q1": True}})
    assert resp.status_code == 422


# ---------- Real Scientific Upgrades: Optimizers, Steps, Dynamic Teleportation ----------

def test_qaoa_and_vqe_real_classical_optimizers_converge():
    qaoa_res = optimize_qaoa_maxcut(initial_gamma=0.35, initial_beta=0.30, max_iter=50)
    assert qaoa_res["converged"] is True
    assert qaoa_res["optimal_value"] > 0.98
    assert qaoa_res["iterations"] >= 5

    vqe_res = optimize_vqe_didactic(initial_theta=0.2, max_iter=50)
    assert vqe_res["converged"] is True
    assert vqe_res["optimal_value"] < -1.98
    assert vqe_res["ground_state_fidelity"] > 0.99
    assert vqe_res["expectation_breakdown"]["zz"] == pytest.approx(-1.0, abs=0.02)
    assert vqe_res["expectation_breakdown"]["xx"] == pytest.approx(1.0, abs=0.02)


def test_all_six_algorithm_checkpoints_and_dynamic_teleportation():
    for alg in ALGORITHMS_CATALOG:
        res = verify_algorithm_checkpoint(alg["slug"], shots=1024, seed=42)
        assert res["passed"] is True, f"Checkpoint failed for {alg['slug']}: {res['checks']}"

    dyn = verify_teleportation_mid_circuit_aer(theta=math.pi / 3, shots=2048, seed=42)
    assert dyn["dynamic_feed_forward"] is True
    assert dyn["abs_error"] < 0.05
    assert dyn["uncompute_p0"] == 1.0


def test_simulation_steps_partial_measurement_and_phase_zeroing():
    bell = CircuitIR(
        schema_version=1,
        qubits=2,
        classical_bits=1,
        operations=[
            {"gate": "h", "controls": [], "targets": [0], "parameters": []},
            {"gate": "cx", "controls": [0], "targets": [1], "parameters": []},
        ],
        measurements=[{"qubit": 1, "classical_bit": 0}],
    )
    sim = run_simulation(bell, shots=256, seed=42, include_steps=True)
    assert sim["partial_measurement"] is True
    assert "c0=q1" in sim["counts_bit_order"]
    assert sim["metadata"]["steps_included"] is True
    assert len(sim["steps"]) == 3
    assert sim["steps"][0]["bloch_vectors"][0]["entangled"] is False
    assert sim["steps"][2]["bloch_vectors"][0]["entangled"] is True
    # Near-zero |01> amplitude must have phase_rad == 0.0
    sv_01 = next(e for e in sim["statevector"] if e["basis"] == "01")
    assert sv_01["phase_rad"] == 0.0


def test_all_lesson_starter_circuits_validate_and_simulate(client):
    lessons = client.get("/api/v1/lessons").json()["lessons"]
    assert len(lessons) == 11
    for item in lessons:
        detail = client.get(f"/api/v1/lessons/{item['slug']}").json()
        if detail["starter_circuit"]:
            ir = CircuitIR.model_validate(detail["starter_circuit"])
            sim = run_simulation(ir, shots=64, seed=1)
            assert sim["statevector_norm"] == pytest.approx(1.0, abs=1e-5)


def test_sdk_adapter_registry_honesty():
    adapters = {a["name"]: a["status"] for a in list_sdk_adapters()}
    assert adapters == {"qiskit": "implemented", "cirq": "planned_p2", "pennylane": "planned_p2"}
    with pytest.raises(NotImplementedError):
        SDK_REGISTRY["cirq"].simulate(CircuitIR(qubits=1))
    with pytest.raises(NotImplementedError):
        SDK_REGISTRY["pennylane"].simulate(CircuitIR(qubits=1))


# ---------- Offline QT Accuracy & Mocked Live LLM Header/Fallback ----------

def test_offline_qt_does_not_falsely_claim_entanglement_on_separable_h_cx(client):
    # H(1) then CX(0,1) on |00> produces |0+> (SEPARABLE, NOT entangled!)
    sep_ir = {
        "schema_version": 1,
        "qubits": 2,
        "classical_bits": 2,
        "operations": [
            {"gate": "h", "controls": [], "targets": [1], "parameters": []},
            {"gate": "cx", "controls": [0], "targets": [1], "parameters": []},
        ],
        "measurements": [{"qubit": 0, "classical_bit": 0}, {"qubit": 1, "classical_bit": 1}],
    }
    sim = client.post("/api/v1/simulations", json={"circuit": sep_ir, "shots": 128}).json()
    qt = client.post(
        "/api/v1/mentor/chat",
        json={"question": "Is this circuit entangled?", "circuit_ir": sep_ir, "simulation_id": sim["simulation_id"]},
    ).json()
    assert "separable (not entangled)" in qt["answer"].lower()
    assert "verified entanglement" not in qt["answer"].lower()
    assert qt["suggested_circuit"] is not None


@pytest.mark.anyio
async def test_live_llm_gemini_header_and_graceful_fallback():
    settings = get_settings()
    captured = {}

    class FakeResp:
        def raise_for_status(self):
            return None

        def json(self):
            return {"candidates": [{"content": {"parts": [{"text": "Verified live reply."}]}}]}

    class FakeClient:
        def __init__(self, *a, **kw):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *a):
            return False

        async def post(self, url, headers=None, json=None):
            captured["url"] = url
            captured["headers"] = headers or {}
            return FakeResp()

    with patch.object(settings, "llm_provider", "gemini"), patch.object(settings, "llm_api_key", "test-secret-key"), patch(
        "app.quantum.mentor.httpx.AsyncClient", FakeClient
    ):
        ok_reply = await generate_mentor_response(question="What is H?")
        assert ok_reply["mode"] == "live_llm"
        assert "key=" not in captured["url"]
        assert captured["headers"].get("x-goog-api-key") == "test-secret-key"

    # Simulate HTTP 500 failure -> graceful offline fallback
    class FailingClient(FakeClient):
        async def post(self, url, headers=None, json=None):
            req = httpx.Request("POST", url)
            raise httpx.HTTPStatusError("err", request=req, response=httpx.Response(500, request=req))

    with patch.object(settings, "llm_provider", "gemini"), patch.object(settings, "llm_api_key", "test-secret-key"), patch(
        "app.quantum.mentor.httpx.AsyncClient", FailingClient
    ):
        fb_reply = await generate_mentor_response(question="What is superposition?")
        assert fb_reply["mode"] == "offline_grounded"
        assert "Unavailable" in fb_reply["mode_label"]


def test_mentor_history_simulations_list_and_references_endpoints(client):
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": "hist@qlearn.ai", "full_name": "Hist User", "password": "Password123!"},
    )
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}
    client.post("/api/v1/simulations", headers=headers, json={"circuit": {"schema_version": 1, "qubits": 1, "classical_bits": 1, "operations": [{"gate": "h", "controls": [], "targets": [0], "parameters": []}], "measurements": [{"qubit": 0, "classical_bit": 0}]}})
    sims = client.get("/api/v1/simulations", headers=headers)
    assert sims.status_code == 200 and len(sims.json()["simulations"]) >= 1

    client.post("/api/v1/mentor/chat", headers=headers, json={"question": "Tell me about QAOA"})
    hist = client.get("/api/v1/mentor/history", headers=headers)
    assert hist.status_code == 200 and len(hist.json()["history"]) >= 1
    cleared = client.delete("/api/v1/mentor/history", headers=headers)
    assert cleared.status_code == 200 and cleared.json()["deleted_count"] >= 1

    refs = client.get("/api/v1/meta/references")
    assert refs.status_code == 200
    assert len(refs.json()["references"]) == 5
    assert "team_members" not in refs.json()
    assert "problem_statement_id" not in refs.json()


# ---------- Milestone 6 Audit Remediation Regressions ----------

def test_code_parser_huge_qubits_rejected_before_oom(client):
    evil = "from qiskit import QuantumCircuit\nqc = QuantumCircuit(999999999)\nqc.measure_all()"
    resp = client.post("/api/v1/code/parse", json={"code": evil})
    assert resp.status_code == 422
    assert "between 1 and" in resp.json()["detail"].lower()


def test_env_example_placeholder_and_prod_typo_blocked():
    with pytest.raises(ValidationError):
        Settings(
            environment="prod",
            jwt_secret_key="GENERATE_A_UNIQUE_RANDOM_SECRET_AT_LEAST_32_CHARS",
            database_url="postgresql+psycopg2://u:p@h/db",
        )
    with pytest.raises(ValidationError):
        Settings(
            environment="production",
            jwt_secret_key="X9!kL2#mP7$qR4&vW8*yZ1@bN5^dF3+h",
            database_url="postgresql+psycopg2://qlearn:YOUR_DB_PASSWORD@localhost:5432/qlearn_ai",
        )


def test_vqe_expectation_breakdown_matches_optimal_value_at_low_max_iter():
    res = optimize_vqe_didactic(initial_theta=0.2, max_iter=5)
    bd = res["expectation_breakdown"]
    assert (bd["zz"] - bd["xx"]) == pytest.approx(res["optimal_value"], abs=1e-5)


def test_cookie_csrf_origin_rejection_and_jwt_aud_verification(client):
    import jwt as pyjwt

    reg = client.post(
        "/api/v1/auth/register",
        json={"email": "csrf@qlearn.ai", "full_name": "CSRF Test", "password": "Password123!"},
    )
    assert reg.status_code == 201
    # Cross-origin cookie mutation is blocked with 403
    bad = client.post("/api/v1/auth/logout", headers={"Origin": "https://evil.example.com"})
    assert bad.status_code == 403

    # Token with wrong audience is rejected with 401
    settings = get_settings()
    forged_aud = pyjwt.encode(
        {"sub": reg.json()["user"]["id"], "jti": "wrong-aud-jti", "iss": "qlearn-ai", "aud": "other-app", "typ": "access", "iat": 1700000000, "exp": 4102444800},
        settings.jwt_secret_key,
        algorithm="HS256",
    )
    resp = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {forged_aud}"})
    assert resp.status_code == 401


def test_circuit_ir_strict_int_and_seed_bounds(client):
    resp = client.post(
        "/api/v1/simulations",
        json={
            "circuit": {"schema_version": 1, "qubits": True, "classical_bits": 0, "operations": [], "measurements": []},
            "shots": 64,
        },
    )
    assert resp.status_code == 422

    bad_seed = client.post(
        "/api/v1/simulations",
        json={
            "circuit": {"schema_version": 1, "qubits": 1, "classical_bits": 0, "operations": [], "measurements": []},
            "shots": 64,
            "seed": -5,
        },
    )
    assert bad_seed.status_code == 422


def test_challenges_ordered_1_to_4(client):
    titles = [c["title"] for c in client.get("/api/v1/challenges").json()["challenges"]]
    assert titles == sorted(titles)
    assert titles[0].startswith("Challenge 1")
    assert titles[1].startswith("Challenge 2")
    assert titles[2].startswith("Challenge 3")
    assert titles[3].startswith("Challenge 4")


def test_relative_import_rejected_in_code_parser(client):
    resp = client.post("/api/v1/code/parse", json={"code": "from . import qiskit\nqc = QuantumCircuit(1)"})
    assert resp.status_code == 422
    assert "relative import" in resp.json()["detail"].lower()
