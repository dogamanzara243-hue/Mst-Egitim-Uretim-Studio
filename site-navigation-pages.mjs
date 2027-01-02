export const PAGE_SECTIONS = {
  home: ["mainContent", "home", "welcome"],
  studio: ["mainContent", "studio", "notice", "wizardNav", "wizardLayout", "footer"],
  presentation: ["mainContent", "presentation", "footer"],
  design: ["designStudio"],
  workshop: ["designWorkshop"],
  announcements: ["mainContent", "announcements", "footer"],
  about: ["mainContent", "about", "footer"],
  contact: ["mainContent", "contact", "footer"]
};

export function getVisibleSections(page) {
  return PAGE_SECTIONS[page] || PAGE_SECTIONS.home;
}
