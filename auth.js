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

function showApp(session) {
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
  const identity = document.createElement("span");
  identity.textContent = session.user.email || "Oturum açık";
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
    appShell.hidden = true;
    loginScreen.hidden = false;
    form.reset();
    showMessage("Oturum kapatıldı.");
  });
  bar.append(identity, logout);
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  button.disabled = true;
  showMessage("Giriş doğrulanıyor…");
  const email = document.getElementById("loginEmail").value.trim();
  const password = document.getElementById("loginPassword").value;
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  button.disabled = false;

  if (error) {
    showMessage("Giriş başarısız. E-posta ve şifrenizi kontrol edin.", true);
    return;
  }
  showMessage("Giriş başarılı.");
  showApp(data.session);
});

const { data: { session }, error } = await supabase.auth.getSession();
if (error) {
  showMessage("Oturum bilgisi alınamadı. Sayfayı yenileyip tekrar deneyin.", true);
} else if (session) {
  showApp(session);
}
supabase.auth.onAuthStateChange((_event, session) => {
  if (session) showApp(session);
});
