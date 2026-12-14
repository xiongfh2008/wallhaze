// Store only the explicit opt-in. Missing or inaccessible storage means off.
export const CHOICE_KEY = "wallhaze.clarity.opt-in.v1";
export const CHOICE_EVENT = "wallhaze:analytics-choice";
const id = process.env.NEXT_PUBLIC_CLARITY_ID;
export const CLARITY_ENABLED = !!id && /^[a-z0-9]+$/i.test(id);

// Install the queue before hydration for returning, opted-in visitors. Never
// request a third-party resource before permission or allow advertising use.
// Reload on withdrawal to remove a running recorder, including across tabs.
export const CLARITY_SNIPPET = CLARITY_ENABLED ? `
(function(w,d) {
  var key="${CHOICE_KEY}", active=false;
  function allowed() {
    try { return w.localStorage.getItem(key)==="yes"; }
    catch (_) { return false; }
  }
  function load() {
    if (!active || !allowed()) return;
    var script=d.createElement("script");
    script.async=true;
    script.src="https://www.clarity.ms/tag/${id}";
    d.head.appendChild(script);
  }
  function update() {
    var enable=allowed();
    if (enable===active) return;
    active=enable;
    if (!enable) {
      try { w.clarity("consentv2",{analytics_Storage:"denied",ad_Storage:"denied"}); }
      finally { w.location.reload(); }
      return;
    }
    w.clarity=w.clarity||function(){(w.clarity.q=w.clarity.q||[]).push(arguments)};
    w.clarity("consentv2",{analytics_Storage:"granted",ad_Storage:"denied"});
    if (d.readyState==="complete") load();
    else w.addEventListener("load",load,{once:true});
  }
  w.addEventListener("${CHOICE_EVENT}",update);
  w.addEventListener("storage",update);
  w.addEventListener("pageshow",update);
  update();
})(window,document);
` : "";
