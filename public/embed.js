/*
 * Zach AI quiz embed. Paste where the quiz should go:
 *   <div id="zach-ai-embed"></div><script src="https://YOUR-APP-ADDRESS/embed.js" async></script>
 * It loads the questions in an iframe that resizes itself, and opens the finished guide as a full page.
 */
(function () {
  var script = document.currentScript;
  if (!script) return;
  var app = new URL(script.src).origin;
  var box = document.getElementById("zach-ai-embed") || script.parentNode;
  if (box.querySelector("iframe[data-zach-ai]")) return;

  var frame = document.createElement("iframe");
  frame.src = app + "/embed";
  frame.title = "Zach AI questions";
  frame.setAttribute("data-zach-ai", "");
  frame.setAttribute("allow", "clipboard-write");
  frame.style.cssText = "display:block;width:100%;height:560px;border:0;background:transparent;transition:height .15s";
  var placeholder = box.querySelector(".placeholder");
  if (placeholder) placeholder.remove();
  box.appendChild(frame);

  var started = false;
  window.addEventListener("message", function (e) {
    if (e.origin !== app || e.source !== frame.contentWindow || !e.data || e.data.source !== "zach-ai") return;
    var d = e.data;
    if (d.type === "height" && typeof d.height === "number" && d.height > 0) {
      frame.style.height = Math.min(Math.max(d.height, 200), 4000) + "px";
    } else if (d.type === "step") {
      // From the second question on, bring the top of the questions back into view.
      if (started && frame.getBoundingClientRect().top < 0) frame.scrollIntoView({ behavior: "smooth", block: "start" });
      started = true;
    } else if (d.type === "confirm" && typeof d.url === "string" && /^https:\/\//.test(d.url)) {
      window.location.href = d.url; // the site owner's own confirmation page
    } else if (d.type === "done" && typeof d.path === "string" && /^\/result\/[\w-]+\?t=[\w%-]+$/.test(d.path)) {
      window.location.href = app + d.path;
    }
  });
})();
