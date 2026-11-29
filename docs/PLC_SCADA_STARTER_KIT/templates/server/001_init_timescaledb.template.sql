-- GJS2501 Floor-1 PCW + GEX Web SCADA — PostgreSQL 17 + TimescaleDB 2.x Schema
-- Modeled directly on COHR2401 Digital Twin Historian architecture

CREATE EXTENSION IF NOT EXISTS timescaledb;

-- 1. HISTORIAN TIME-SERIES HYPERTABLE
CREATE TABLE IF NOT EXISTS telemetry_samples (
    ts        TIMESTAMPTZ      NOT NULL,
    tag       TEXT             NOT NULL,
    building  TEXT             NOT NULL DEFAULT 'GJS1F',
    val       DOUBLE PRECISION NOT NULL,
    quality   SMALLINT         NOT NULL DEFAULT 192
);

SELECT create_hypertable(
    'telemetry_samples',
    by_range('ts', INTERVAL '1 day'),
    if_not_exists => TRUE
);

CREATE INDEX IF NOT EXISTS idx_gjs_telemetry_tag_ts
    ON telemetry_samples (tag, ts DESC);

ALTER TABLE telemetry_samples SET (
    timescaledb.compress,
    timescaledb.compress_segmentby = 'tag',
    timescaledb.compress_orderby   = 'ts DESC'
);

SELECT add_compression_policy('telemetry_samples', INTERVAL '1 day', if_not_exists => TRUE);
SELECT add_retention_policy('telemetry_samples', INTERVAL '90 days', if_not_exists => TRUE);

-- 2. CONTINUOUS AGGREGATES (1m & 1h for Historical Trend Screen)
CREATE MATERIALIZED VIEW IF NOT EXISTS telemetry_1m
WITH (timescaledb.continuous) AS
SELECT
    time_bucket('1 minute', ts) AS bucket,
    tag,
    building,
    avg(val)            AS avg_val,
    min(val)            AS min_val,
    max(val)            AS max_val,
    first(val, ts)      AS first_val,
    last(val, ts)       AS last_val,
    count(*)            AS sample_count
FROM telemetry_samples
GROUP BY bucket, tag, building
WITH NO DATA;

SELECT add_continuous_aggregate_policy(
    'telemetry_1m',
    start_offset      => INTERVAL '3 hours',
    end_offset        => INTERVAL '1 minute',
    schedule_interval => INTERVAL '1 minute',
    if_not_exists     => TRUE
);

CREATE MATERIALIZED VIEW IF NOT EXISTS telemetry_1h
WITH (timescaledb.continuous) AS
SELECT
    time_bucket('1 hour', ts) AS bucket,
    tag,
    building,
    avg(val)            AS avg_val,
    min(val)            AS min_val,
    max(val)            AS max_val,
    first(val, ts)      AS first_val,
    last(val, ts)       AS last_val,
    count(*)            AS sample_count
FROM telemetry_samples
GROUP BY bucket, tag, building
WITH NO DATA;

SELECT add_continuous_aggregate_policy(
    'telemetry_1h',
    start_offset      => INTERVAL '7 days',
    end_offset        => INTERVAL '1 hour',
    schedule_interval => INTERVAL '15 minutes',
    if_not_exists     => TRUE
);

-- 3. RELATIONAL SCADA TABLES (Tag Map, WinCC 4-State Alarms, Operator Audit Trail)
CREATE TABLE IF NOT EXISTS plc_tag_map (
    id             SERIAL PRIMARY KEY,
    web_tag        TEXT        NOT NULL,
    web_field      TEXT        NOT NULL,
    building       TEXT        NOT NULL DEFAULT 'GJS1F',
    subsystem      TEXT        NOT NULL DEFAULT 'pcw',
    plc_protocol   TEXT        NOT NULL DEFAULT 'OPCUA',
    plc_address    TEXT        NOT NULL,
    data_type      TEXT        NOT NULL DEFAULT 'REAL',
    direction      TEXT        NOT NULL DEFAULT 'R',
    notes          TEXT        DEFAULT '',
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (web_tag, web_field)
);

CREATE TABLE IF NOT EXISTS alarm_events (
    id             BIGSERIAL PRIMARY KEY,
    alarm_number   INTEGER     NOT NULL,
    building       TEXT        NOT NULL DEFAULT 'GJS1F',
    subsystem      TEXT        NOT NULL,
    tag            TEXT        NOT NULL,
    alarm_class    TEXT        NOT NULL DEFAULT 'ALARM',
    severity       TEXT        NOT NULL,
    state          TEXT        NOT NULL,
    message        TEXT        NOT NULL,
    came_in_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    went_out_at    TIMESTAMPTZ,
    ack_at         TIMESTAMPTZ,
    ack_by         TEXT
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id             BIGSERIAL PRIMARY KEY,
    ts             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    username       TEXT        NOT NULL,
    role           TEXT        NOT NULL,
    source_ip      TEXT        DEFAULT '127.0.0.1',
    building       TEXT        NOT NULL DEFAULT 'GJS1F',
    tag            TEXT        NOT NULL,
    field          TEXT        NOT NULL,
    old_value      TEXT,
    new_value      TEXT        NOT NULL,
    plc_status     TEXT        NOT NULL,
    error_msg      TEXT
);
