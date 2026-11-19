// Endpoints do dispositivo: perfil do usuário e rádios LoRa.
import { http } from './client';

export const deviceApi = {
  // GET
  profile: () => http.get('/profile'),
  radios: () => http.get('/radios'),
  async connectedRadio() {
    const list = await http.get('/radios?connected=true');
    return list[0] ?? null;
  },

  // PATCH
  updateProfile: (data) => http.patch('/profile', data),

  // PUT: substitui o registro do rádio inteiro com o novo estado
  setRadioConnected: (radio, connected) => http.put(`/radios/${radio.id}`, { ...radio, connected }),

  // Conecta um rádio e desconecta o anterior (só um conectado por vez)
  async connectRadio(radio, current) {
    if (current && current.id !== radio.id) await deviceApi.setRadioConnected(current, false);
    return deviceApi.setRadioConnected(radio, true);
  },
};
