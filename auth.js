import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getAccountInitial, getAccountDisplayName } from "./account-menu.mjs";
import { normalizeDisplayName, getProfileDisplayName, getLoginErrorMessage, getSignupErrorMessage, buildProfileMetadata } from "./account-profile.mjs?v=0.9.0";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./supabase-config.js";
import { canAccessAdminCenter, getAdminRoleLabel, normalizeAdminRole } from "./admin-access.mjs?v=0.1.0";
import { filterAdminUsers, getAdminUserSummary, exportAdminUsersCsv } from "./admin-users.mjs?v=0.2.0";
import { normalizeAdPayload, AD_PAGE_LABELS } from "./admin-ads.mjs?v=0.2.0";

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
const loginScreen = document.getElementById("loginScreen");
const appShell = document.getElementById("appShell");
const form = document.getElementById("loginForm");
const message = document.getElementById("authMessage");
const button = document.getElementById("loginButton");

function showMessage(text, isError = false) {
  message.textContent = text;
  message.dataset.state = isError ? "error" : "success";
}

function setAdPlacement(placement) {
  document.querySelectorAll(".page-ad-slot[data-ad-page]").forEach(slot => {
    slot.hidden = !placement || slot.dataset.adPage !== placement;
  });
}

function normalizeRole(role) {
  return typeof role === "string" ? role.trim().toLowerCase() : "";
}

function roleLabel(role) {
  return getAdminRoleLabel(role);
}

function showLogin(text = "Oturum açmanız gerekiyor.", isError = false) {
  appShell.hidden = true;
  loginScreen.hidden = false;
  showMessage(text, isError);
}

function showProfilePage(session, profile) {
  setAdPlacement(null);
  window.dispatchEvent(new CustomEvent("mst:profile-opened"));
  const page = document.getElementById("profilePage");
  const menu = document.getElementById("accountMenu");
  if (!page) return;
  page.hidden = false;
  document.getElementById("home").hidden = true;
  document.querySelector(".welcome-section").hidden = true;
  document.getElementById("mainContent").hidden = true;
  document.querySelectorAll("#appShell > footer").forEach(node => { node.hidden = true; });
  if (menu) menu.open = false;

  const metadata = session.user.user_metadata || {};
  const name = getProfileDisplayName(profile.display_name || metadata.full_name || metadata.name, session.user.email);
  document.getElementById("profileAvatarLarge").textContent = getAccountInitial(session.user.email);
  document.getElementById("profileHeadingName").textContent = name;
  document.getElementById("profileHeadingEmail").textContent = session.user.email || "";
  document.getElementById("fullProfileName").value = profile.display_name || metadata.full_name || metadata.name || "";
  document.getElementById("fullProfilePhone").value = metadata.phone || "";
  document.getElementById("fullProfileUnit").value = metadata.organization || "";
  document.getElementById("fullProfileTitle").value = metadata.job_title || "";
  document.getElementById("fullProfileBio").value = metadata.bio || "";
  document.getElementById("fullProfileEmail").textContent = session.user.email || "—";
  document.getElementById("fullProfileRole").textContent = roleLabel(profile.role);
}

function hideProfilePage() {
  setAdPlacement("home");
  const page = document.getElementById("profilePage");
  if (!page) return;
  page.hidden = true;
  document.getElementById("home").hidden = false;
  document.querySelector(".welcome-section").hidden = false;
  document.getElementById("mainContent").hidden = false;
  document.querySelectorAll("#appShell > footer").forEach(node => { node.hidden = false; });
}

