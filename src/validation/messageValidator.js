// O rádio LoRa transmite pacotes pequenos: cada mensagem tem no máximo 200 bytes.
export const MAX_MESSAGE_BYTES = 200;

export function byteLength(text) {
  // UTF-8: acentos ocupam 2 bytes, emojis 4.
  let bytes = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0);
    bytes += code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;
  }
  return bytes;
}

export function validateMessage(text) {
  const v = text.trim();
  if (!v) return 'Digite uma mensagem.';
  if (byteLength(v) > MAX_MESSAGE_BYTES) return `Limite de ${MAX_MESSAGE_BYTES} bytes do rádio.`;
  return null;
}

export function validateDisplayName(text) {
  const v = text.trim();
  if (v.length < 2) return 'Nome deve ter ao menos 2 caracteres.';
  if (v.length > 20) return 'Nome deve ter no máximo 20 caracteres.';
  return null;
}
