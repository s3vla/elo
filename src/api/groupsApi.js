// Endpoints de grupos e membros.
import { http, ApiError } from './client';

export const groupsApi = {
  // GET
  list: () => http.get('/groups?_sort=lastActivity&_order=desc'),
  getById: (id) => http.get(`/groups/${id}`),
  members: (groupId) => http.get(`/members?groupId=${groupId}`),
  // Última posição conhecida do usuário (neste grupo ou, se não houver, em qualquer um)
  async myPosition(groupId) {
    const inGroup = await http.get(`/members?groupId=${groupId}&isMe=true`);
    if (inGroup.length) return inGroup[0];
    const any = await http.get('/members?isMe=true&_sort=updatedAt&_order=desc');
    if (!any.length) throw new ApiError('Sua posição ainda não foi obtida pelo GPS.', { status: 404 });
    return any[0];
  },

  // POST
  create: (data) =>
    http.post('/groups', {
      ...data,
      members: 1,
      image: `thumb${1 + Math.floor(Math.random() * 4)}`,
      lastActivity: new Date().toISOString(),
      inviteCode: makeInviteCode(data.name),
    }),

  // Prévia do convite: mostra qual canal será adicionado antes de gravar no rádio
  async previewInvite(code) {
    const found = await http.get(`/groups?inviteCode=${encodeURIComponent(code)}`);
    return found[0] ?? null;
  },

  // GET + PATCH: procura o convite e incrementa os membros do grupo
  async joinByInvite(code) {
    const found = await http.get(`/groups?inviteCode=${encodeURIComponent(code)}`);
    if (!found.length) throw new ApiError('Convite não encontrado.', { status: 404 });
    const group = found[0];
    if (group.members >= group.maxMembers) throw new ApiError('Este grupo está lotado.', { status: 409 });
    return http.patch(`/groups/${group.id}`, {
      members: group.members + 1,
      lastActivity: new Date().toISOString(),
    });
  },

  // PATCH
  touch: (id) => http.patch(`/groups/${id}`, { lastActivity: new Date().toISOString() }),
  setPinned: (id, pinned) => http.patch(`/groups/${id}`, { pinned }),
  // Cursor de leitura local do grupo (para contar as não lidas)
  markRead: (id) => http.patch(`/groups/${id}`, { lastReadAt: new Date().toISOString() }),
  updateMember: (memberId, data) => http.patch(`/members/${memberId}`, data),

  // DELETE
  remove: (id) => http.delete(`/groups/${id}`),
};

function makeInviteCode(name) {
  const slug = name
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    .slice(0, 20);
  const suffix = Math.random().toString(36).slice(2, 7).padEnd(5, '0');
  return `${slug}-${suffix}`;
}
