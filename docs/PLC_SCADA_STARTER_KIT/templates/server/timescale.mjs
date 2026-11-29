import pg from 'pg';

const { Pool } = pg;

export class TimescaleHistorian {
  constructor(connectionString) {
    this.pool = new Pool({
      connectionString,
      max: 10,
      idleTimeoutMillis: 30000,
    });
    this.connected = false;
    this.version = null;
    this.buffer = [];
    this.lastLogged = new Map();
    this.heartbeatMs = Number(process.env.HISTORIAN_HEARTBEAT_SEC || 15) * 1000;
    this.flushTimer = null;
    this.totalFlushed = 0;
  }

  async init() {
    try {
      const res = await this.pool.query(
        'SELECT NOW() AS now, extversion FROM pg_extension WHERE extname = $1',
        ['timescaledb']
      );
      this.connected = true;
      this.version = res.rows[0]?.extversion ?? 'unknown';
      console.log(`[GJS2501 TimescaleDB] Connected! TimescaleDB v${this.version}`);
      const flushMs = Number(process.env.HISTORIAN_FLUSH_MS || 1000);
      this.flushTimer = setInterval(() => {
        this.flush().catch((e) => console.error('[GJS2501 TimescaleDB] Flush error:', e.message));
      }, flushMs);
      if (this.flushTimer.unref) this.flushTimer.unref();
      return true;
    } catch (err) {
      this.connected = false;
      console.error('[GJS2501 TimescaleDB] Connection failed:', err.message);
      return false;
    }
  }

  async syncTagRegistry(entries, protocol = (process.env.PLC_PROTOCOL || 'S7').toUpperCase()) {
    if (!this.connected || !entries?.length) return 0;
    try {
      const webTags = entries.map((e) => e.webTag);
      const webFields = entries.map((e) => e.webField);
      const subs = entries.map((e) => e.subsystem);
      const addrs = entries.map((e) => e.plcAddress);
      const dts = entries.map((e) => e.dataType);
      const dirs = entries.map((e) => e.direction);
      const notes = entries.map((e) => e.notes || '');
      await this.pool.query(
        `INSERT INTO plc_tag_map (web_tag, web_field, building, subsystem, plc_protocol, plc_address, data_type, direction, notes, updated_at)
         SELECT t, f, 'GJS1F', s, $8, a, d, r, n, NOW()
         FROM UNNEST($1::text[], $2::text[], $3::text[], $4::text[], $5::text[], $6::text[], $7::text[]) AS u(t, f, s, a, d, r, n)
         ON CONFLICT (web_tag, web_field) DO UPDATE SET
           subsystem = EXCLUDED.subsystem,
           plc_protocol = EXCLUDED.plc_protocol,
           plc_address = EXCLUDED.plc_address,
           data_type = EXCLUDED.data_type,
           direction = EXCLUDED.direction,
           notes = EXCLUDED.notes,
           updated_at = NOW()`,
        [webTags, webFields, subs, addrs, dts, dirs, notes, protocol]
      );
      return entries.length;
    } catch (err) {
      console.error('[GJS2501 TimescaleDB] syncTagRegistry error:', err.message);
      return 0;
    }
  }

  recordSample(tag, val, deadband = 0.02, quality = 192) {
    if (!this.connected || typeof val !== 'number' || !Number.isFinite(val)) return;
    const now = Date.now();
    const prev = this.lastLogged.get(tag);
    if (!prev || Math.abs(val - prev.val) >= deadband || now - prev.tsMs >= this.heartbeatMs) {
      this.lastLogged.set(tag, { val, tsMs: now });
      this.buffer.push({ ts: new Date(now), tag, building: 'GJS1F', val, quality });
      if (this.buffer.length > 5000) this.buffer.splice(0, this.buffer.length - 5000);
    }
  }

  async flush() {
    if (!this.connected || this.buffer.length === 0) return;
    const batch = this.buffer.splice(0, 500);
    await this.pool.query(
      `INSERT INTO telemetry_samples (ts, tag, building, val, quality)
       SELECT * FROM UNNEST($1::timestamptz[], $2::text[], $3::text[], $4::double precision[], $5::smallint[])`,
      [
        batch.map((r) => r.ts),
        batch.map((r) => r.tag),
        batch.map((r) => r.building),
        batch.map((r) => r.val),
        batch.map((r) => r.quality),
      ]
    );
    this.totalFlushed += batch.length;
  }

  async logAudit({ username = 'Operator', role = 'Administrator', sourceIp = '127.0.0.1', tag, field, oldValue = null, newValue, plcStatus = 'OK', errorMsg = null }) {
    if (!this.connected) return;
    try {
      await this.pool.query(
        `INSERT INTO audit_logs (username, role, source_ip, building, tag, field, old_value, new_value, plc_status, error_msg)
         VALUES ($1, $2, $3, 'GJS1F', $4, $5, $6, $7, $8, $9)`,
        [username, role, sourceIp, tag, field, oldValue === null ? null : String(oldValue), String(newValue), plcStatus, errorMsg]
      );
    } catch (err) {
      console.error('[GJS2501 TimescaleDB] logAudit error:', err.message);
    }
  }

  async queryHistory(tag, minutes = 60, limit = 500) {
    if (!this.connected) return [];
    const res = await this.pool.query(
      `SELECT ts, tag, val, quality
       FROM telemetry_samples
       WHERE tag = $1 AND ts >= NOW() - ($2 || ' minutes')::interval
       ORDER BY ts ASC
       LIMIT $3`,
      [tag, String(minutes), limit]
    );
    return res.rows;
  }

  async getStats() {
    if (!this.connected) return { connected: false, version: null, totalFlushed: 0, sampleCount: 0, tagCount: 0 };
    const [sRes, tRes] = await Promise.all([
      this.pool.query('SELECT COUNT(*)::int AS cnt FROM telemetry_samples'),
      this.pool.query('SELECT COUNT(*)::int AS cnt FROM plc_tag_map'),
    ]);
    return {
      connected: true,
      version: this.version,
      totalFlushed: this.totalFlushed,
      sampleCount: sRes.rows[0]?.cnt ?? 0,
      tagCount: tRes.rows[0]?.cnt ?? 0,
    };
  }

  async close() {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
    await this.pool.end();
  }
}
