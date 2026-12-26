// A real Redis behind the web address that Upstash offers: takes a command as a JSON list and answers { result } or { error }.
// It starts its own redis-server on a free port, only for tests.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { connect } from 'node:net';

const freePort = () =>
  new Promise(ok => {
    const s = createServer().listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => ok(port));
    });
  });

export async function redisOverHttp(token = 'secret') {
  const port = await freePort(),
    redis = spawn('redis-server', ['--port', port, '--bind', '127.0.0.1', '--save', '', '--appendonly', 'no'], { stdio: 'ignore' });
  let line;
  for (let i = 0; i < 100 && !line; i++)
    line = await new Promise(ok => {
      const s = connect(port, '127.0.0.1', () => ok(s)).on('error', () => setTimeout(ok, 50));
    });
  const waiting = [];
  let rest = Buffer.alloc(0);
  const parse = at => {
    // one answer in Redis' own language: [value, where it ends] or null when it is not complete yet
    const end = rest.indexOf('\r\n', at);
    if (end < 0) return null;
    const kind = String.fromCharCode(rest[at]),
      text = rest.toString('utf8', at + 1, end),
      next = end + 2;
    if (kind === '+') return [text, next];
    if (kind === '-') return [new Error(text), next];
    if (kind === ':') return [Number(text), next];
    const n = Number(text);
    if (n < 0) return [null, next];
    if (kind === '$') return rest.length < next + n + 2 ? null : [rest.toString('utf8', next, next + n), next + n + 2];
    const list = [];
    let p = next;
    for (let i = 0; i < n; i++) {
      const one = parse(p);
      if (!one) return null;
      list.push(one[0]);
      p = one[1];
    }
    return [list, p];
  };
  line.on('data', d => {
    rest = Buffer.concat([rest, d]);
    for (let one; rest.length && (one = parse(0));) {
      rest = rest.subarray(one[1]);
      waiting.shift()(one[0]);
    }
  });
  const command = (...parts) =>
    new Promise(ok => {
      waiting.push(ok);
      line.write(
        Buffer.concat([
          Buffer.from(`*${parts.length}\r\n`),
          ...parts.map(String).flatMap(p => [Buffer.from(`$${Buffer.byteLength(p)}\r\n`), Buffer.from(p), Buffer.from('\r\n')])
        ])
      );
    });
  const web = createServer(async (req, res) => {
    let body = '';
    for await (const c of req) body += c;
    const say = (status, o) => {
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(o));
    };
    if (req.headers.authorization !== `Bearer ${token}`) return say(401, { error: 'WRONGPASS invalid or missing auth token' });
    const r = await command(...JSON.parse(body));
    r instanceof Error ? say(400, { error: r.message }) : say(200, { result: r });
  });
  await new Promise(ok => web.listen(0, '127.0.0.1', ok));
  return {
    url: `http://127.0.0.1:${web.address().port}`,
    command,
    async close() {
      web.closeAllConnections();
      await new Promise(ok => web.close(ok));
      line.end();
      redis.kill();
    }
  };
}
