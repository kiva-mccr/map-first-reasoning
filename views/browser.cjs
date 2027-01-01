// What the checks in a real browser share: starting it, opening the page, a hold on the 3D map, and a stand-in for the
// model.
const { chromium } = require('playwright');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');

/* The page to check is the first thing after the script's name. */
const url = pathToFileURL(resolve(process.argv[2])).href;

/* threeD lets it draw the 3D map and gpu lets it load a model, both without a graphics chip. */
const args = ({ threeD, gpu } = {}) => [
  ...(threeD ? ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] : []),
  ...(gpu ? ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader'] : []),
  ...(threeD || gpu ? ['--ignore-gpu-blocklist'] : [])
];
const launch = what => chromium.launch({ args: args(what) });

/* An everyday window with a profile on disk. The others are private windows, where Playwright's small headless browser
   crashes when a page reads a folder back from its storage. */
const everyday = (what, more) => chromium.launchPersistentContext('', { args: args(what), ...more });

/* Call this before the page is opened. Then window.__graph is the 3D map, and window.__frames counts how often it was
   drawn. */
const watch3D = p =>
  p.addInitScript(() => {
    window.__frames = 0;
    let lib;
    Object.defineProperty(window, 'Lib3D', {
      get: () => lib,
      set: v => {
        lib = {
          ...v,
          ForceGraph3D: function (...a) {
            const g = (window.__graph = new v.ForceGraph3D(...a));
            const r = g.renderer();
            const draw = r.render;
            r.render = function (scene, ...x) {
              if (scene === g.scene()) window.__frames++;
              return draw.call(this, scene, ...x);
            };
            return g;
          }
        };
      }
    });
  });

/* A stand-in for the model, for p.evaluate(standIn) once the page is open. It writes the first thing the grammar
   allows, so it is nearly always wrong but always in shape. window.__asked counts the requests, __pace is how long each
   takes, and the request numbered __breakAt fails. */
function standIn() {
  if (window.llmFolder) window.llmFolder.ready = async () => {}; // no script can answer Chrome's folder window
  window.__pace = 0;
  window.__asked = 0;
  window.__breakAt = Infinity;
  const say = q => {
    const lines = Object.fromEntries(q.response_format.grammar.split('\n').map(l => l.split(' ::= ')));
    const pick = k => (/^".*"/.test(lines[k] ?? '') ? /"([^"]*)"/.exec(lines[k])[1] : 'some words');
    return [...lines.root.matchAll(/"([^"]*)"|(\w+)/g)].map(m => (m[2] ? pick(m[2]) : m[1])).join('');
  };
  window.makeEngine = async () => ({
    unload: async () => {},
    chat: {
      completions: {
        create: async q => {
          if (++window.__asked === window.__breakAt) throw new Error('the graphics chip was lost');
          if (window.__pace) await new Promise(r => setTimeout(r, window.__pace));
          const text = say(q);
          return q.stream
            ? (async function* () {
                yield { choices: [{ delta: { content: text } }] };
              })()
            : { choices: [{ message: { content: text } }], usage: {} };
        }
      }
    }
  });
}
module.exports = { url, launch, everyday, watch3D, standIn };
