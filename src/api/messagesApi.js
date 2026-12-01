// Endpoints do chat.
import { http } from './client';
import { deviceId } from './identity';

// "Minha" = enviada por este aparelho. O servidor não guarda esse campo:
// cada aparelho decide comparando o código de quem enviou.
const withMine = (m) => ({ ...m, mine: !!m.deviceId && m.deviceId === deviceId() });

export const messagesApi = {
  // GET
  list: async (groupId) => (await http.get(`/messages?groupId=${groupId}&_sort=createdAt&_order=asc`)).map(withMine),
  // Todas as mensagens: a lista de grupos conta não lidas e pessoas vistas
  all: async () => (await http.get('/messages')).map(withMine),
  // POST de texto. Posição vai como evento próprio (type: 'position', lat, lng, accuracy),
  // nunca como texto com coordenadas (RF-17). O rádio não transporta mídia na versão inicial.
  send: async (groupId, author, text, extra = {}) =>
    withMine(await http.post('/messages', {
      groupId: Number(groupId),
      author,
      deviceId: deviceId(),
      text,
      ...extra,
      createdAt: new Date().toISOString(),
    })),
};
