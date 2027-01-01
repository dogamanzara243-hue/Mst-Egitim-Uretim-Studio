import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getAccountInitial, getAccountDisplayName } from "./account-menu.mjs";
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
    panel.innerHTML = '<div class="account-menu-heading">Hesabım</div><div class="account-menu-name" id="accountMenuName"></div><div class="account-menu-email" id="accountMenuEmail"></div><span class="role-badge" id="accountMenuRole"></span><button type="button" class="account-profile-link" id="accountProfileLink">Profilim</button><button type="button" class="session-logout" id="accountLogout">Çıkış yap</button>';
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
  menu.querySelector("#accountMenuName").textContent = getAccountDisplayName(session.user.email, fullName);
  menu.querySelector("#accountMenuEmail").textContent = session.user.email || "";
  const role = menu.querySelector("#accountMenuRole");
  role.textContent = roleLabel(profile.role);
  role.setAttribute("aria-label", `Kullanıcı rolü: ${role.textContent}`);

  const profileLink = menu.querySelector("#accountProfileLink");
  profileLink.addEventListener("click", () => {
    menu.open = false;
    window.dispatchEvent(new CustomEvent("mst:open-profile"));
  });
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
    .select("role")
    .eq("user_id", session.user.id)
    .maybeSingle();

  if (error || !profile || !normalizeRole(profile.role)) {
    await supabase.auth.signOut();
    showLogin(
      "Hesap rolünüz doğrulanamadı. Yönetici, Supabase studio_profiles tablosundaki kullanıcı kaydını kontrol etmelidir.",
      true
    );
    return false;
  }

  showApp(session, profile);
  return true;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  button.disabled = true;
  showMessage("Giriş ve kullanıcı yetkisi doğrulanıyor…");

  const email = document.getElementById("loginEmail").value.trim();
  const password = document.getElementById("loginPassword").value;
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error || !data.session) {
    button.disabled = false;
    showMessage("Giriş başarısız. E-posta ve şifrenizi kontrol edin.", true);
    return;
  }

  await authorizeSession(data.session);
  button.disabled = false;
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
