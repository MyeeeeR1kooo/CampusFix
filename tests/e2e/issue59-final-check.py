"""Issue #59 HTTP acceptance against a disposable, seeded PostgreSQL stack."""

import json
import os
import platform
import statistics
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlparse
from uuid import uuid4

import httpx


base = os.environ["ISSUE59_BASE_URL"].rstrip("/")
host = urlparse(base).hostname
if os.environ.get("ISSUE59_DISPOSABLE") != "1" or not (
    host in {"localhost", "127.0.0.1"} or (host and host.startswith("campusfix59-api"))
):
    raise SystemExit("Issue #59 checks require a dedicated local test server")
origin = os.environ["ISSUE59_ORIGIN"]
output = Path(sys.argv[1])
results = {
    "started_at": datetime.now(timezone.utc).isoformat(),
    "base_url": base,
    "machine": {
        "platform": platform.platform(),
        "processor": platform.processor(),
        "logical_cpus": os.cpu_count(),
        "python": platform.python_version(),
    },
    "cycles": [],
    "permission_checks": [],
    "samples_ms": {},
}


def check(response, status, label):
    if response.status_code != status:
        raise AssertionError(f"{label}: expected {status}, got {response.status_code}: {response.text[:300]}")
    return response.json() if response.content else None


def post(client, path, payload, status=200):
    return check(client.post(path, json=payload, headers={"Origin": origin}), status, path)


def denied(client, path, payload, status):
    response = client.post(path, json=payload, headers={"Origin": origin})
    check(response, status, path)
    results["permission_checks"].append({"path": path.rsplit("/", 1)[-1], "status": status})


def create_ticket(client, title, description, location_id):
    fields = {
        "title": title,
        "description": description,
        "category": "FURNITURE",
        "location_id": str(location_id),
    }
    parts = [(name, (None, value)) for name, value in fields.items()]
    return check(client.post("/api/tickets", files=parts, headers={"Origin": origin}), 201, "create")


