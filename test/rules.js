// rules.js: the questions and the rules of the game without a browser
import { readFileSync } from 'node:fs';

const code = name => readFileSync(new URL(`../game/js/${name}.js`, import.meta.url), 'utf8');
export const { Quiz, Engine } = new Function(`${code('quiz')}\n${code('engine')}\nreturn { Quiz, Engine };`)();

/** Random numbers that are the same every time. */
export const dice = seed => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
