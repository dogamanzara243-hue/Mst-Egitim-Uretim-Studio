const preview = document.getElementById("preview");
function addSceneControls(card) {
  if (card.querySelector("[data-training-scene-controls]")) return;
  const stats = card.querySelector("[data-scene-stats]")?.textContent || "";
  const estimated = Number(stats.match(/yaklaşık\s+(\d+)\s+sn/i)?.[1]) || 10;
  const controls = document.createElement("div");
  controls.className = "training-scene-controls";
  controls.dataset.trainingSceneControls = "";
  controls.innerHTML = `
    <div class="training-scene-control"><label>Sahne süresi (saniye)<input type="number" min="1" max="600" step="1" value="${estimated}" data-training-duration></label></div>
    <div class="training-scene-control"><label>Sahne geçişi<select data-training-transition><option value="fade">Yumuşak geçiş</option><option value="cut">Doğrudan kesme</option><option value="slide-left">Sağa kayarak giriş</option><option value="slide-right">Sola kayarak giriş</option><option value="zoom">Yakınlaşarak giriş</option></select></label></div>`;
  const visual = card.querySelector(".scene-visual");
  if (visual) visual.before(controls); else card.append(controls);
}
function enhanceScenes() { preview?.querySelectorAll("[data-scene-card]").forEach(addSceneControls); }
preview?.addEventListener("change", event => {
  if (!event.target.matches("[data-training-duration], [data-training-transition]")) return;
  if (event.target.matches("[data-training-duration]")) {
    event.target.value = String(Math.min(600, Math.max(1, Math.round(Number(event.target.value) || 1))));
  }
  const card = event.target.closest("[data-scene-card]");
  window.dispatchEvent(new CustomEvent("mst:training-scene-settings-changed", { detail: {
    sceneNumber: card?.dataset.sceneCard,
    durationSeconds: Number(card?.querySelector("[data-training-duration]")?.value) || 10,
    transition: card?.querySelector("[data-training-transition]")?.value || "fade"
  }}));
});
window.addEventListener("mst:scenes-ready", enhanceScenes);
enhanceScenes();
