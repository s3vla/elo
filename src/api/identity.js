// Identidade deste aparelho. Cada celular/navegador tem um código próprio,
// guardado localmente: é com ele que o app sabe quais mensagens são "minhas"
// e qual perfil do servidor é o deste aparelho (vários usuários no mesmo servidor).
const KEY = 'elo.deviceId';
let cached = null;

function generate() {
  const rand = Math.random().toString(36).slice(2, 10);
  return `d-${rand}${Date.now().toString(36).slice(-4)}`;
}

export function deviceId() {
  if (cached) return cached;
  try { cached = globalThis.localStorage?.getItem(KEY) ?? null; } catch { cached = null; }
  if (!cached) {
    cached = generate();
    // Sem armazenamento (app nativo sem storage, aba privada): vale só nesta sessão
    try { globalThis.localStorage?.setItem(KEY, cached); } catch { /* ignora */ }
  }
  return cached;
}
