import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./supabase-config.js";

const statusNode = document.getElementById("supabaseStatus");
const detailNode = document.getElementById("supabaseStatusDetail");
const testButton = document.getElementById("testSupabase");

function showStatus(state, detail) {
  if (statusNode) {
    statusNode.textContent = state;
    statusNode.dataset.state = state === "Bağlantı başarılı" ? "success" : "pending";
  }
  if (detailNode) detailNode.textContent = detail;
}

async function testConnection() {
  if (!statusNode || !detailNode) return;

  testButton?.setAttribute("disabled", "disabled");
  showStatus("Kontrol ediliyor…", "Supabase Auth servisinin yanıtı bekleniyor.");

  try {
    const response = await fetch(`${SUPABASE_URL}/auth/v1/health`, {
      method: "GET",
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY }
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    showStatus("Bağlantı başarılı", "Supabase projesine ulaşıldı. Oturum ve veri erişimi ayrıca yapılandırılacaktır.");
  } catch (error) {
    showStatus("Bağlantı kurulamadı", `Kontrol başarısız: ${error.message}. URL ve Publishable Key bilgilerini kontrol edin.`);
  } finally {
    testButton?.removeAttribute("disabled");
  }
}

testButton?.addEventListener("click", testConnection);
testConnection();
