// Convite do grupo no formato de Channel URL do Meshtastic (RF-09 da especificação
// do backend): https://meshtastic.org/e/#<dados do canal>. Com o rádio real, o
// fragmento vem do codec ChannelUrl do SDK; na API de demonstração ele carrega o
// código do grupo. O app nunca abre essa URL na internet: ela só é lida no aparelho.
export const INVITE_PREFIX = 'https://meshtastic.org/e/#';

export const inviteLink = (code) => `${INVITE_PREFIX}${code}`;
