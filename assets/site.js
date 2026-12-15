// azeo website: the only script. It sizes the embedded tuning demo to its own height.
// The demo page posts {type: "azeo-tuning-demo:height", height} to its parent; without this listener
// the iframe keeps the fixed heights in site.css, which fit the tallest event.
addEventListener("message", (e) => {
  const d = e.data;
  if (!d || d.type !== "azeo-tuning-demo:height" || !(d.height > 0)) return;
  for (const f of document.querySelectorAll("iframe.azeo-demo")) {
    if (f.contentWindow === e.source) f.style.height = Math.ceil(d.height) + "px";
  }
});

// A video marked data-optional that cannot be loaded (its files not published yet) is replaced by the note after it,
// so visitors never see an empty black player.
for (const v of document.querySelectorAll("video[data-optional]")) {
  const sources = v.querySelectorAll("source");
  const last = sources[sources.length - 1];
  const showNote = () => {
    const fig = v.closest("figure");
    const note = fig && fig.nextElementSibling;
    if (fig && note && note.classList.contains("pending")) { fig.hidden = true; note.hidden = false; }
  };
  if (last) last.addEventListener("error", showNote);
  v.addEventListener("error", showNote);
  if (v.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) showNote();
}
