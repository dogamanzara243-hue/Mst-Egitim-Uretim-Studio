import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getAccountInitial, getAccountDisplayName } from "./account-menu.mjs";
import { normalizeDisplayName, getProfileDisplayName, getLoginErrorMessage, getSignupErrorMessage, buildProfileMetadata } from "./account-profile.mjs?v=0.9.0";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./supabase-config.js";
import { canAccessAdminCenter, getAdminRoleLabel } from "./admin-access.mjs?v=0.1.0";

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

function normalizeRole(role) {
  return typeof role === "string" ? role.trim().toLowerCase() : "";
}

function roleLabel(role) {\n  return getAdminRoleLabel(role);\n}\nport { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getAccountInitial, getAccountDisplayName } from "./account-menu.mjs";
import { normalizeDisplayName, getProfileDisplayName, getLoginErrorMessage, getSignupErrorMessage, buildProfileMetadata } from "./account-profile.mjs?v=0.9.0";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./supabase-config.js";
import { canAccessAdminCenter, getAdminRoleLabel } from "./admin-access.mjs?v=0.1.0";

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

function normalizeRole(role) {
  return typeof role === "string" ? role.trim().toLowerCase() : "";
}

function roleLabel(role) {
  const labels = {
    admin: "Yönetici",
    content_creator: "İçerik üreticisi",
    reviewer: "İçerik denetçisi",
    viewer: "Görüntüleyici"
  };
  const normalized = normalizeRole(role);
  return labels[normalized] || (normalized ? `Rol: ${role.trim()}` : "Rol tanımlanmamış");
}

function showLogin(text = "Oturum açmanız gerekiyor.", isError = false) {
  appShell.hidden = true;
  loginScreen.hidden = false;
  showMessage(text, isError);
}

function showProfilePage(session, profile) {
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
  const page = document.getElementById("profilePage");
  if (!page) return;
  page.hidden = true;
  document.getElementById("home").hidden = false;
  document.querySelector(".welcome-section").hidden = false;
  document.getElementById("mainContent").hidden = false;
  document.querySelectorAll("#appShell > footer").forEach(node => { node.hidden = false; });
}

function showApp(session, profile) {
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

  const adminNav = document.getElementById("adminNavItem");\n  if (adminNav) adminNav.hidden = !canAccessAdminCenter(profile.role);\n  const adminPage = document.getElementById("adminPage");\n  const openAdmin = () => {\n    if (!canAccessAdminCenter(profile.role)) return;\n    document.getElementById("profilePage").hidden = true;\n    document.getElementById("home").hidden = true;\n    document.querySelector(".welcome-section").hidden = true;\n    document.getElementById("mainContent").hidden = true;\n    adminPage.hidden = false;\n    document.querySelectorAll("#appShell > footer").forEach(node => { node.hidden = true; });\n    if (menu) menu.open = false;\n    history.replaceState(null, "", "#admin");\n    window.scrollTo({ top: 0, behavior: "smooth" });\n  };\n  adminNav?.addEventListener("click", event => { event.preventDefault(); openAdmin(); });\n  document.getElementById("adminBack")?.addEventListener("click", () => {\n    adminPage.hidden = true;\n    document.getElementById("home").hidden = false;\n    document.querySelector(".welcome-section").hidden = false;\n    document.getElementById("mainContent").hidden = false;\n    document.querySelectorAll("#appShell > footer").forEach(node => { node.hidden = false; });\n    history.replaceState(null, "", "#home");\n  });\n\n  const trigger = menu.querySelector(".account-menu-trigger");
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
    showLogin("Oturum kapatıldı.");
    form.reset();
  };

  if (window.location.hash === "#profile") showProfilePage(session, profile);\n  if (window.location.hash === "#admin" && canAccessAdminCenter(profile.role)) openAdmin();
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
