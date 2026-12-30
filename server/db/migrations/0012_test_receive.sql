-- « Test de réception » (Testnet uniquement) : l'application envoie quelques Test-Pi à des pionniers (A2U).
-- Fonction amovible : voir docs/TEST_RECEPTION.md (section « Retirer la fonction »).
CREATE TABLE IF NOT EXISTS "test_receive_settings" (
  "id" integer PRIMARY KEY DEFAULT 1 CHECK ("id" = 1),
  "open" boolean NOT NULL DEFAULT true,
  "max_slots" integer NOT NULL DEFAULT 5 CHECK ("max_slots" BETWEEN 1 AND 50)
);--> statement-breakpoint
INSERT INTO "test_receive_settings" ("id") VALUES (1) ON CONFLICT DO NOTHING;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "test_receive_claims" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "pi_uid" text NOT NULL,
  "amount_pi" numeric(12,7) NOT NULL CHECK ("amount_pi" > 0 AND "amount_pi" <= 1),
  "payment_id" text UNIQUE,
  "txid" text,
  "status" text NOT NULL DEFAULT 'reserve' CHECK ("status" IN ('reserve','envoi','envoye','complete','echoue','a_verifier')),
  "error_code" text,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);--> statement-breakpoint
-- Un seul envoi par compte (et par compte Pi) tant que la demande n'a pas échoué ; un seul envoi en cours sur toute l'application.
CREATE UNIQUE INDEX IF NOT EXISTS "test_receive_one_per_user" ON "test_receive_claims" ("user_id") WHERE "status" <> 'echoue';--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "test_receive_one_per_pi_uid" ON "test_receive_claims" ("pi_uid") WHERE "status" <> 'echoue';--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "test_receive_one_in_flight" ON "test_receive_claims" ((true)) WHERE "status" IN ('reserve','envoi');--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "test_receive_events" (
  "id" bigserial PRIMARY KEY,
  "claim_id" uuid REFERENCES "test_receive_claims"("id") ON DELETE CASCADE,
  "step" text NOT NULL,
  "error_code" text,
  "created_at" timestamptz NOT NULL DEFAULT now()
);--> statement-breakpoint
ALTER TABLE "test_receive_settings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "test_receive_claims" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "test_receive_events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE OR REPLACE FUNCTION reserve_test_receive(p_user uuid, p_pi_uid text, p_amount numeric) RETURNS uuid
LANGUAGE plpgsql AS $fn$
DECLARE s record; v_id uuid;
BEGIN
  SELECT * INTO s FROM test_receive_settings WHERE id = 1 FOR UPDATE; -- verrou : les réservations passent une par une
  IF NOT FOUND OR NOT s.open THEN RAISE EXCEPTION 'TR_CLOSED'; END IF;
  IF EXISTS (SELECT 1 FROM test_receive_claims WHERE (user_id = p_user OR pi_uid = p_pi_uid) AND status <> 'echoue') THEN RAISE EXCEPTION 'TR_ALREADY'; END IF;
  IF (SELECT count(*) FROM test_receive_claims WHERE status <> 'echoue') >= s.max_slots THEN RAISE EXCEPTION 'TR_FULL'; END IF;
  IF EXISTS (SELECT 1 FROM test_receive_claims WHERE status IN ('reserve','envoi')) THEN RAISE EXCEPTION 'TR_BUSY'; END IF;
  INSERT INTO test_receive_claims (user_id, pi_uid, amount_pi, status) VALUES (p_user, p_pi_uid, p_amount, 'reserve') RETURNING id INTO v_id;
  INSERT INTO test_receive_events (claim_id, step) VALUES (v_id, 'reserve');
  RETURN v_id;
END $fn$;--> statement-breakpoint
REVOKE ALL ON FUNCTION reserve_test_receive(uuid, text, numeric) FROM PUBLIC;--> statement-breakpoint
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON FUNCTION reserve_test_receive(uuid, text, numeric) FROM anon;
    REVOKE ALL ON TABLE test_receive_settings, test_receive_claims, test_receive_events FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON FUNCTION reserve_test_receive(uuid, text, numeric) FROM authenticated;
    REVOKE ALL ON TABLE test_receive_settings, test_receive_claims, test_receive_events FROM authenticated;
  END IF;
END $$;
