"""The reviewer transport schema must satisfy strict output without owning provenance."""
import copy
import json
from pathlib import Path
import runpy
import unittest

import jsonschema


AI = Path(__file__).resolve().parents[1]
project = runpy.run_path(str(AI / "bin" / "run-codex-review"))["reviewer_output_schema"]


class ReviewOutputSchemaTests(unittest.TestCase):
    def test_every_output_object_is_closed_and_all_properties_are_required(self):
        stored = json.loads((AI / "schemas" / "review.schema.json").read_text())
        original = copy.deepcopy(stored)
        output = project(stored)
        self.assertEqual(stored, original)
        self.assertNotIn("reviewed_revisions", output["properties"])
        self.assertNotIn("reviewed_revisions", output["required"])
        jsonschema.Draft202012Validator.check_schema(output)

        def walk(node):
            if isinstance(node, dict):
                if "properties" in node:
                    self.assertEqual(set(node["required"]), set(node["properties"]))
                    self.assertIs(node["additionalProperties"], False)
                for value in node.values():
                    walk(value)
            elif isinstance(node, list):
                for value in node:
                    walk(value)
        walk(output)

    def test_legacy_and_identified_findings_fit_both_contracts(self):
        stored = json.loads((AI / "schemas" / "review.schema.json").read_text())
        output = project(stored)
        for finding_id in ("", "frontend:editor:major:font-race"):
            row = dict(source="review-014", title="Font race", status="resolved",
                       evidence="Browser regression passed", finding_id=finding_id)
            for schema in (stored, output):
                item = schema["properties"]["review_coverage"]["properties"]["prior_findings"]["items"]
                jsonschema.validate(row, item)


if __name__ == "__main__":
    unittest.main()
