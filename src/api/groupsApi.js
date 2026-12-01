// Endpoints de grupos e membros.
// O grupo (canal) é compartilhado entre todos; o que é de cada aparelho
// (estar no grupo, fixado, lido até quando) fica no perfil do aparelho.
import { http, ApiError } from './client';
import { deviceApi } from './deviceApi';
import { deviceId } from './identity';

const without = (list, id) => (list ?? []).filter((x) => x !== id);
const withId = (list, id) => [...without(list, id), id];

// Posição simulada perto do ponto de encontro (a versão web não tem GPS do rádio)
const BASE = { lat: -29.6941, lng: -51.1234 };
const jitter = () => (Math.random() - 0.5) * 0.006; // ~300 m

export const groupsApi = {
  // GET: só os grupos em que este aparelho está, com fixado e cursor de leitura dele
  async list() {
    const [all, p] = await Promise.all([http.get('/groups?_sort=lastActivity&_order=desc'), deviceApi.profile()]);
    const joined = new Set(p.groups ?? []);
    return all
      .filter((g) => joined.has(g.id))
      .map((g) => ({ ...g, pinned: (p.pinned ?? []).includes(g.id), lastReadAt: p.readAt?.[g.id] ?? null }));
  },
  getById: (id) => http.get(`/groups/${id}`),
  members: async (groupId) =>
    (await http.get(`/members?groupId=${groupId}`)).map((m) => ({ ...m, isMe: !!m.deviceId && m.deviceId === deviceId() })),

  // Última posição deste aparelho (neste grupo ou, se não houver, em qualquer um).
  // Sem nenhuma ainda, registra uma posição inicial no grupo (POST /members).
  async myPosition(groupId) {
    const me = deviceId();
    const inGroup = await http.get(`/members?groupId=${groupId}&deviceId=${me}`);
    if (inGroup.length) return { ...inGroup[0], isMe: true };
    const any = await http.get(`/members?deviceId=${me}&_sort=updatedAt&_order=desc`);
    const p = await deviceApi.profile();
    const from = any[0] ?? { lat: BASE.lat + jitter(), lng: BASE.lng + jitter() };
    const created = await http.post('/members', {
      groupId: Number(groupId), name: p.name, deviceId: me,
      lat: from.lat, lng: from.lng, accuracy: 6, updatedAt: new Date().toISOString(),
    });
    return { ...created, isMe: true };
  },

  // POST: cria o canal e já coloca este aparelho nele
  async create(data) {
    const group = await http.post('/groups', {
      ...data,
      members: 1,
      image: `thumb${1 + Math.floor(Math.random() * 4)}`,
      lastActivity: new Date().toISOString(),
      inviteCode: makeInviteCode(data.name),
    });
    const p = await deviceApi.profile();
    await deviceApi.updateProfile({ groups: withId(p.groups, group.id) });
    return group;
  },

  // Prévia do convite: mostra qual canal será adicionado antes de gravar no rádio
  async previewInvite(code) {
    const found = await http.get(`/groups?inviteCode=${encodeURIComponent(code)}`);
    if (!found[0]) return null;
    const p = await deviceApi.profile();
    return { ...found[0], alreadyMember: (p.groups ?? []).includes(found[0].id) };
  },

  // GET + PATCH: procura o convite, soma uma pessoa e coloca o grupo neste aparelho.
  // Se já estiver no grupo, não soma de novo: devolve o grupo marcado como alreadyMember.
  async joinByInvite(code) {
    const found = await http.get(`/groups?inviteCode=${encodeURIComponent(code)}`);
    if (!found.length) throw new ApiError('Convite não encontrado.', { status: 404 });
    const group = found[0];
    const p = await deviceApi.profile();
    if ((p.groups ?? []).includes(group.id)) return { ...group, alreadyMember: true };
    if (group.members >= group.maxMembers) throw new ApiError('Este grupo está lotado.', { status: 409 });
    const updated = await http.patch(`/groups/${group.id}`, {
      members: group.members + 1,
      lastActivity: new Date().toISOString(),
    });
    await deviceApi.updateProfile({ groups: withId(p.groups, group.id) });
    return updated;
  },

  // PATCH
  touch: (id) => http.patch(`/groups/${id}`, { lastActivity: new Date().toISOString() }),
  async setPinned(id, pinned) {
    const p = await deviceApi.profile();
    return deviceApi.updateProfile({ pinned: pinned ? withId(p.pinned, id) : without(p.pinned, id) });
  },
  // Cursor de leitura deste aparelho (para contar as não lidas)
  async markRead(id) {
    const p = await deviceApi.profile();
    return deviceApi.updateProfile({ readAt: { ...(p.readAt ?? {}), [id]: new Date().toISOString() } });
  },
  updateMember: (memberId, data) => http.patch(`/members/${memberId}`, data),

  // Remover: o grupo sai deste aparelho. Se mais ninguém estiver nele, DELETE no servidor.
  async remove(id) {
    const p = await deviceApi.profile();
    await deviceApi.updateProfile({ groups: without(p.groups, id), pinned: without(p.pinned, id) });
    const profiles = await http.get('/profiles');
    const stillUsed = profiles.some((o) => o.id !== p.id && (o.groups ?? []).includes(id));
    if (!stillUsed) await http.delete(`/groups/${id}`);
  },
};

function makeInviteCode(name) {
  const slug = name
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    .slice(0, 20);
  const suffix = Math.random().toString(36).slice(2, 7).padEnd(5, '0');
  return `${slug}-${suffix}`;
}
