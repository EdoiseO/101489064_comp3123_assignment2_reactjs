const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

function createLogger(directory = process.env.LOG_DIR ||
  (process.env.VERCEL ? path.join(os.tmpdir(), 'assignment2-logs') : path.join(__dirname, '../logs'))) {
  const file = path.join(directory, 'app.jsonl');
  return function log(event, fields = {}) {
    // Only caller-selected metadata is accepted. Never log headers, bodies or raw errors.
    const record = { timestamp: new Date().toISOString(), event };
    for (const key of ['requestId', 'method', 'route', 'status', 'durationMs', 'code', 'port']) {
      if (fields[key] !== undefined) record[key] = fields[key];
    }
    const line = JSON.stringify(record);
    try {
      fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
      fs.appendFileSync(file, line + '\n', { mode: 0o600 });
    } catch {
      console.error('Local log write failed');
    }
    if (process.env.VERCEL) console.log(line);
  };
}
module.exports = { createLogger };
