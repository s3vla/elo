// Endpoints do chat.
import { http } from './client';

export const messagesApi = {
  // GET
  list: (groupId) => http.get(`/messages?groupId=${groupId}&_sort=createdAt&_order=asc`),
  // Todas as mensagens: a lista de grupos conta não lidas e pessoas vistas
  all: () => http.get('/messages'),
  // POST de texto. Posição vai como evento próprio (type: 'position', lat, lng, accuracy),
  // nunca como texto com coordenadas (RF-17). O rádio não transporta mídia na versão inicial.
  send: (groupId, author, text, extra = {}) =>
    http.post('/messages', {
      groupId: Number(groupId),
      author,
      mine: true,
      text,
      ...extra,
      createdAt: new Date().toISOString(),
    }),
};
