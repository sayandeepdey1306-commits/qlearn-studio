"""Verification suite for QLearn AI Hult Prize final prototype upgrades."""

from app.core.config import get_settings


def _register_and_headers(client, email: str, full_name: str, role_attempt: str | None = None):
    payload = {
        "email": email,
        "full_name": full_name,
        "password": "StrongPassword123!",
        "learner_level": "beginner",
    }
    if role_attempt is not None:
        payload["role"] = role_attempt
    resp = client.post("/api/v1/auth/register", json=payload)
    assert resp.status_code == 201, resp.text
    data = resp.json()
    return data["user"], {"Authorization": f"Bearer {data['access_token']}"}


def test_real_hardware_noise_lab_model(client):
    bell_ir = {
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
    }

    # Zero-noise Aer NoiseModel preserves ideal distribution up to finite-shot RNG variation
    # (AerSimulator with noise_model=nm selects a different default method/RNG stream than statevector)
    r0 = client.post(
        "/api/v1/simulations",
        json={
            "circuit": bell_ir,
            "shots": 1024,
            "seed": 42,
            "noise_config": {"enabled": True, "depolarizing_1q": 0.0, "depolarizing_2q": 0.0, "readout_error": 0.0},
        },
    )
    assert r0.status_code == 200, r0.text
    ns0 = r0.json()["result"]["noise_simulation"]
    assert ns0["enabled"] is True
    assert ns0["distribution_fidelity"] >= 0.99
    assert ns0["total_variation_distance"] <= 0.03

    # High depolarizing + readout noise visibly degrades fidelity
    r1 = client.post(
        "/api/v1/simulations",
        json={
            "circuit": bell_ir,
            "shots": 2048,
            "seed": 42,
            "noise_config": {"enabled": True, "depolarizing_1q": 0.05, "depolarizing_2q": 0.25, "readout_error": 0.10},
        },
    )
    assert r1.status_code == 200, r1.text
    ns1 = r1.json()["result"]["noise_simulation"]
    assert ns1["parameters"]["depolarizing_2q"] == 0.25
    assert sum(ns1["noisy_counts"].values()) == 2048
    assert ns1["distribution_fidelity"] < 0.96
    assert ns1["total_variation_distance"] > 0.03
    assert set(ns1["noisy_counts"].keys()) - {"00", "11"}  # error leakage into 01/10


def test_applied_qaoa_impact_scenarios_and_404(client):
    lst = client.get("/api/v1/impact-cases")
    assert lst.status_code == 200
    scenarios = lst.json()["scenarios"]
    slugs = [s["slug"] for s in scenarios]
    assert slugs == ["rural-vaccine-routing", "solar-microgrid-balancing", "disaster-shift-scheduling"]

    for slug in slugs:
        sol = client.post(f"/api/v1/impact-cases/{slug}/solve", json={"depth_p": 2, "max_iter": 60})
        assert sol.status_code == 200, f"{slug}: {sol.text}"
        body = sol.json()
        assert body["exact_classical_optimum"] > 0
        assert body["expected_cut_value"] <= body["exact_classical_optimum"] + 1e-3
        assert body["approximation_ratio"] >= 0.70, f"Low ratio on {slug}: {body['approximation_ratio']}"
        assert len(body["recommended_bitstring"]) == len(body["scenario"]["nodes"])
        assert body["optimal_bitstrings_classical"]
        assert body["iterations"] >= 5

    missing = client.post("/api/v1/impact-cases/nonexistent-city/solve", json={})
    assert missing.status_code == 404


def test_vernacular_qt_mentor_modes(client):
    bell_ir = {
        "schema_version": 1,
        "qubits": 2,
        "classical_bits": 2,
        "operations": [
            {"gate": "h", "controls": [], "targets": [0], "parameters": []},
            {"gate": "cx", "controls": [0], "targets": [1], "parameters": []},
        ],
        "measurements": [],
    }
    sim = client.post("/api/v1/simulations", json={"circuit": bell_ir, "shots": 512, "seed": 42})
    assert sim.status_code == 200
    sim_id = sim.json()["simulation_id"]

    expected_markers = {
        "en": "",
        "hinglish": "[Hinglish Mode]",
        "hi": "[हिन्दी मोड]",
        "bn": "[বাংলা মোড]",
        "ta": "[தமிழ் முறை]",
    }
    for lang, marker in expected_markers.items():
        resp = client.post(
            "/api/v1/mentor/chat",
            json={
                "question": "Explain this Bell state result",
                "circuit_ir": bell_ir,
                "simulation_id": sim_id,
                "language": lang,
            },
        )
        assert resp.status_code == 200, resp.text
        data = resp.json()
        assert data["language"] == lang
        if marker:
            assert marker in data["answer"]

    # Unknown language falls back safely to English
    fallback = client.post("/api/v1/mentor/chat", json={"question": "What is H?", "language": "xx"})
    assert fallback.status_code == 200
    assert fallback.json()["language"] == "en"


