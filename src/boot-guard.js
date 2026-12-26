// Runs before the modules. If they cannot load or start, say so instead of leaving a loading bar for ever.
(function () {
  var shown = false;
  // `late` is for failures after the game has started, such as losing the graphics card.
  window.__bootFail = function (message, late) {
    if (shown || (window.__booted && !late)) return; shown = true;
    var boot = document.getElementById('boot'), text = document.getElementById('boot-text'); if (!boot || !text) return;
    boot.hidden = false; boot.className = 'failed'; text.textContent = message;
  };
  window.__bootOld = 'This browser cannot run Ramshackle. It needs WebGPU or WebGL 2: update the browser, or turn on hardware acceleration, then reload.';
  document.addEventListener('DOMContentLoaded', function () { if (!('noModule' in HTMLScriptElement.prototype) || !window.DecompressionStream || !(HTMLScriptElement.supports && HTMLScriptElement.supports('importmap'))) window.__bootFail(window.__bootOld); });
  window.addEventListener('error', function (e) { if (e.target && e.target.tagName === 'SCRIPT') window.__bootFail('Part of the game did not download. Check the connection and reload.'); }, true);
})();
