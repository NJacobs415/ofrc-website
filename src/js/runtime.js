/* Tiny runtime for the few interactive pages (tickets, booking steps, gift builder).
 * build.js turns every {{hole}} into a data-tt (text) or data-a (attributes) binding;
 * this re-fills those bindings whenever a page's logic calls setState. No dependencies. */
(function () {
  var comp, texts, attrs;
  var HOLE = /\{\{\s*([\w.$]+)\s*\}\}/g;
  function get(v, k) { return k.split('.').reduce(function (o, p) { return o == null ? o : o[p]; }, v); }
  function fill(t, v) { return t.replace(HOLE, function (_, k) { var x = get(v, k); return x == null || typeof x === 'function' ? '' : String(x); }); }
  var vals = {};
  function render() {
    vals = comp.renderVals();
    texts.forEach(function (el) { var s = fill(el.getAttribute('data-tt'), vals); if (el.textContent !== s) el.textContent = s; });
    attrs.forEach(function (el) {
      var a = JSON.parse(el.getAttribute('data-a'));
      Object.keys(a).forEach(function (k) { var s = fill(a[k], vals); if (el.getAttribute(k) !== s) el.setAttribute(k, s); });
    });
  }
  function DCLogic() { this.state = {}; this.props = {}; }
  DCLogic.prototype.setState = function (p) { Object.assign(this.state, p); render(); };
  window.DCLogic = DCLogic;
  function on(domEvent, key) {
    document.addEventListener(domEvent, function (e) {
      var el = e.target.closest && e.target.closest('[data-on-' + key + ']');
      if (!el) return;
      var fn = vals[el.getAttribute('data-on-' + key)];
      if (typeof fn === 'function') fn(e);
    });
  }
  window.mountLogic = function (Component) {
    comp = new Component();
    texts = [].slice.call(document.querySelectorAll('[data-tt]'));
    attrs = [].slice.call(document.querySelectorAll('[data-a]'));
    on('click', 'click');
    on('mouseover', 'mouseenter');
    on('input', 'change');
    on('change', 'change');
    render();
  };
})();
