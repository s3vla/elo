// Endpoints do chat.
import { http } from './client';

export const messagesApi = {
  // GET
  list: (groupId) => http.get(`/messages?groupId=${groupId}&_sort=createdAt&_order=asc`),
  // POST
  send: (groupId, author, text) =>
    http.post('/messages', {
      groupId: Number(groupId),
      author,
      mine: true,
      text,
      createdAt: new Date().toISOString(),
    }),
};
