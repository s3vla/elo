// Endpoints do chat.
import { http } from './client';

export const messagesApi = {
  // GET
  list: (groupId) => http.get(`/messages?groupId=${groupId}&_sort=createdAt&_order=asc`),
  // POST — extra: { imageUri } para fotos anexadas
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
