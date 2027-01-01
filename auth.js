import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getAccountInitial, getAccountDisplayName } from "./account-menu.mjs";
import { normalizeDisplayName, getProfileDisplayName, getLoginErrorMessage } from "./account-profile.mjs?v=0.8.0";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./supabase-config.js";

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
    panel.innerHTML = '<div class="account-menu-heading">Hesabım</div><div class="account-menu-name" id="accountMenuName"></div><div class="account-menu-email" id="accountMenuEmail"></div><span class="role-badge" id="accountMenuRole"></span><form id="profileForm" class="profile-form"><label for="profileDisplayName">Görünen ad</label><input id="profileDisplayName" maxlength="80" required><button type="submit" class="secondary">Adımı kaydet</button><p id="profileMessage" class="muted" role="status"></p></form><button type="button" class="session-logout" id="accountLogout">Çıkış yap</button>';
    menu.append(panel);
    topbar?.append(menu);
  }

  const trigger = menu.querySelector(".account-menu-trigger");
  trigger.replaceChildren();
  const avatar = document.createElement("span");
  avatar.className = "account-avatar";
  avatar.textContent = getAccountInitial(session.user.email);
  const triggerLabel = document.createElement("span");
  triggerLabel.className = "account-trigger-label";
  triggerLabel.textContent = "Hesabım";
  trigger.append(avatar, triggerLabel);

  const fullName = session.user.user_metadata?.full_name || session.user.user_metadata?.name || "";
  const displayName = getProfileDisplayName(profile.display_name || fullName, session.user.email);
  menu.querySelector("#accountMenuName").textContent = displayName;
  menu.querySelector("#profileDisplayName").value = profile.display_name || fullName || "";
  menu.querySelector("#accountMenuEmail").textContent = session.user.email || "";
  const role = menu.querySelector("#accountMenuRole");
  role.textContent = roleLabel(profile.role);
  role.setAttribute("aria-label", `Kullanıcı rolü: ${role.textContent}`);

  const profileForm = menu.querySelector("#profileForm");
  profileForm.onsubmit = async (event) => {
    event.preventDefault();
    const saveButton = profileForm.querySelector('button[type="submit"]');
    const status = menu.querySelector("#profileMessage");
    let displayName;
    try { displayName = normalizeDisplayName(menu.querySelector("#profileDisplayName").value); }
    catch (error) { status.textContent = error.message; status.dataset.state = "error"; return; }
    saveButton.disabled = true;
    status.textContent = "Profil kaydediliyor…";
    try {
      const { data, error } = await supabase.from("studio_profiles")
        .update({ display_name: displayName })
        .eq("user_id", session.user.id)
        .select("display_name, role")
        .maybeSingle();
      if (error || !data) {
        status.textContent = "Profil kaydedilemedi. Yetkileri ve bağlantıyı kontrol edin.";
        status.dataset.state = "error";
        return;
      }
      menu.querySelector("#accountMenuName").textContent = getProfileDisplayName(data.display_name, session.user.email);
      menu.querySelector("#profileDisplayName").value = data.display_name || displayName;
      status.textContent = "Görünen adınız kaydedildi.";
      status.dataset.state = "success";
    } catch {
      status.textContent = "Bağlantı hatası nedeniyle profil kaydedilemedi. Tekrar deneyin.";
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
      showMessage("Kayıt oluşturulamadı. Bilgileri kontrol edip tekrar deneyin.", true);
      return;
    }
    if (data.session) {
      const authorized = await authorizeSession(data.session);
      if (authorized) showMessage("Hesabınız oluşturuldu.");
    } else {
      showMessage("Hesabınız oluşturuldu. E-posta doğrulaması gerekiyorsa gelen kutunuzu kontrol edin.");
    }
  } catch {
    showMessage("Bağlantı hatası nedeniyle kayıt tamamlanamadı. İnternet bağlantınızı kontrol edip tekrar deneyin.", true);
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
