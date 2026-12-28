ALTER TABLE whatsapp_config
  ADD COLUMN IF NOT EXISTS evolution_instance_name TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS whatsapp_config_evolution_instance_name_key
  ON whatsapp_config (evolution_instance_name)
  WHERE evolution_instance_name IS NOT NULL;
