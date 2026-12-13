// Beer Time – client entry point: config, backend (server or local), audio, overlays and the game scene.
import { Game } from './game.js';
import { UI } from './ui.js';
import { BeerAudio } from './audio.js';
import { pickBackend } from './backend.js';

export async function start() {
  const config = globalThis.BEER_CONFIG ?? (await (await fetch('config.json')).json());
  const root = document.getElementById('app');
  const canvas = root.querySelector('canvas');
  const { backend, state } = await pickBackend(config);
  const audio = new BeerAudio();
  const ui = new UI(root, { config, audio, backend });
  const game = new Game({ canvas, config, backend, state, audio, ui });
  ui.getBet = () => game.bet;
  ui.onReset = (s) => { game.S.balance = s.balance; game.S.totals = s.totals; };
  document.getElementById('loading')?.remove();
  globalThis.__game = game; // handy for debugging and automated tests
  return game;
}
