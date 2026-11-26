#!/usr/bin/env python3
"""Compile billing export views on Postgres 16 (CI service container)."""

from __future__ import annotations

import os
import subprocess
import sys
import unittest
from pathlib import Path

import re

REPO = Path(__file__).resolve().parents[2]
BILLING = REPO / "apps" / "billing" / "flutics.yaml"

EXPORT_BLOCK = re.compile(
    r"- name: order_billing_v1.*?sql: \|\n((?:      .+\n)+)",
    re.MULTILINE | re.DOTALL,
)


def export_sql() -> str:
    text = BILLING.read_text(encoding="utf-8")
    m = EXPORT_BLOCK.search(text)
    if not m:
        raise AssertionError("order_billing_v1 export block not found")
    lines = []
    for line in m.group(1).splitlines():
        if line.startswith("      "):
            lines.append(line[6:])
    return "\n".join(lines).strip()


class TestBillingExportPG16(unittest.TestCase):
    def test_order_billing_v1_creates(self) -> None:
        url = os.environ.get("DATABASE_URL") or os.environ.get("FLUTICS_TEST_DATABASE_URL")
        if not url:
            self.skipTest("DATABASE_URL not set")
        sql = export_sql()
        ddl = """
create schema if not exists app_b;
create table app_b.invoices (
  id uuid primary key default gen_random_uuid(),
  sales_order_id uuid,
  sales_order_number text,
  status text,
  deleted_at timestamptz
);
create table app_b.invoice_lines (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid references app_b.invoices(id),
  sales_order_line_id uuid,
  product_id uuid,
  line_no int,
  qty numeric(18,4),
  line_total_minor bigint,
  deleted_at timestamptz
);
create schema if not exists exports_app_b;
"""
        view = f"create or replace view exports_app_b.order_billing_v1 as {sql}"
        script = ddl + view + ";\nselect 1 from exports_app_b.order_billing_v1 limit 0;\n"
        proc = subprocess.run(
            ["psql", url, "-v", "ON_ERROR_STOP=1", "-q", "-f", "-"],
            input=script.encode(),
            capture_output=True,
        )
        if proc.returncode != 0:
            self.fail(proc.stderr.decode() or proc.stdout.decode())


if __name__ == "__main__":
    unittest.main()