// Gera server/db.json com dados de exemplo e horários relativos a "agora".
// Uso: npm run reset-db            -> recria sempre
//      node server/reset-db.js --if-missing -> só cria se ainda não existir
const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, 'db.json');
if (process.argv.includes('--if-missing') && fs.existsSync(file)) process.exit(0);

const now = Date.now();
const ago = (min) => new Date(now - min * 60 * 1000).toISOString();
const inDays = (d) => new Date(now + d * 86400000).toISOString().slice(0, 10);

const db = {
  groups: [
    {
      id: 1, name: 'Expedição Serra Azul', destination: 'Pico da Serra Azul',
      departureDate: inDays(3), maxMembers: 15, emergencyContact: '(51) 99876-5432',
      description: 'Subida pelo lado norte, acampamento no platô.',
      members: 12, lastActivity: ago(2), image: 'thumb1', inviteCode: 'serra-azul-a8k2x', lastReadAt: ago(7),
    },
    {
      id: 2, name: 'Trilha do Vale', destination: 'Vale do Itaimbezinho',
      departureDate: inDays(10), maxMembers: 10, emergencyContact: '(54) 99123-4567',
      description: '', members: 8, lastActivity: ago(15), image: 'thumb2', inviteCode: 'trilha-vale-p3m9q', lastReadAt: ago(20),
    },
    {
      id: 3, name: 'Acampamento Norte', destination: 'Lago Norte',
      departureDate: inDays(20), maxMembers: 8, emergencyContact: '(51) 98888-1111',
      description: 'Fim de semana de pesca.', members: 6, lastActivity: ago(60), image: 'thumb3', inviteCode: 'acamp-norte-z7y4w',
    },
    {
      id: 4, name: 'Reconhecimento', destination: 'Cânion Fortaleza',
      departureDate: inDays(30), maxMembers: 6, emergencyContact: '(51) 97777-2222',
      description: '', members: 4, lastActivity: ago(180), image: 'thumb4', inviteCode: 'reconhec-k2j8h',
    },
  ],
  messages: [
    { id: 1, groupId: 1, author: 'Carlos', mine: false, text: 'Pessoal, já avistamos o ponto de acampamento.', createdAt: ago(9) },
    { id: 2, groupId: 1, author: 'Giandro', mine: true, text: 'Beleza! Estamos chegando em 20 minutos.', createdAt: ago(6) },
    { id: 3, groupId: 1, author: 'Mariana', mine: false, text: 'Aqui o sinal está forte.', createdAt: ago(5) },
    { id: 4, groupId: 1, author: 'Giandro', mine: true, text: 'Vamos parar no mirante para o grupo se juntar.', createdAt: ago(4) },
    { id: 5, groupId: 1, author: 'Rafa', mine: false, text: '', type: 'position', lat: -29.6958, lng: -51.1262, accuracy: 8, createdAt: ago(3) },
    { id: 6, groupId: 2, author: 'Mariana', mine: false, text: 'Saímos às 6h do estacionamento.', createdAt: ago(15) },
  ],
  radios: [
    { id: 1, name: 'ELO-01', signal: 'forte', connected: true },
    { id: 2, name: 'ELO-02', signal: 'médio', connected: false },
    { id: 3, name: 'ELO-03', signal: 'fraco', connected: false },
  ],
  members: [
    { id: 1, groupId: 1, name: 'Giandro', isMe: true, updatedAt: ago(0.2), accuracy: 5, lat: -29.6941, lng: -51.1234 },
    { id: 2, groupId: 1, name: 'Mariana', isMe: false, updatedAt: ago(0.75), accuracy: 12, lat: -29.6950, lng: -51.1240 },
    { id: 3, groupId: 1, name: 'Carlos', isMe: false, updatedAt: ago(8), accuracy: 30, lat: -29.6990, lng: -51.1300 },
  ],
  profile: { name: 'Giandro', shareLocation: true, updateInterval: 60, theme: 'dark', quickMessages: ['OK, entendido.', 'Parado aqui.', 'Chegando.'] },
};

fs.writeFileSync(file, JSON.stringify(db, null, 2));
console.log('db.json gerado em', file);
