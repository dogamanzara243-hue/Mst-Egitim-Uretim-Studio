import { nextMenuState } from "./site-navigation-state.mjs";
import { getVisibleSections, getAdPlacementForPage } from "./site-navigation-pages.mjs";

const toggle = document.getElementById("menuToggle");
const sidebar = document.getElementById("siteSidebar");
const backdrop = document.getElementById("menuBackdrop");
const links = [...document.querySelectorAll(".sidebar-link")];
const pageElements = {
  home: [document.getElementById("home"), document.querySelector(".welcome-section")],
  welcome: [],
  mainContent: [document.getElementById("mainContent")],
  designStudio: [document.getElementById("designStudio")],
  designWorkshop: [document.getElementById("designWorkshop")],
  studio: [document.getElementById("studio")],
  notice: [document.querySelector(".notice")],
  wizardNav: [document.querySelector(".wizard-nav")],
  wizardLayout: [document.querySelector(".wizard-layout")],
  presentation: [document.getElementById("presentation")],
  announcements: [document.getElementById("announcements")],
  about: [document.getElementById("about")],
  contact: [document.getElementById("contact")],
  footer: [document.querySelector("#mainContent footer")]
};
const pageKeys = ["home", "studio", "presentation", "design", "workshop", "announcements", "about", "contact"];

function setMenu(open) {
  document.body.classList.toggle("menu-open", open);
  toggle.setAttribute("aria-expanded", String(open));
  toggle.setAttribute("aria-label", open ? "Menüyü kapat" : "Menüyü aç");
  sidebar.setAttribute("aria-hidden", String(!open));
  backdrop.tabIndex = open ? 0 : -1;
}

function renderPage(page) {
  const visible = new Set(getVisibleSections(page));
  const adPlacement = getAdPlacementForPage(page);
  document.querySelectorAll(".page-ad-slot[data-ad-page]").forEach(slot => {
    slot.hidden = slot.dataset.adPage !== adPlacement;
  });
  for (const [key, elements] of Object.entries(pageElements)) {
    for (const element of elements) {
      if (element) element.hidden = !visible.has(key);
    }
  }
  links.forEach(link => {
    const active = link.getAttribute("href") === "#" + page;
    link.classList.toggle("active", active);
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  document.title = page === "home" ? "MST Eğitim Üretim Stüdyosu" :
    links.find(link => link.getAttribute("href") === "#" + page)?.textContent.trim() + " | MST Eğitim Stüdyosu";
}

function navigate(page, updateHistory = true) {
  const safePage = pageKeys.includes(page) ? page : "home";
  renderPage(safePage);
  if (updateHistory && location.hash !== "#" + safePage) {
    history.pushState({ page: safePage }, "", "#" + safePage);
  }
  setMenu(false);
  window.scrollTo({ top: 0, behavior: "auto" });
}

toggle.addEventListener("click", () => setMenu(nextMenuState(document.body.classList.contains("menu-open"))));
backdrop.addEventListener("click", () => setMenu(false));
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && document.body.classList.contains("menu-open")) {
    setMenu(false);
    toggle.focus();
  }
});

document.querySelectorAll('a[href^="#"]').forEach(link => {
  link.addEventListener("click", event => {
    const page = link.getAttribute("href").slice(1);
    if (!pageKeys.includes(page)) return;
    event.preventDefault();
    navigate(page);
  });
});
window.addEventListener("popstate", () => navigate(location.hash.slice(1), false));
navigate(location.hash.slice(1) || "home", false);
