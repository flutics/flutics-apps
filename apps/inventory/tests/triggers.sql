-- Smoke assertions for inventory manifest helpers (apply full hooks via run_triggers_test.sh).

SELECT CASE WHEN inv.fx_exponent('BRL') = 2 AND inv.fx_exponent('JPY') = 0 THEN 1 ELSE 0 END AS fx_ok;
SELECT CASE WHEN inv.round_half_even(2.5, 0) = 2 AND inv.round_half_even(3.5, 0) = 4 THEN 1 ELSE 0 END AS round_ok;