const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../video-player.js'), 'utf8');
const origin = 'https://www.youtube-nocookie.com';

function openPlayer() {
  const commands = [];
  let receive, timer, ended = false;
  const frame = {
    isConnected: true,
    classList: { add() {}, remove() {} },
    setAttribute() {},
    contentWindow: { postMessage(data, target) {
      assert.equal(target, origin);
      const message = JSON.parse(data);
      if (message.event === 'command') commands.push(message.func);
    } }
  };
  const page = {
    document: { getElementById: () => null, createElement: () => frame },
    location: { origin: 'https://www.ehiv3.de' },
    window: { addEventListener(type, fn) { receive = fn; } },
    MutationObserver: class { observe() {} },
    URLSearchParams, setTimeout(fn) { timer = fn; }
  };
  vm.runInNewContext(source, page);
  page.showFilm({replaceChildren() {}}, 0, 'Test', () => { ended = true; });
  frame.onload();
  function send(event, playerState) {
    receive({origin, source: frame.contentWindow, data: JSON.stringify({event, info: {playerState}})});
  }
  send('onReady');
  return {commands, send, tick: () => timer(), ended: () => ended};
}

test('Play startet direkt mit Ton und versucht es bei Autoplay-Sperre genau einmal stumm', () => {
  const {commands, send, tick} = openPlayer();
  assert.deepEqual(commands, ['addEventListener', 'playVideo']);
  send('infoDelivery', -1);
  send('onAutoplayBlocked');
  tick();
  assert.deepEqual(commands, ['addEventListener', 'playVideo', 'mute', 'playVideo']);
});

test('Fehlende Sperrmeldung lässt den Player nicht auf 0:00 stehen', () => {
  const {commands, send, tick} = openPlayer();
  send('infoDelivery', -1);
  tick();
  assert.deepEqual(commands.slice(-2), ['mute', 'playVideo']);
});

test('Puffern, Pause und Filmende lösen keinen weiteren Start aus', () => {
  const {commands, send, tick, ended} = openPlayer();
  send('infoDelivery', 3);
  tick();
  send('infoDelivery', 1);
  send('infoDelivery', 2);
  send('onAutoplayBlocked');
  assert.equal(ended(), false);
  send('infoDelivery', 0);
  assert.equal(ended(), true);
  assert.deepEqual(commands, ['addEventListener', 'playVideo']);
});
