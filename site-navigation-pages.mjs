export const PAGE_SECTIONS = {
  home: ["home", "welcome"],
  studio: ["studio", "notice", "wizardNav", "wizardLayout", "footer"],
  presentation: ["presentation", "footer"],
  announcements: ["announcements", "footer"],
  about: ["about", "footer"],
  contact: ["contact", "footer"]
};

export function getVisibleSections(page) {
  return PAGE_SECTIONS[page] || PAGE_SECTIONS.home;
}
