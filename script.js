// script.js
// --------------------------------------------
// Config
const MAXIMO_CARACTERES = 500;
let MODELO_ATUAL = "gemini-2.5-flash"; // modelos válidos: gemini-2.5-flash, gemini-2.5-pro

// Helpers de DOM
const $ = (id) => document.getElementById(id);
const textarea = $("pergunta");
const charCount = $("char-count");
const btnPerguntar = $("btn-perguntar");
const btnLimpar = $("btn-limpar");
const btnLimparResposta = $("btn-limpar-resposta");
const btnCopiar = $("btn-copiar");
const respostaContainer = $("container-resposta");
const respostaDiv = $("resposta");
const perguntaExibida = $("pergunta-exibida");
const feedbackCopiar = $("feedback-copiar");

// --------------------------------------------
// Persistência da API Key (somente protótipo)
// Para produção, use backend/Firebase AI Logic.
function getApiKey() {
  let key = localStorage.getItem("GEMINI_API_KEY");
  if (!key) {
    key = prompt("Cole sua Gemini API Key (https://ai.google.dev):");
    if (key) localStorage.setItem("GEMINI_API_KEY", key.trim());
  }
  return key?.trim();
}

// --------------------------------------------
// UI
function setLoading(loading) {
  btnPerguntar.disabled = loading;
  btnPerguntar.innerHTML = loading
    ? '<i class="fas fa-spinner fa-spin"></i> Carregando...'
    : '<i class="fas fa-paper-plane"></i> Perguntar';
}

function showAnswer(pergunta, texto) {
  perguntaExibida.textContent = pergunta || "";
  respostaDiv.textContent = texto || "";
  respostaContainer.style.display = "block";
  respostaContainer.scrollIntoView({ behavior: "smooth", block: "start" });
}

function showErrorUI(msg) {
  showAnswer(textarea.value.trim(), `❌ ${msg}`);
}

// --------------------------------------------
// Chamada ao Gemini (REST)
async function perguntarGemini(pergunta) {
  const apiKey = getApiKey();
  if (!apiKey) throw new Error("Sem API key. Gere em ai.google.dev e cole quando solicitado.");

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${MODELO_ATUAL}:generateContent`;
  const payload = {
    contents: [{ role: "user", parts: [{ text: pergunta }]}],
  };

  const resp = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey, // recomendado pela doc
    },
    body: JSON.stringify(payload),
  });

  const data = await resp.json().catch(() => ({}));

  if (!resp.ok) {
    const apiMsg = data?.error?.message || data?.error || resp.statusText;
    const mapa = {
      400: "Requisição inválida. Verifique o modelo e o corpo enviado.",
      401: "API key inválida ou ausente.",
      403: "Acesso negado. Verifique permissões/RLs.",
      429: "Limite de uso atingido. Tente novamente depois.",
      500: "Instabilidade no serviço. Tente mais tarde.",
    };
    throw new Error(`${mapa[resp.status] || "Erro na API"} (${resp.status}). Detalhe: ${apiMsg}`);
  }

  // parts podem vir em lista; juntamos tudo
  const texto =
    data?.candidates?.[0]?.content?.parts
      ?.map((p) => p.text)
      .filter(Boolean)
      .join("\n")
      || "Não recebi texto na resposta.";

  return texto;
}

// --------------------------------------------
// Eventos
textarea.addEventListener("input", () => {
  charCount.textContent = `${textarea.value.length}/${MAXIMO_CARACTERES}`;
});

textarea.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    btnPerguntar.click();
  }
});

btnPerguntar.addEventListener("click", async () => {
  const pergunta = textarea.value.trim();
  if (!pergunta) return alert("Digite uma pergunta!");
  setLoading(true);
  showAnswer(pergunta, "Gerando resposta...");
  try {
    const resposta = await perguntarGemini(pergunta);
    showAnswer(pergunta, resposta);
    // opcional: limpar textarea depois de enviar
    textarea.value = "";
    charCount.textContent = `0/${MAXIMO_CARACTERES}`;
  } catch (err) {
    console.error(err);
    showErrorUI(err.message || String(err));
  } finally {
    setLoading(false);
  }
});

btnLimpar.addEventListener("click", () => {
  textarea.value = "";
  charCount.textContent = `0/${MAXIMO_CARACTERES}`;
});

btnLimparResposta.addEventListener("click", () => {
  if (confirm("Tem certeza que deseja limpar a resposta e a pergunta?")) {
    respostaDiv.textContent = "";
    perguntaExibida.textContent = "";
    respostaContainer.style.display = "none";
    textarea.value = "";
    charCount.textContent = `0/${MAXIMO_CARACTERES}`;
  }
});

btnCopiar.addEventListener("click", async () => {
  try {
    const texto = respostaDiv.textContent;
    if (!texto) return alert("Não há resposta para copiar!");
    if (!navigator.clipboard) throw new Error("Clipboard API não disponível.");
    await navigator.clipboard.writeText(texto);
    feedbackCopiar.style.display = "inline";
    setTimeout(() => (feedbackCopiar.style.display = "none"), 2000);
  } catch (err) {
    console.error(err);
    alert("Erro ao copiar. O navegador bloqueou o acesso ao clipboard.");
  }
});

// Utilitário opcional: permita trocar o modelo via console
window.setGeminiModel = (novo) => {
  console.warn("Alterando modelo para:", novo);
  MODELO_ATUAL = novo;
};
