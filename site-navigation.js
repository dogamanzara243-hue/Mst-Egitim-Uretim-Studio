import { nextMenuState } from "./site-navigation-state.mjs";

const toggle = document.getElementById("menuToggle");
const sidebar = document.getElementById("siteSidebar");
const backdrop = document.getElementById("menuBackdrop");
const links = [...document.querySelectorAll(".sidebar-link")];

function setMenu(open) {
  document.body.classList.toggle("menu-open", open);
  toggle.setAttribute("aria-expanded", String(open));
  toggle.setAttribute("aria-label", open ? "Menüyü kapat" : "Menüyü aç");
  sidebar.setAttribute("aria-hidden", String(!open));
  backdrop.tabIndex = open ? 0 : -1;
}
toggle.addEventListener("click", () => setMenu(nextMenuState(document.body.classList.contains("menu-open"))));
backdrop.addEventListener("click", () => setMenu(false));
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && document.body.classList.contains("menu-open")) {
    setMenu(false);
    toggle.focus();
  }
});
links.forEach(link => link.addEventListener("click", () => {
  setMenu(false);
  links.forEach(item => item.classList.toggle("active", item === link));
}));
function syncActiveLink() {
  const hash = location.hash || "#home";
  links.forEach(link => link.classList.toggle("active", link.getAttribute("href") === hash));
}
window.addEventListener("hashchange", syncActiveLink);
syncActiveLink();
