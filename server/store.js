// store.js: where the rooms are kept. A store can do two things:
//   read(code)                      -> { tag, room } or null
//   swap(code, tag, room, seconds)  -> true when the room was still at `tag` and has been replaced, otherwise false.
//                                      The tag '' means that there must be no such room yet. The room null deletes it.
import { Refused, tagOf } from './rooms.js';

/** In memory, for your own computer and for tests. Everything is gone when the program ends. */
export function memoryStore({ clock = Date.now } = {}) {
  const rooms = new Map();
  const get = code => {
    const kept = rooms.get(code);
    if (kept && kept.until <= clock()) rooms.delete(code);
    return rooms.get(code);
  };
  return {
    rooms,
    async read(code) {
      const kept = get(code);
      return kept ? { tag: kept.tag, room: JSON.parse(kept.text) } : null;
    },
    async swap(code, tag, room, seconds) {
      if ((get(code)?.tag ?? '') !== tag) return false;
      if (room) rooms.set(code, { tag: tagOf(room), text: JSON.stringify(room), until: clock() + seconds * 1000 });
      else rooms.delete(code);
      return true;
    }
  };
}

// Compares and replaces in one step, so that two moves at the same moment can never overwrite each other.
const SWAP = `
if (redis.call('HGET', KEYS[1], 'tag') or '') ~= ARGV[1] then return 0 end
if ARGV[2] == '' then redis.call('DEL', KEYS[1]) return 1 end
redis.call('HSET', KEYS[1], 'tag', ARGV[2], 'room', ARGV[3])
redis.call('EXPIRE', KEYS[1], ARGV[4])
return 1`;

/** In a Redis database that is reached over https, such as Upstash. Looking costs one command, changing two,
 * or five where the commands inside the script count, too. */
export function redisStore({ url, token, prefix = 'karorpati:room:' }) {
  async function command(...parts) {
    const answer = await fetch(url, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}` },
      body: JSON.stringify(parts),
      signal: AbortSignal.timeout(6000)
    });
    const { result, error } = await answer.json();
    if (error) throw /max requests|max daily|limit exceeded|quota/i.test(error) ? new Refused('quota') : new Error('database: ' + error);
    return result;
  }
  return {
    async read(code) {
      const [tag, text] = await command('HMGET', prefix + code, 'tag', 'room');
      return tag ? { tag, room: JSON.parse(text) } : null;
    },
    async swap(code, tag, room, seconds) {
      return (await command('EVAL', SWAP, 1, prefix + code, tag, room ? tagOf(room) : '', room ? JSON.stringify(room) : '', seconds)) === 1;
    }
  };
}

/** The database that is connected to the project, or null. Vercel fills in these variables by itself. Whoever connects the
 * database may choose a prefix for their names. */
export function storeFrom(env) {
  for (const name of Object.keys(env).sort((a, b) => a.length - b.length)) {
    if (!/(KV_REST_API|UPSTASH_REDIS_REST)_URL$/.test(name)) continue;
    const url = env[name],
      token = env[name.replace(/URL$/, 'TOKEN')];
    if (url && token) return redisStore({ url, token });
  }
  return null;
}