try:
    clients = {role: httpx.Client(base_url=base, timeout=15) for role in ("REPORTER", "TECHNICIAN", "ADMIN")}
    reporter, technician, admin = (clients[role] for role in ("REPORTER", "TECHNICIAN", "ADMIN"))
    check(reporter.get("/api/tickets"), 401, "anonymous list")
    results["permission_checks"].append({"path": "anonymous_list", "status": 401})
    users = {}
    for role, client in clients.items():
        users[role] = post(client, "/api/auth/login", {
            "email": f"{role.lower()}@example.invalid",
            "password": os.environ[f"SEED_{role}_PASSWORD"],
        })
    empty = check(admin.get("/api/tickets?limit=1"), 200, "empty test database")
    assert empty["items"] == [] and empty.get("next_cursor") is None, "Test database must contain no tickets"
    location = check(reporter.get("/api/locations?limit=100"), 200, "locations")["items"][0]
    for role in ("REPORTER", "TECHNICIAN"):
        check(clients[role].get("/api/admin/analytics"), 403, "analytics permission")
        results["permission_checks"].append({"path": f"{role.lower()}_analytics", "status": 403})

    ticket_ids = []
    for number in range(20):
        started = time.perf_counter()
        ticket = create_ticket(reporter, f"Issue 59 cycle {number + 1}", "Disposable acceptance fixture", location["id"])
        ticket_id = ticket["id"]
        path = f"/api/tickets/{ticket_id}"
        ticket_ids.append(ticket_id)
        if number == 0:
            check(technician.get(path), 404, "unassigned technician detail")
            results["permission_checks"].append({"path": "unassigned_detail", "status": 404})
            denied(reporter, path + "/review", {"decision": "APPROVE", "category": "FURNITURE", "priority": "HIGH", "expected_version": 1}, 403)
            assert check(reporter.get(path), 200, "unchanged after denied review")["version"] == 1
        ticket = post(admin, path + "/review", {"decision": "APPROVE", "category": "FURNITURE", "priority": "HIGH", "expected_version": 1})
        assert (ticket["status"], ticket["version"]) == ("PENDING_ASSIGNMENT", 2)
        ticket = post(admin, path + "/assign", {"technician_id": users["TECHNICIAN"]["id"], "expected_version": 2})
        assert (ticket["status"], ticket["version"]) == ("ASSIGNED", 3)
        if number == 0:
            denied(reporter, path + "/start", {"expected_version": 3}, 403)
            assert check(admin.get(path), 200, "unchanged after denied start")["version"] == 3
        ticket = post(technician, path + "/start", {"expected_version": 3, "note": "On site"})
        assert (ticket["status"], ticket["version"]) == ("IN_PROGRESS", 4)
        ticket = check(technician.post(path + "/resolve", data={"expected_version": "4", "resolution_note": "Repaired fixture"}, headers={"Origin": origin}), 200, "resolve")
        assert (ticket["status"], ticket["version"]) == ("PENDING_CONFIRMATION", 5)
        confirm_body = {"expected_version": 5, "idempotency_key": str(uuid4())}
        if number == 0:
            denied(admin, path + "/confirm", confirm_body, 403)
            assert check(reporter.get(path), 200, "unchanged after denied confirm")["version"] == 5
        ticket = post(reporter, path + "/confirm", confirm_body)
        assert (ticket["status"], ticket["version"]) == ("CLOSED", 6)
        replay = post(reporter, path + "/confirm", confirm_body)
        assert replay == ticket
        detail = check(reporter.get(path), 200, "closed detail")
        events = [entry["type"] for entry in detail["timeline"] if entry["kind"] == "EVENT"]
        assert events == ["TICKET_SUBMITTED", "TICKET_APPROVED", "TICKET_ASSIGNED", "WORK_STARTED", "RESOLUTION_SUBMITTED", "TICKET_CLOSED"]
        results["cycles"].append({"number": number + 1, "ticket_id": ticket_id, "status": "PASS", "elapsed_ms": round((time.perf_counter() - started) * 1000, 2)})

    for number in range(480):
        ticket = create_ticket(reporter, f"Issue 59 load {number + 1}", "Disposable performance fixture", location["id"])
        ticket_ids.append(ticket["id"])
    assert len(ticket_ids) == len(set(ticket_ids)) == 500
    all_items = 0
    cursor = None
    while True:
        data = check(admin.get("/api/tickets", params={"limit": 100, **({"cursor": cursor} if cursor else {})}), 200, "all tickets")
        all_items += len(data["items"])
        cursor = data.get("next_cursor")
        if not cursor:
            break
    assert all_items == 500
    results["fixture_tickets"] = all_items

    endpoints = {
        "list": lambda: admin.get("/api/tickets", params={"limit": 50}),
        "detail": lambda: admin.get(f"/api/tickets/{ticket_ids[0]}"),
        "analytics": lambda: admin.get("/api/admin/analytics"),
    }
    for name, request in endpoints.items():
        for _ in range(5):
            check(request(), 200, name + " warmup")
        samples = []
        for _ in range(100):
            started = time.perf_counter_ns()
            check(request(), 200, name)
            samples.append(round((time.perf_counter_ns() - started) / 1_000_000, 3))
        results["samples_ms"][name] = samples
    results["p95_ms"] = {name: round(statistics.quantiles(values, n=100, method="inclusive")[94], 3) for name, values in results["samples_ms"].items()}
    assert results["p95_ms"]["list"] <= 1000
    assert results["p95_ms"]["detail"] <= 1000
    assert results["p95_ms"]["analytics"] <= 3000
    results["result"] = "PASS"
except Exception as error:
    results["result"] = "FAIL"
    results["error"] = f"{type(error).__name__}: {error}"
    raise
finally:
    results["finished_at"] = datetime.now(timezone.utc).isoformat()
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(results, indent=2) + "\n")
    for client in locals().get("clients", {}).values():
        client.close()
