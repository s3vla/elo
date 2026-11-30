// Convite = Channel URL do Meshtastic: https://meshtastic.org/e/#<canal>
// Ex.: https://meshtastic.org/e/#serra-azul-a8k2x
// Aceita também o formato antigo elo://convite/<código> de convites já enviados.
// A validação é só no aparelho: o convite funciona sem internet.
const CODE = '([a-z0-9]+(?:-[a-z0-9]+)*-[a-z0-9]{5})';
const INVITE_REGEX = new RegExp(`^(?:https:\/\/meshtastic\.org\/e\/#|elo:\/\/convite\/)${CODE}$`, 'i');

export function validateInvite(text) {
  const v = (text ?? '').trim();
  if (!v) return { error: 'Cole o convite do grupo.' };
  const m = INVITE_REGEX.exec(v);
  if (!m) return { error: 'Convite inválido. Confira o formato abaixo.' };
  return { code: m[1].toLowerCase() };
}
