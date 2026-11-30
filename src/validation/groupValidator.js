// Regras do formulário "Criar grupo". Funções puras: recebem os valores e
// devolvem um objeto { campo: 'mensagem de erro' }. Sem erros => objeto vazio.

export const GROUP_LIMITS = {
  nameMin: 3,
  nameMax: 30,
  destinationMax: 60,
  membersMin: 2,
  membersMax: 50,
  descriptionMax: 200,
  maxDaysAhead: 365,
};

export const emptyGroupForm = {
  name: '',
  destination: '',
  departureDate: '', // DD/MM/AAAA
  maxMembers: '8', // valor inicial comum; ajusta com - / +
  emergencyContact: '', // (51) 99999-9999
  description: '',
};

// "25/12/2026" -> Date (ou null se a data não existir no calendário)
export function parseBrDate(text) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  if (!m) return null;
  const [, d, mo, y] = m.map(Number);
  const date = new Date(y, mo - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return null;
  return date;
}

export const onlyDigits = (s) => s.replace(/\D/g, '');

export function validateField(field, values) {
  const v = (values[field] ?? '').trim();
  const L = GROUP_LIMITS;

  switch (field) {
    case 'name':
      if (!v) return 'Informe o nome do grupo.';
      if (v.length < L.nameMin) return `Mínimo de ${L.nameMin} caracteres.`;
      if (v.length > L.nameMax) return `Máximo de ${L.nameMax} caracteres.`;
      return null;

    case 'destination':
      if (!v) return 'Informe o destino ou trilha.';
      if (v.length > L.destinationMax) return `Máximo de ${L.destinationMax} caracteres.`;
      return null;

    case 'departureDate': {
      if (!v) return 'Informe a data de saída.';
      const date = parseBrDate(v);
      if (!date) return 'Use o formato DD/MM/AAAA com uma data válida.';
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (date < today) return 'A data não pode estar no passado.';
      const limit = new Date(today);
      limit.setDate(limit.getDate() + L.maxDaysAhead);
      if (date > limit) return 'A data deve ser em até 1 ano.';
      return null;
    }

    case 'maxMembers': {
      if (!v) return `Informe as vagas (${L.membersMin} a ${L.membersMax}).`;
      if (!/^\d+$/.test(v)) return 'Use apenas números inteiros.';
      const n = Number(v);
      if (n < L.membersMin || n > L.membersMax) return `As vagas vão de ${L.membersMin} a ${L.membersMax}.`;
      return null;
    }

    case 'emergencyContact': {
      if (!v) return 'Informe um telefone de emergência.';
      const digits = onlyDigits(v);
      if (digits.length !== 10 && digits.length !== 11) return 'Telefone inválido. Ex.: (51) 99999-9999';
      return null;
    }

    case 'description':
      if (v.length > L.descriptionMax) return `Máximo de ${L.descriptionMax} caracteres.`;
      return null;

    default:
      return null;
  }
}

export function validateGroup(values) {
  const errors = {};
  for (const field of Object.keys(emptyGroupForm)) {
    const msg = validateField(field, values);
    if (msg) errors[field] = msg;
  }
  return errors;
}

// Converte os valores do formulário para o formato salvo na API
export function toGroupPayload(values) {
  const date = parseBrDate(values.departureDate.trim());
  const pad = (n) => String(n).padStart(2, '0');
  return {
    name: values.name.trim(),
    destination: values.destination.trim(),
    departureDate: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    maxMembers: Number(values.maxMembers),
    emergencyContact: values.emergencyContact.trim(),
    description: values.description.trim(),
  };
}
