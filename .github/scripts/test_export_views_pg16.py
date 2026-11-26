#!/usr/bin/env python3
"""Compile billing export views on Postgres 16 (CI service container)."""

from __future__ import annotations

import os
import subprocess
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
BILLING = REPO / "apps" / "billing" / "flutics.yaml"

def export_sql() -> str:
    text = BILLING.read_text(encoding="utf-8")
    marker = "- name: order_billing_v1"
    try:
        start = text.index(marker)
        sql_start = text.index("sql: |\n", start) + len("sql: |\n")
        sql_end = text.index("\n    columns:", sql_start)
    except ValueError as err:
        raise AssertionError("order_billing_v1 export block not found") from err
    lines = []
    for line in text[sql_start:sql_end].splitlines():
        if not line.strip():
            continue
        if line.startswith("        "):
            lines.append(line[8:])
        elif line.startswith("      "):
            lines.append(line[6:])
        else:
            raise AssertionError(f"unexpected export SQL indent: {line!r}")
    return "\n".join(lines).strip()


class TestBillingExportSQL(unittest.TestCase):
    def test_order_billing_v1_sql_extracts(self) -> None:
        sql = export_sql()
        self.assertIn("max(i.sales_order_id::text)::uuid", sql)
        self.assertIn("max(il.product_id::text)::uuid", sql)
        self.assertIn("group by il.sales_order_line_id", sql)


class TestBillingExportPG16(unittest.TestCase):
    def test_order_billing_v1_creates(self) -> None:
        url = os.environ.get("DATABASE_URL") or os.environ.get("FLUTICS_TEST_DATABASE_URL")
        if not url:
            self.skipTest("DATABASE_URL not set")
        sql = export_sql()
        ddl = """
drop schema if exists billing_export_pg16_test cascade;
drop schema if exists exports_app_b cascade;
create schema billing_export_pg16_test;
set search_path to billing_export_pg16_test;
create table invoices (
  id uuid primary key default gen_random_uuid(),
  sales_order_id uuid,
  sales_order_number text,
  status text,
  deleted_at timestamptz
);
create table invoice_lines (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid references invoices(id),
  sales_order_line_id uuid,
  product_id uuid,
  line_no int,
  qty numeric(18,4),
  line_total_minor bigint,
  deleted_at timestamptz
);
create schema exports_app_b;
"""
        view = f"create or replace view exports_app_b.order_billing_v1 as {sql}"
        script = (
            ddl
            + view
            + ";\nselect 1 from exports_app_b.order_billing_v1 limit 0;\n"
            + "drop schema if exists billing_export_pg16_test cascade;\n"
            + "drop schema if exists exports_app_b cascade;\n"
        )
        proc = subprocess.run(
            ["psql", url, "-v", "ON_ERROR_STOP=1", "-q", "-f", "-"],
            input=script.encode(),
            capture_output=True,
        )
        if proc.returncode != 0:
            self.fail(proc.stderr.decode() or proc.stdout.decode())


if __name__ == "__main__":
    unittest.main()