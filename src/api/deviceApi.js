// Endpoints do dispositivo: perfil deste aparelho e rádios LoRa.
// Cada aparelho tem o próprio perfil em /profiles/:deviceId (nome, tema, rádio
// pareado, grupos em que está, fixados e cursores de leitura).
import { http } from './client';
import { deviceId } from './identity';

const DEFAULT_QUICK = ['OK, entendido.', 'Parado aqui.', 'Chegando.'];

let current = null; // último perfil lido ou gravado
let loading = null; // evita criar o perfil duas vezes quando várias telas pedem ao mesmo tempo

function randomName() {
  return `Trilheiro ${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

async function fetchOrCreate() {
  const id = deviceId();
  // Filtro em vez de /profiles/:id: aparelho novo recebe lista vazia, sem erro 404 no console
  const found = await http.get(`/profiles?id=${encodeURIComponent(id)}`);
  if (found.length) return found[0];
  // Primeiro acesso deste aparelho: entra nos grupos que já existem e pareia com o primeiro rádio
  const [groups, radios] = await Promise.all([http.get('/groups'), http.get('/radios')]);
  return http.post('/profiles', {
    id,
    name: randomName(),
    named: false, // ainda não escolheu o nome (a tela de boas-vindas pergunta)
    shareLocation: true,
    updateInterval: 60,
    theme: 'dark',
    quickMessages: DEFAULT_QUICK,
    radioId: radios[0]?.id ?? null,
    groups: groups.map((g) => g.id),
    pinned: [],
    readAt: {},
  });
}

export const deviceApi = {
  // GET (cria o perfil deste aparelho no primeiro acesso)
  async profile() {
    if (!loading) loading = fetchOrCreate().finally(() => { loading = null; });
    current = await loading;
    return current;
  },
  async radios() {
    const [list, p] = await Promise.all([http.get('/radios'), deviceApi.profile()]);
    return list.map((r) => ({ ...r, connected: r.id === p.radioId }));
  },
  async connectedRadio() {
    const p = await deviceApi.profile();
    if (!p.radioId) return null;
    try {
      const r = await http.get(`/radios/${p.radioId}`);
      return { ...r, connected: true };
    } catch (e) {
      if (e.status === 404) return null;
      throw e;
    }
  },

  // PATCH: muda só os campos enviados do perfil deste aparelho
  async updateProfile(data) {
    current = await http.patch(`/profiles/${deviceId()}`, data);
    return current;
  },

  // PUT: substitui o perfil inteiro com o novo rádio pareado
  async setRadioConnected(radio, connected) {
    const p = await deviceApi.profile();
    current = await http.put(`/profiles/${p.id}`, { ...p, radioId: connected ? radio.id : null });
    return current;
  },

  // Pareia com um rádio (só um por vez: o anterior sai automaticamente)
  connectRadio: (radio) => deviceApi.setRadioConnected(radio, true),
};
