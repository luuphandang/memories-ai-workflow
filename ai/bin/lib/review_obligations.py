"""Every reported finding has an owner, guidance and an independently verified outcome."""
from __future__ import annotations

import json
from pathlib import Path


def latest_ledger(directory: Path, state: dict, before_cycle: int | None = None) -> dict:
    limit = int(state.get("review_cycle", 0)) + 1 if before_cycle is None else before_cycle
    for path in sorted((directory / "review-history").glob("cycle-*.json"), reverse=True):
        data = json.loads(path.read_text())
        cycle = int(data.get("review_cycle", 0))
        if not 0 < cycle < limit:
            continue
        if any(data.get(key, state.get(key, default)) != state.get(key, default) for key, default in (("implementation_cycle", 1), ("change_cycle", 0))):
            continue
        return data
    return {}


def finding_errors(review: dict, prior: dict) -> list[str]:
    errors = []
    findings = review.get("findings", [])
    ids = [item.get("finding_id") for item in findings]
    if len(set(ids)) != len(ids) or any(not str(value or "").strip() for value in ids):
        errors.append("finding IDs must be unique and non-empty")
    for item in findings:
        guidance = item.get("implementation_guidance") or {}
        if not all(str(item.get(key, "")).strip() for key in ("title", "evidence", "expected_fix")) or not str(guidance.get("approach", "")).strip() or any(not guidance.get(key) or any(not str(value).strip() for value in guidance[key]) for key in ("code_locations", "tests", "done_when")):
            errors.append("every finding needs evidence and complete implementation guidance: " + str(item.get("finding_id")))
    outcomes = review.get("review_coverage", {}).get("prior_findings", [])
    outcome_ids = [item.get("finding_id") for item in outcomes if item.get("finding_id")]
    if len(outcome_ids) != len(set(outcome_ids)):
        errors.append("duplicate prior finding outcomes")
    by_id = {item.get("finding_id"): item for item in outcomes}
    for item in prior.get("findings", []):
        finding_id = item.get("finding_id")
        outcome = by_id.get(finding_id)
        if not outcome or not str(outcome.get("evidence", "")).strip():
            errors.append("prior finding missing verified outcome: " + str(finding_id))
        elif outcome.get("status") == "regressed" and finding_id not in ids:
            errors.append("unresolved prior finding must remain in findings: " + str(finding_id))
        elif outcome.get("status") in {"resolved", "not_applicable"} and finding_id in ids:
            errors.append("finding cannot be both closed and open: " + str(finding_id))
    if review.get("verdict") == "pass" and (findings or any(item.get("status") not in {"resolved", "not_applicable"} for item in outcomes)):
        errors.append("pass requires every finding to be resolved, including minor/note")
    return errors


def pending_findings(review: dict, prior: dict, *, verified: bool) -> list[dict]:
    pending = {item["finding_id"]: item for item in prior.get("findings", []) if item.get("finding_id")}
    if verified:
        for item in review.get("review_coverage", {}).get("prior_findings", []):
            if item.get("status") in {"resolved", "not_applicable"}:
                pending.pop(item.get("finding_id"), None)
    pending.update({item["finding_id"]: item for item in review.get("findings", []) if item.get("finding_id")})
    return list(pending.values())


def checklist_errors(progress: dict, findings: list[dict]) -> list[str]:
    rows = progress.get("checklist", [])
    errors = []
    for finding in findings:
        finding_id = finding["finding_id"]
        matches = [row for row in rows if row.get("source") == "review_finding" and row.get("source_ref") == finding_id]
        if len(matches) != 1 or matches[0].get("status") != "completed" or not str(matches[0].get("evidence", "")).strip():
            errors.append("finding not completed with evidence: " + finding_id)
    return errors


def scope_errors(review: dict, inventory: dict[str, list[str]]) -> list[str]:
    required = []
    if inventory.get("backend"):
        required += ["backend_architecture", "backend_solid_dry"]
    if inventory.get("frontend"):
        required += ["frontend_component_reuse", "frontend_component_api"]
    areas = review.get("review_coverage", {}).get("risk_areas", [])
    errors = []
    for name in required:
        matches = [area for area in areas if area.get("area") == name]
        allowed = {"reviewed", "not_applicable"} if name == "frontend_component_api" else {"reviewed"}
        if len(matches) != 1 or matches[0].get("status") not in allowed or not str(matches[0].get("evidence", "")).strip():
            errors.append("missing repository review evidence: " + name)
    return errors
