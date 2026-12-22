-- Mirror of inventory_import_items + item_imports from flutics.yaml (smoke tests only).
CREATE TABLE IF NOT EXISTS item_imports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mode text NOT NULL,
  imported int NOT NULL DEFAULT 0,
  updated int NOT NULL DEFAULT 0,
  skipped int NOT NULL DEFAULT 0,
  errors jsonb,
  owner uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE OR REPLACE FUNCTION inventory_import_items(p_import uuid, p_rows jsonb, p_mode text) RETURNS boolean
LANGUAGE plpgsql AS $ii$
DECLARE
  r jsonb;
  i int := 0;
  v_row int;
  v_sku text;
  v_name text;
  v_kind text;
  v_uom text;
  v_category text;
  v_min numeric(18,4);
  v_reorder numeric(18,4);
  v_cost bigint;
  v_imported int := 0;
  v_updated int := 0;
  v_skipped int := 0;
  v_errors jsonb := '[]'::jsonb;
  v_seen jsonb := '{}'::jsonb;
  v_existing_id uuid;
  v_dup_batch boolean;
  v_kinds text[] := array['raw_material','component','semi_finished','finished_good','packaging','consumable'];
BEGIN
  IF EXISTS (SELECT 1 FROM item_imports WHERE id = p_import) THEN RETURN true; END IF;
  IF p_rows IS NULL OR jsonb_typeof(p_rows) <> 'array'
     OR jsonb_array_length(p_rows) < 1 OR jsonb_array_length(p_rows) > 500 THEN RETURN false; END IF;
  IF p_mode NOT IN ('skip', 'update') THEN RETURN false; END IF;
  FOR r IN SELECT * FROM jsonb_array_elements(p_rows) LOOP
    i := i + 1;
    v_row := case when r->>'row' ~ '^[0-9]{1,9}$' then (r->>'row')::int else i end;
    BEGIN
      v_sku := trim(coalesce(r->>'sku', ''));
      IF v_sku = '' THEN RAISE EXCEPTION 'SKU obrigatório'; END IF;
      IF length(v_sku) > 64 THEN RAISE EXCEPTION 'SKU deve ter no máximo 64 caracteres'; END IF;
      v_name := trim(coalesce(r->>'name', ''));
      IF v_name = '' THEN RAISE EXCEPTION 'Nome obrigatório'; END IF;
      IF length(v_name) > 200 THEN RAISE EXCEPTION 'Nome deve ter no máximo 200 caracteres'; END IF;
      v_kind := trim(coalesce(r->>'kind', ''));
      IF v_kind = '' THEN v_kind := 'finished_good';
      ELSIF NOT (v_kind = ANY(v_kinds)) THEN RAISE EXCEPTION 'Tipo de item inválido'; END IF;
      v_uom := trim(coalesce(r->>'uom', ''));
      IF v_uom = '' THEN v_uom := 'un'; END IF;
      IF length(v_uom) > 16 THEN RAISE EXCEPTION 'Unidade deve ter no máximo 16 caracteres'; END IF;
      v_category := nullif(trim(coalesce(r->>'category', '')), '');
    IF length(v_category) > 80 THEN RAISE EXCEPTION 'Categoria deve ter no máximo 80 caracteres'; END IF;
      IF r ? 'min_qty' AND coalesce(r->>'min_qty', '') <> '' THEN
        v_min := (r->>'min_qty')::numeric;
        IF v_min < 0 THEN RAISE EXCEPTION 'Estoque mínimo não pode ser negativo'; END IF;
      ELSE v_min := NULL; END IF;
      IF r ? 'reorder_qty' AND coalesce(r->>'reorder_qty', '') <> '' THEN
        v_reorder := (r->>'reorder_qty')::numeric;
        IF v_reorder < 0 THEN RAISE EXCEPTION 'Quantidade de recompra não pode ser negativa'; END IF;
      ELSE v_reorder := NULL; END IF;
      IF r ? 'std_cost_minor' AND coalesce(r->>'std_cost_minor', '') <> '' THEN
        v_cost := (r->>'std_cost_minor')::bigint;
        IF v_cost < 0 THEN RAISE EXCEPTION 'Custo não pode ser negativo'; END IF;
      ELSE v_cost := NULL; END IF;
      v_dup_batch := v_seen ? lower(v_sku);
      v_seen := v_seen || jsonb_build_object(lower(v_sku), true);
      SELECT id INTO v_existing_id FROM items
        WHERE deleted_at IS NULL AND lower(sku) = lower(v_sku) LIMIT 1;
      IF v_dup_batch OR v_existing_id IS NOT NULL THEN
        IF p_mode = 'skip' THEN
          v_skipped := v_skipped + 1;
        ELSIF v_existing_id IS NULL THEN
          INSERT INTO items (sku, name, kind, uom, category, min_qty, reorder_qty, std_cost_minor, active)
          VALUES (v_sku, v_name, v_kind, v_uom, v_category, coalesce(v_min, 0), coalesce(v_reorder, 0), v_cost, true);
          v_imported := v_imported + 1;
        ELSE
          UPDATE items SET
            name = v_name,
            kind = CASE WHEN r ? 'kind' AND nullif(trim(r->>'kind'), '') IS NOT NULL THEN v_kind ELSE kind END,
            uom = CASE WHEN r ? 'uom' AND nullif(trim(r->>'uom'), '') IS NOT NULL THEN v_uom ELSE uom END,
            category = coalesce(v_category, category),
            min_qty = CASE WHEN v_min IS NOT NULL THEN v_min ELSE min_qty END,
            reorder_qty = CASE WHEN v_reorder IS NOT NULL THEN v_reorder ELSE reorder_qty END,
            std_cost_minor = CASE WHEN v_cost IS NOT NULL THEN v_cost ELSE std_cost_minor END,
            updated_at = now()
          WHERE id = v_existing_id;
          v_updated := v_updated + 1;
        END IF;
      ELSE
        INSERT INTO items (sku, name, kind, uom, category, min_qty, reorder_qty, std_cost_minor, active)
        VALUES (v_sku, v_name, v_kind, v_uom, v_category, coalesce(v_min, 0), coalesce(v_reorder, 0), v_cost, true);
        v_imported := v_imported + 1;
      END IF;
    EXCEPTION WHEN OTHERS THEN
      v_errors := v_errors || jsonb_build_array(jsonb_build_object('row', v_row, 'message', sqlerrm));
    END;
  END LOOP;
  INSERT INTO item_imports (id, mode, imported, updated, skipped, errors)
  VALUES (p_import, p_mode, v_imported, v_updated, v_skipped, v_errors);
  RETURN true;
END;
$ii$;