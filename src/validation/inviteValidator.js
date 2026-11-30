// Convites têm o formato elo://convite/<nome-do-grupo>-<5 caracteres>
// Ex.: elo://convite/serra-azul-a8k2x

const INVITE_REGEX = /^elo:\/\/convite\/([a-z0-9]+(?:-[a-z0-9]+)*-[a-z0-9]{5})$/;

export function validateInvite(text) {
  const v = (text ?? '').trim();
  if (!v) return { error: 'Cole o convite do grupo.' };
  const m = INVITE_REGEX.exec(v);
  if (!m) return { error: 'Convite inválido. Confira o formato abaixo.' };
  return { code: m[1] };
}
