import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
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
  let bar = document.getElementById("sessionBar");
  if (!bar) {
    bar = document.createElement("div");
    bar.id = "sessionBar";
    bar.className = "session-bar";
    document.querySelector(".hero .wrap")?.appendChild(bar);
  }

  bar.replaceChildren();
  const identity = document.createElement("div");
  identity.className = "session-identity";

  const email = document.createElement("span");
  email.className = "session-email";
  email.textContent = session.user.email || "Oturum açık";

  const role = document.createElement("span");
  role.className = "role-badge";
  role.textContent = roleLabel(profile.role);
  role.setAttribute("aria-label", `Kullanıcı rolü: ${role.textContent}`);

  identity.append(email, role);

  const logout = document.createElement("button");
  logout.type = "button";
  logout.className = "session-logout";
  logout.textContent = "Çıkış yap";
  logout.addEventListener("click", async () => {
    logout.disabled = true;
    const { error } = await supabase.auth.signOut();
    if (error) {
      logout.disabled = false;
      window.alert("Çıkış yapılamadı. Lütfen tekrar deneyin.");
      return;
    }
    showLogin("Oturum kapatıldı.");
    form.reset();
  });
  bar.append(identity, logout);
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