def test_skill_passport_opt_in_privacy_and_hmac_verify(client):
    alice, alice_h = _register_and_headers(client, "alice.passport@qlearn.ai", "Alice Quantum")
    _, bob_h = _register_and_headers(client, "bob.passport@qlearn.ai", "Bob Learner")
    assert alice["public_passport_enabled"] is False

    # Private by default: anonymous (no cookie) & Bob blocked with non-enumerating 404
    client.cookies.clear()
    assert client.get(f"/api/v1/passport/{alice['id']}").status_code == 404
    assert client.get(f"/api/v1/passport/{alice['id']}", headers=bob_h).status_code == 404

    # Owner can view private passport without leaking email
    own = client.get(f"/api/v1/passport/{alice['id']}", headers=alice_h)
    assert own.status_code == 200
    assert "email" not in own.json()["passport"]
    digest = own.json()["integrity"]["digest"]
    assert len(digest) == 64

    # Enable public sharing
    tog = client.patch("/api/v1/auth/me", json={"public_passport_enabled": True}, headers=alice_h)
    assert tog.status_code == 200
    assert tog.json()["user"]["public_passport_enabled"] is True

    # Now anonymous read succeeds (clear TestClient cookie jar first) and HMAC verification detects tampering
    client.cookies.clear()
    pub = client.get(f"/api/v1/passport/{alice['id']}")
    assert pub.status_code == 200
    assert pub.json()["public_sharing_enabled"] is True

    ok_ver = client.get(f"/api/v1/passport/{alice['id']}/verify", params={"digest": digest})
    assert ok_ver.status_code == 200 and ok_ver.json()["valid"] is True

    bad_ver = client.get(f"/api/v1/passport/{alice['id']}/verify", params={"digest": "0" * 64})
    assert bad_ver.status_code == 200 and bad_ver.json()["valid"] is False


def test_instructor_rbac_heatmap_csv_escaping_and_impact_metrics(client):
    # Cannot self-escalate via open registration
    inj_user, inj_h = _register_and_headers(
        client,
        "formula.student@qlearn.ai",
        '=HYPERLINK("http://evil.test","Click")',
        role_attempt="instructor",
    )
    assert inj_user["role"] == "student"

    # Unauthenticated (clear cookie jar) & student blocked from Faculty Console
    client.cookies.clear()
    assert client.get("/api/v1/instructor/analytics").status_code == 401
    assert client.get("/api/v1/instructor/analytics", headers=inj_h).status_code == 403
    assert client.get("/api/v1/instructor/export.csv", headers=inj_h).status_code == 403

    # Student submits a quiz with a deliberate mistake on q1 (correct_index=1, submit 0)
    q_resp = client.post(
        "/api/v1/quizzes/quantum-fundamentals/attempts",
        json={"answers": {"q1": 0, "q2": 2, "q3": 0, "q4": 3}},
        headers=inj_h,
    )
    assert q_resp.status_code == 200, q_resp.text

    # Seeded dev educator signs in and reads heatmap + CSV
    settings = get_settings()
    login = client.post(
        "/api/v1/auth/login",
        json={"email": "instructor@qlearn.ai", "password": settings.demo_instructor_password},
    )
    assert login.status_code == 200, login.text
    assert login.json()["user"]["role"] == "instructor"
    inst_h = {"Authorization": f"Bearer {login.json()['access_token']}"}

    analytics = client.get("/api/v1/instructor/analytics", headers=inst_h)
    assert analytics.status_code == 200, analytics.text
    body = analytics.json()
    assert body["cohort_summary"]["total_students"] >= 1
    q1_row = next(
        r for r in body["misconception_heatmap"] if r["quiz_slug"] == "quantum-fundamentals" and r["question_id"] == "q1"
    )
    assert q1_row["attempts"] >= 1
    assert q1_row["missed"] >= 1
    assert 0.0 < q1_row["miss_rate_pct"] <= 100.0

    csv_resp = client.get("/api/v1/instructor/export.csv", headers=inst_h)
    assert csv_resp.status_code == 200
    assert "text/csv" in csv_resp.headers["content-type"]
    # Formula injection must be prefixed with leading single quote
    assert "'=HYPERLINK" in csv_resp.text

    # Public Impact Telemetry returns live DB counts without PII
    metrics_resp = client.get("/api/v1/impact/metrics")
    assert metrics_resp.status_code == 200
    m = metrics_resp.json()
    assert m["data_source"] == "live_database"
    assert m["metrics"]["learners"] >= 1
    assert m["metrics"]["educators"] >= 1
    assert m["metrics"]["quiz_attempts"] >= 1
    assert m["curriculum_catalog"]["lessons"] == 11
    assert m["curriculum_catalog"]["impact_scenarios"] == 3
    assert "email" not in str(m).lower()
