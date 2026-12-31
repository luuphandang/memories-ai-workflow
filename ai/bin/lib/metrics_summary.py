"""Partial telemetry is not a zero-cost/zero-token observation."""
from __future__ import annotations

import math

USAGE_KEYS = ("input_tokens", "cache_creation_input_tokens", "cache_read_input_tokens", "output_tokens", "num_turns", "total_cost_usd")


def number(value):
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value) or value < 0:
        return None
    return value


def summarize(events: list[dict], *, include_events: bool = True) -> dict:
    original_count = len(events)
    unique = []
    seen = {}
    for event in events:
        key = event.get("event_id")
        if key and key in seen:
            if event != seen[key]:
                raise ValueError("Conflicting telemetry for one event_id")
            continue
        if key:
            seen[key] = event
        unique.append(event)
    events = unique
    result = {"schema_version": 2, "attempts": len(events), "duplicate_events": original_count - len(events),
              "implement_attempts": sum(e.get("phase") == "implement" for e in events),
              "review_attempts": sum(e.get("phase") == "review" for e in events),
              "resumed_attempts": sum(bool(e.get("resumed")) for e in events),
              "coverage": {}, "known_totals": {}}
    for key in (*USAGE_KEYS, "duration_seconds"):
        values = [number(e.get(key) if key == "duration_seconds" else (e.get("usage") or {}).get(key)) for e in events]
        known = [v for v in values if v is not None]
        result["coverage"][key] = {"known": len(known), "total": len(events)}
        subtotal = round(sum(known), 6) if known else None
        result["known_totals"][key] = subtotal
        result[key] = subtotal if events and len(known) == len(events) else None
    contexts = []
    for event in events:
        usage = event.get("usage") or {}
        # Codex input_tokens includes cached input; Claude reports disjoint buckets.
        keys = ("input_tokens",) if event.get("agent") == "codex" else USAGE_KEYS[:3]
        values = [number(usage.get(key)) for key in keys]
        contexts.append(sum(values) if all(v is not None for v in values) else None)
    known_contexts = [v for v in contexts if v is not None]
    result["total_context_tokens"] = sum(known_contexts) if events and len(known_contexts) == len(events) else None
    result["known_totals"]["total_context_tokens"] = sum(known_contexts) if known_contexts else None
    result["coverage"]["total_context_tokens"] = {"known": len(known_contexts), "total": len(events)}
    result["coverage"]["observed_model"] = {"known": sum(bool((e.get("model") or {}).get("observed")) for e in events), "total": len(events)}
    if include_events:
        result["by_slice"] = {}
        groups = {}
        for event in events:
            groups.setdefault(event.get("slice_id") or "whole-task", []).append(event)
        for key, group in groups.items():
            bucket = summarize(group, include_events=False)
            bucket.update(context_tokens=bucket["total_context_tokens"], cost_usd=bucket["total_cost_usd"])
            result["by_slice"][key] = bucket
        result["events"] = events
    return result
