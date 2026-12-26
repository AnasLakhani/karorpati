// The room server on Vercel. Everything it does is in /server; this file only plugs it in.
import { createHandler } from '../server/http.js';
import { createRooms } from '../server/rooms.js';
import { storeFrom } from '../server/store.js';

const store = storeFrom(process.env);

export default { fetch: createHandler({ rooms: store && createRooms({ store }) }) };