function showApp(session, profile) {
  window.MSTCurrentUserId = session.user.id;
  window.dispatchEvent(new CustomEvent("mst:auth-user", { detail: { userId: session.user.id } }));
  loginScreen.hidden = true;
  appShell.hidden = false;
  const topbar = document.querySelector(".site-topbar");
  let menu = document.getElementById("accountMenu");
  if (!menu) {
    menu = document.createElement("details");
    menu.id = "accountMenu";
    menu.className = "account-menu";
    const trigger = document.createElement("summary");
    trigger.className = "account-menu-trigger";
    trigger.setAttribute("aria-label", "Hesap menüsünü aç");
    menu.append(trigger);
    const panel = document.createElement("div");
    panel.className = "account-menu-panel";
    panel.innerHTML = '<div class="account-menu-heading">Hesabım</div><div class="account-menu-name" id="accountMenuName"></div><div class="account-menu-email" id="accountMenuEmail"></div><span class="role-badge" id="accountMenuRole"></span><button type="button" class="profile-open-button" id="openProfilePage">Profilimi görüntüle / düzenle</button><button type="button" class="session-logout" id="accountLogout">Çıkış yap</button>';
    menu.append(panel);
    topbar?.append(menu);
  }

  const adminNav = document.getElementById("adminNavItem");
  if (adminNav) adminNav.hidden = !canAccessAdminCenter(profile.role);
  const adminPage = document.getElementById("adminPage");
  const openAdmin = () => {
    setAdPlacement(null);
    if (!canAccessAdminCenter(profile.role) || !adminPage) return;
    document.getElementById("profilePage").hidden = true;
    document.getElementById("home").hidden = true;
    document.querySelector(".welcome-section").hidden = true;
    document.getElementById("mainContent").hidden = true;
    adminPage.hidden = false;
    document.querySelectorAll("#appShell > footer").forEach(node => { node.hidden = true; });
    if (menu) menu.open = false;
    history.replaceState(null, "", "#admin");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  let adminUsersCache = [];
  const adminUsersStatus = document.getElementById("adminUsersStatus");
  const adminUsersBody = document.getElementById("adminUsersBody");
  const adminUserSearch = document.getElementById("adminUserSearch");
  const adminUserRoleFilter = document.getElementById("adminUserRoleFilter");
  const renderAdminUsers = () => {
    const rows = filterAdminUsers(adminUsersCache, {
      query: adminUserSearch?.value || "",
      role: adminUserRoleFilter?.value || "all"
    });
    const summary = getAdminUserSummary(adminUsersCache);
    const summaryNode = document.getElementById("adminUserSummary");
    if (summaryNode) summaryNode.textContent = `Toplam ${summary.total} · Yönetici ${summary.admins} · Eğitmen ${summary.instructors} · Kullanıcı ${summary.users}`;
    const statValues = {
      adminTotalUsers: summary.total,
      adminCountAdmins: summary.admins,
      adminCountInstructors: summary.instructors,
      adminCountUsers: summary.users
    };
    for (const [id, value] of Object.entries(statValues)) {
      const node = document.getElementById(id);
      if (node) node.textContent = String(value);
    }
    if (!adminUsersBody) return;
    adminUsersBody.replaceChildren();
    if (!rows.length) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 3;
      td.textContent = adminUsersCache.length ? "Filtrelerle eşleşen kullanıcı bulunamadı." : "Gösterilecek kullanıcı bulunamadı.";
      tr.append(td);
      adminUsersBody.append(tr);
      return;
    }
    for (const user of rows) {
      const tr = document.createElement("tr");
      const name = document.createElement("td");
      name.textContent = user.display_name || "İsimsiz kullanıcı";
      const id = document.createElement("td");
      id.className = "admin-user-id";
      id.textContent = user.user_id || "—";
      const role = document.createElement("td");
      const pill = document.createElement("span");
      pill.className = "admin-user-role";
      pill.textContent = getAdminRoleLabel(user.role);
      role.append(pill);
      tr.append(name, id, role);
      adminUsersBody.append(tr);
    }
  };
  const loadAdminUsers = async () => {
    if (!canAccessAdminCenter(profile.role) || !adminUsersStatus) return;
    const refresh = document.getElementById("refreshAdminUsers");
    if (refresh) refresh.disabled = true;
    adminUsersStatus.textContent = "Kullanıcı kayıtları yükleniyor…";
    try {
      const { data, error } = await supabase.from("studio_profiles")
        .select("user_id, display_name, role")
        .order("display_name", { ascending: true });
      if (error) throw error;
      adminUsersCache = Array.isArray(data) ? data : [];
      renderAdminUsers();
      adminUsersStatus.textContent = "Kullanıcı listesi güncellendi. E-posta ve hassas hesap bilgileri bu listede gösterilmez.";
      adminUsersStatus.dataset.state = "success";
    } catch (error) {
      adminUsersCache = [];
      renderAdminUsers();
      adminUsersStatus.textContent = "Kullanıcı listesi alınamadı. Supabase RLS politikası yönetici hesabının studio_profiles kayıtlarını görüntülemesine izin vermiyor olabilir. Teknik bilgi: " + (error?.message || "Bilinmeyen hata");
      adminUsersStatus.dataset.state = "error";
    } finally {
      if (refresh) refresh.disabled = false;
    }
  };
  const announcementStatus = document.getElementById("adminAnnouncementsStatus");
  const announcementList = document.getElementById("adminAnnouncementsList");
  const announcementForm = document.getElementById("adminAnnouncementForm");
  let announcementCache = [];

  const renderPublicAnnouncements = rows => {
    const target = document.getElementById("publicAnnouncementsList");
    if (!target) return;
    target.replaceChildren();
    if (!rows.length) {
      const empty = document.createElement("p");
      empty.className = "muted";
      empty.textContent = "Şu anda yayınlanmış duyuru bulunmuyor.";
      target.append(empty);
      return;
    }
    for (const item of rows) {
      const article = document.createElement("article");
      article.className = "announcement-item";
      const bullet = document.createElement("span");
      bullet.className = "announcement-bullet";
      bullet.textContent = "●";
      const content = document.createElement("div");
      const title = document.createElement("b");
      title.textContent = item.title || "Duyuru";
      const body = document.createElement("p");
      body.textContent = item.body || "";
      content.append(title, body);
      const category = document.createElement("span");
      category.className = "announcement-label";
      category.textContent = String(item.category || "BİLGİ").toLocaleUpperCase("tr-TR");
      article.append(bullet, content, category);
      target.append(article);
    }
  };

  const loadPublicAnnouncements = async () => {
    try {
      const { data, error } = await supabase.from("studio_announcements")
        .select("id,title,body,category,published_at")
        .eq("status", "published")
        .order("published_at", { ascending: false });
      if (error) throw error;
      renderPublicAnnouncements(Array.isArray(data) ? data : []);
    } catch (error) {
      console.warn("Yayınlanmış duyurular alınamadı:", error?.message || error);
    }
  };

  const resetAnnouncementForm = () => {
    announcementForm?.reset();
    const id = document.getElementById("adminAnnouncementId");
    if (id) id.value = "";
    document.querySelectorAll('input[name="adminAdPlacement"]').forEach(input => { input.checked = false; });
    const save = document.getElementById("saveAdminAnnouncement");
    if (save) save.textContent = "Duyuruyu kaydet";
  };

  const renderAdminAnnouncements = () => {
    if (!announcementList) return;
    announcementList.replaceChildren();
    if (!announcementCache.length) {
      const empty = document.createElement("p");
      empty.className = "muted";
      empty.textContent = "Henüz duyuru kaydı bulunmuyor.";
      announcementList.append(empty);
      return;
    }
    for (const item of announcementCache) {
      const card = document.createElement("article");
      card.className = "admin-announcement-card";
      const heading = document.createElement("div");
      const title = document.createElement("b");
      title.textContent = item.title;
      const meta = document.createElement("small");
      meta.textContent = (item.category || "Bilgi") + " · " + (item.status === "published" ? "Yayında" : "Taslak");
      heading.append(title, meta);
      const body = document.createElement("p");
      body.textContent = item.body;
      const actions = document.createElement("div");
      actions.className = "admin-user-actions";
      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "secondary";
      edit.textContent = "Düzenle";
      edit.addEventListener("click", () => {
        document.getElementById("adminAnnouncementId").value = item.id;
        document.getElementById("adminAnnouncementTitle").value = item.title;
        document.getElementById("adminAnnouncementBody").value = item.body;
        document.getElementById("adminAnnouncementCategory").value = item.category || "Bilgi";
        document.getElementById("adminAnnouncementStatus").value = item.status;
        document.getElementById("saveAdminAnnouncement").textContent = "Değişiklikleri kaydet";
        announcementForm?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "secondary";
      remove.textContent = "Sil";
      remove.addEventListener("click", async () => {
        if (!canAccessAdminCenter(profile.role) || !window.confirm("Bu duyuruyu silmek istediğinize emin misiniz?")) return;
        remove.disabled = true;
        try {
          const { error } = await supabase.from("studio_announcements").delete().eq("id", item.id);
          if (error) throw error;
          await loadAdminAnnouncements();
          await loadPublicAnnouncements();
        } catch (error) {
          if (announcementStatus) {
            announcementStatus.textContent = "Duyuru silinemedi: " + (error?.message || "Bilinmeyen hata");
            announcementStatus.dataset.state = "error";
          }
        } finally {
          remove.disabled = false;
        }
      });
      actions.append(edit, remove);
      card.append(heading, body, actions);
      announcementList.append(card);
    }
  };

  const loadAdminAnnouncements = async () => {
    if (!canAccessAdminCenter(profile.role) || !announcementStatus) return;
    const refresh = document.getElementById("refreshAdminAnnouncements");
    if (refresh) refresh.disabled = true;
    announcementStatus.textContent = "Duyurular yükleniyor…";
    try {
      const { data, error } = await supabase.from("studio_announcements")
        .select("id,title,body,category,status,created_at,published_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      announcementCache = Array.isArray(data) ? data : [];
      renderAdminAnnouncements();
      announcementStatus.textContent = "Duyurular güncellendi.";
      announcementStatus.dataset.state = "success";
    } catch (error) {
      announcementCache = [];
      renderAdminAnnouncements();
      announcementStatus.textContent = "Duyurular alınamadı. Önce supabase/migrations/20270102150000_admin_announcements.sql dosyasını Supabase SQL Editor'de çalıştırın. Teknik bilgi: " + (error?.message || "Bilinmeyen hata");
      announcementStatus.dataset.state = "error";
    } finally {
      if (refresh) refresh.disabled = false;
    }
  };

  announcementForm?.addEventListener("submit", async event => {
    event.preventDefault();
    if (!canAccessAdminCenter(profile.role)) return;
    const save = document.getElementById("saveAdminAnnouncement");
    const id = document.getElementById("adminAnnouncementId").value;
    const title = document.getElementById("adminAnnouncementTitle").value.trim();
    const body = document.getElementById("adminAnnouncementBody").value.trim();
    const status = document.getElementById("adminAnnouncementStatus").value;
    const payload = {
      title,
      body,
      category: document.getElementById("adminAnnouncementCategory").value,
      status,
      updated_at: new Date().toISOString(),
      published_at: status === "published" ? new Date().toISOString() : null
    };
    if (title.length < 3 || body.length < 5) {
      announcementStatus.textContent = "Başlık en az 3, açıklama en az 5 karakter olmalıdır.";
      announcementStatus.dataset.state = "error";
      return;
    }
    save.disabled = true;
    announcementStatus.textContent = "Duyuru kaydediliyor…";
    try {
      const result = id
        ? await supabase.from("studio_announcements").update(payload).eq("id", id)
        : await supabase.from("studio_announcements").insert({ ...payload, created_by: session.user.id });
      if (result.error) throw result.error;
      resetAnnouncementForm();
      await loadAdminAnnouncements();
      await loadPublicAnnouncements();
    } catch (error) {
      announcementStatus.textContent = "Duyuru kaydedilemedi: " + (error?.message || "Bilinmeyen hata");
      announcementStatus.dataset.state = "error";
    } finally {
      save.disabled = false;
    }
  });

  document.getElementById("cancelAdminAnnouncementEdit")?.addEventListener("click", resetAnnouncementForm);
  document.getElementById("refreshAdminAnnouncements")?.addEventListener("click", loadAdminAnnouncements);

  const adminAdsStatus = document.getElementById("adminAdsStatus");
  const adminAdsList = document.getElementById("adminAdsList");
  const adminAdForm = document.getElementById("adminAdForm");
  let adminAdsCache = [];

  const renderPublicAds = rows => {
    document.querySelectorAll(".page-ad-slot[data-ad-page]").forEach(slot => {
      const page = slot.dataset.adPage;
      const matchingAds = rows.filter(ad => Array.isArray(ad.placements) && ad.placements.includes(page));
      slot.replaceChildren();
      slot.hidden = !matchingAds.length;
      for (const ad of matchingAds) {
        const card = document.createElement("article");
        card.className = "public-ad-card";
        const link = document.createElement("a");
        link.href = ad.target_url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.setAttribute("aria-label", ad.title + " bağlantısını aç");
        const image = document.createElement("img");
        image.src = ad.image_url;
        image.alt = ad.title;
        image.loading = "lazy";
        const content = document.createElement("div");
        const title = document.createElement("b");
        title.textContent = ad.title;
        const description = document.createElement("p");
        description.textContent = ad.description || "";
        const action = document.createElement("span");
        action.className = "public-ad-action";
        action.textContent = "İncele →";
        content.append(title, description, action);
        link.append(image, content);
        card.append(link);
        slot.append(card);
      }
    });
  };

  const resetAdminAdForm = () => {
    adminAdForm?.reset();
    const id = document.getElementById("adminAdId");
    if (id) id.value = "";
    const save = document.getElementById("saveAdminAd");
    if (save) save.textContent = "Reklamı kaydet";
  };

  const renderAdminAds = () => {
    if (!adminAdsList) return;
    adminAdsList.replaceChildren();
    if (!adminAdsCache.length) {
      const empty = document.createElement("p");
      empty.className = "muted";
      empty.textContent = "Henüz reklam kaydı bulunmuyor.";
      adminAdsList.append(empty);
      return;
    }
    for (const ad of adminAdsCache) {
      const card = document.createElement("article");
      card.className = "admin-ad-card";
      const heading = document.createElement("div");
      const title = document.createElement("b");
      title.textContent = ad.title;
      const meta = document.createElement("small");
      meta.textContent = (Array.isArray(ad.placements) ? ad.placements.map(page => AD_PAGE_LABELS[page] || page).join(", ") : "Sayfa seçilmedi") + " · " + (ad.status === "published" ? "Yayında" : "Taslak");
      heading.append(title, meta);
      const description = document.createElement("p");
      description.textContent = ad.description || "Açıklama yok.";
      const actions = document.createElement("div");
      actions.className = "admin-user-actions";
      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "secondary";
      edit.textContent = "Düzenle";
      edit.addEventListener("click", () => {
        document.getElementById("adminAdId").value = ad.id;
        document.getElementById("adminAdTitle").value = ad.title;
        document.getElementById("adminAdDescription").value = ad.description || "";
        document.getElementById("adminAdImageUrl").value = ad.image_url;
        document.getElementById("adminAdTargetUrl").value = ad.target_url;
        document.querySelectorAll('input[name="adminAdPlacement"]').forEach(input => { input.checked = Array.isArray(ad.placements) && ad.placements.includes(input.value); });
        document.getElementById("adminAdStatus").value = ad.status;
        document.getElementById("saveAdminAd").textContent = "Değişiklikleri kaydet";
        adminAdForm?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "secondary";
      remove.textContent = "Sil";
      remove.addEventListener("click", async () => {
        if (!canAccessAdminCenter(profile.role) || !window.confirm("Bu reklamı silmek istediğinize emin misiniz?")) return;
        remove.disabled = true;
        try {
          const { error } = await supabase.from("studio_ads").delete().eq("id", ad.id);
          if (error) throw error;
          await loadAdminAds();
          await loadPublicAds();
        } catch (error) {
          adminAdsStatus.textContent = "Reklam silinemedi: " + (error?.message || "Bilinmeyen hata");
          adminAdsStatus.dataset.state = "error";
        } finally {
          remove.disabled = false;
        }
      });
      actions.append(edit, remove);
      card.append(heading, description, actions);
      adminAdsList.append(card);
    }
  };

  const loadPublicAds = async () => {
    try {
      const { data, error } = await supabase.from("studio_ads")
        .select("id,title,description,image_url,target_url,placements")
        .eq("status", "published")
        .order("created_at", { ascending: false });
      if (error) throw error;
      renderPublicAds(Array.isArray(data) ? data : []);
    } catch (error) {
      console.warn("Yayınlanmış reklamlar alınamadı:", error?.message || error);
    }
  };

  const loadAdminAds = async () => {
    if (!canAccessAdminCenter(profile.role) || !adminAdsStatus) return;
    const refresh = document.getElementById("refreshAdminAds");
    if (refresh) refresh.disabled = true;
    adminAdsStatus.textContent = "Reklamlar yükleniyor…";
    try {
      const { data, error } = await supabase.from("studio_ads")
        .select("id,title,description,image_url,target_url,placements,status,created_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      adminAdsCache = Array.isArray(data) ? data : [];
      renderAdminAds();
      adminAdsStatus.textContent = "Reklamlar güncellendi.";
      adminAdsStatus.dataset.state = "success";
    } catch (error) {
      adminAdsCache = [];
      renderAdminAds();
      adminAdsStatus.textContent = "Reklamlar alınamadı. Önce supabase/migrations/20270103100000_admin_ads.sql dosyasını Supabase SQL Editor'de çalıştırın. Teknik bilgi: " + (error?.message || "Bilinmeyen hata");
      adminAdsStatus.dataset.state = "error";
    } finally {
      if (refresh) refresh.disabled = false;
    }
  };

  adminAdForm?.addEventListener("submit", async event => {
    event.preventDefault();
    if (!canAccessAdminCenter(profile.role)) return;
    const save = document.getElementById("saveAdminAd");
    const id = document.getElementById("adminAdId").value;
    let payload;
    try {
      payload = normalizeAdPayload({
        title: document.getElementById("adminAdTitle").value,
        description: document.getElementById("adminAdDescription").value,
        image_url: document.getElementById("adminAdImageUrl").value,
        target_url: document.getElementById("adminAdTargetUrl").value,
        placements: Array.from(document.querySelectorAll('input[name="adminAdPlacement"]:checked')).map(input => input.value),
        status: document.getElementById("adminAdStatus").value
      });
    } catch (error) {
      adminAdsStatus.textContent = error.message;
      adminAdsStatus.dataset.state = "error";
      return;
    }
    save.disabled = true;
    adminAdsStatus.textContent = "Reklam kaydediliyor…";
    try {
      const result = id
        ? await supabase.from("studio_ads").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", id)
        : await supabase.from("studio_ads").insert({ ...payload, created_by: session.user.id });
      if (result.error) throw result.error;
      resetAdminAdForm();
      await loadAdminAds();
      await loadPublicAds();
    } catch (error) {
      adminAdsStatus.textContent = "Reklam kaydedilemedi: " + (error?.message || "Bilinmeyen hata");
      adminAdsStatus.dataset.state = "error";
    } finally {
      save.disabled = false;
    }
  });
  document.getElementById("cancelAdminAdEdit")?.addEventListener("click", resetAdminAdForm);
  document.getElementById("refreshAdminAds")?.addEventListener("click", loadAdminAds);

  document.getElementById("refreshAdminUsers")?.addEventListener("click", loadAdminUsers);
  document.getElementById("exportAdminUsers")?.addEventListener("click", () => {
    if (!canAccessAdminCenter(profile.role) || !adminUsersCache.length) return;
    const csv = "\\uFEFF" + exportAdminUsersCsv(adminUsersCache);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "mst-kullanici-listesi-" + new Date().toISOString().slice(0, 10) + ".csv";
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  });
  adminUserSearch?.addEventListener("input", renderAdminUsers);
  adminUserRoleFilter?.addEventListener("change", renderAdminUsers);
  adminNav?.addEventListener("click", event => { event.preventDefault(); openAdmin(); loadAdminUsers(); loadAdminAnnouncements(); loadAdminAds(); });
  document.getElementById("adminBack")?.addEventListener("click", () => {
    setAdPlacement("home");
    if (!adminPage) return;
    adminPage.hidden = true;
    document.getElementById("home").hidden = false;
    document.querySelector(".welcome-section").hidden = false;
    document.getElementById("mainContent").hidden = false;
    document.querySelectorAll("#appShell > footer").forEach(node => { node.hidden = false; });
    history.replaceState(null, "", "#home");
  });

  loadPublicAnnouncements();
  loadPublicAds();

  const trigger = menu.querySelector(".account-menu-trigger");
  trigger.replaceChildren();
  const avatar = document.createElement("span");
  avatar.className = "account-avatar";
  avatar.textContent = getAccountInitial(session.user.email);
  const triggerLabel = document.createElement("span");
  triggerLabel.className = "account-trigger-label";
  triggerLabel.textContent = "Profilim";
  trigger.append(avatar, triggerLabel);

  const metadataName = session.user.user_metadata?.full_name || session.user.user_metadata?.name || "";
  const displayName = getProfileDisplayName(profile.display_name || metadataName, session.user.email);
  menu.querySelector("#accountMenuName").textContent = displayName;
  menu.querySelector("#accountMenuEmail").textContent = session.user.email || "";
  menu.querySelector("#accountMenuRole").textContent = roleLabel(profile.role);

  menu.querySelector("#openProfilePage").onclick = () => {
    showProfilePage(session, profile);
    history.replaceState(null, "", "#profile");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  document.getElementById("profileBack").onclick = () => {
    hideProfilePage();
    history.replaceState(null, "", "#home");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const profileForm = document.getElementById("fullProfileForm");
  profileForm.onsubmit = async (event) => {
    event.preventDefault();
    const saveButton = document.getElementById("saveFullProfile");
    const status = document.getElementById("fullProfileStatus");
    let displayName;
    try { displayName = normalizeDisplayName(document.getElementById("fullProfileName").value); }
    catch (error) { status.textContent = error.message; status.dataset.state = "error"; return; }
    const metadata = buildProfileMetadata({
      displayName,
      phone: document.getElementById("fullProfilePhone").value,
      organization: document.getElementById("fullProfileUnit").value,
      jobTitle: document.getElementById("fullProfileTitle").value,
      bio: document.getElementById("fullProfileBio").value
    });
    saveButton.disabled = true;
    status.textContent = "Profil bilgileriniz kaydediliyor…";
    status.dataset.state = "pending";
    try {
      const { data: savedProfile, error: profileError } = await supabase.from("studio_profiles")
        .update({ display_name: displayName })
        .eq("user_id", session.user.id)
        .select("display_name, role")
        .maybeSingle();
      if (profileError || !savedProfile) throw profileError || new Error("Profil kaydı bulunamadı.");
      const { data: authData, error: metadataError } = await supabase.auth.updateUser({ data: metadata });
      if (metadataError) throw metadataError;
      Object.assign(profile, savedProfile);
      menu.querySelector("#accountMenuName").textContent = displayName;
      document.getElementById("profileHeadingName").textContent = displayName;
      document.getElementById("profileAvatarLarge").textContent = getAccountInitial(session.user.email);
      if (authData?.user) session.user.user_metadata = authData.user.user_metadata || metadata;
      status.textContent = "Profil bilgileriniz başarıyla kaydedildi.";
      status.dataset.state = "success";
    } catch (error) {
      status.textContent = error?.message ? "Profil kaydedilemedi: " + error.message : "Profil kaydedilemedi. Bağlantıyı kontrol edip tekrar deneyin.";
      status.dataset.state = "error";
    } finally {
      saveButton.disabled = false;
    }
  };

  const logout = menu.querySelector("#accountLogout");
  logout.onclick = async () => {
    logout.disabled = true;
    const { error } = await supabase.auth.signOut();
    if (error) {
      logout.disabled = false;
      window.alert("Çıkış yapılamadı. Lütfen tekrar deneyin.");
      return;
    }
    menu.open = false;
    window.MSTCurrentUserId = "";
    window.dispatchEvent(new CustomEvent("mst:auth-user", { detail: { userId: "" } }));
    showLogin("Oturum kapatıldı.");
    form.reset();
  };

  if (window.location.hash === "#profile") showProfilePage(session, profile);
  if (window.location.hash === "#admin" && canAccessAdminCenter(profile.role)) { openAdmin(); loadAdminUsers(); loadAdminAnnouncements(); loadAdminAds(); }
}

// studio_profiles uses user_id (not id) to reference auth.users.id.
async function authorizeSession(session) {
  const { data: profile, error } = await supabase
    .from("studio_profiles")
    .select("role, display_name")
    .eq("user_id", session.user.id)
    .maybeSingle();

  if (error || !profile || !normalizeRole(profile.role)) {
    await supabase.auth.signOut();
    showLogin(
      "Hesap kaydınız alındı ancak kullanıcı rolünüz henüz tanımlanmamış. Yönetici, Supabase studio_profiles tablosundaki kullanıcı kaydını ve rolünü kontrol etmelidir.",
      true
    );
    return false;
  }

  // Persist the registration name after the profile trigger has created the row.
  // Role assignment remains administrator-controlled.
  const metadataName = session.user.user_metadata?.full_name || session.user.user_metadata?.name || "";
  if (!profile.display_name && metadataName.trim()) {
    try {
      const { data: updatedProfile, error: updateError } = await supabase.from("studio_profiles")
        .update({ display_name: normalizeDisplayName(metadataName) })
        .eq("user_id", session.user.id)
        .select("role, display_name")
        .maybeSingle();
      if (!updateError && updatedProfile) Object.assign(profile, updatedProfile);
    } catch {
      // Login remains available; the user can save the display name from the account menu.
    }
  }

  showApp(session, profile);
  return true;
}

const signupForm = document.getElementById("signupForm");
signupForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const signupButton = document.getElementById("signupButton");
  signupButton.disabled = true;
  showMessage("Hesap oluşturuluyor…");
  let displayName;
  try { displayName = normalizeDisplayName(document.getElementById("signupName").value); }
  catch (error) { showMessage(error.message, true); signupButton.disabled = false; return; }
  const email = document.getElementById("signupEmail").value.trim();
  const password = document.getElementById("signupPassword").value;
  if (password.length < 8) {
    showMessage("Şifreniz en az 8 karakter olmalıdır.", true);
    signupButton.disabled = false;
    return;
  }
  try {
    const { data, error } = await supabase.auth.signUp({
      email, password,
      options: { data: { full_name: displayName, name: displayName } }
    });
    if (error) {
      showMessage(getSignupErrorMessage(error), true);
      return;
    }
    if (data.session) {
      const authorized = await authorizeSession(data.session);
      if (authorized) showMessage("Hesabınız oluşturuldu.");
    } else {
      showMessage("Hesabınız oluşturuldu. E-posta doğrulaması gerekiyorsa gelen kutunuzu kontrol edin.");
    }
  } catch (error) {
    showMessage(getSignupErrorMessage(error), true);
  } finally {
    signupButton.disabled = false;
  }
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  button.disabled = true;
  showMessage("Giriş ve kullanıcı yetkisi doğrulanıyor…");

  const email = document.getElementById("loginEmail").value.trim();
  const password = document.getElementById("loginPassword").value;
  try {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    if (error || !data.session) {
      button.disabled = false;
      showMessage(getLoginErrorMessage(error), true);
      return;
    }

    await authorizeSession(data.session);
  } catch (error) {
    showMessage(getLoginErrorMessage(error), true);
  } finally {
    button.disabled = false;
  }
});

const { data: { session }, error } = await supabase.auth.getSession();
if (error) {
  showLogin("Oturum bilgisi alınamadı. Sayfayı yenileyip tekrar deneyin.", true);
} else if (session) {
  await authorizeSession(session);
}

supabase.auth.onAuthStateChange((event, session) => {
  if (event === "SIGNED_OUT" || !session) {
    showLogin("Oturum açmanız gerekiyor.");
  }
});
