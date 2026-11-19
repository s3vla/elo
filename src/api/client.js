// Cliente HTTP central: toda requisição do app passa por aqui.
// Responsável por: montar a URL, aplicar timeout, converter JSON e
// transformar qualquer falha em um ApiError com mensagem amigável.
import Constants from 'expo-constants';
import { Platform } from 'react-native';

const API_PORT = 3000;
const TIMEOUT_MS = 8000;

// Descobre o IP do computador que está rodando o Expo (o mesmo que roda o
// json-server), assim o celular físico encontra a API sem configuração manual.
function resolveBaseUrl() {
  if (process.env.EXPO_PUBLIC_API_URL) return process.env.EXPO_PUBLIC_API_URL;
  const hostUri = Constants.expoConfig?.hostUri; // ex.: "192.168.0.12:8081"
  const host = hostUri ? hostUri.split(':')[0] : null;
  if (host) return `http://${host}:${API_PORT}`;
  if (Platform.OS === 'android') return `http://10.0.2.2:${API_PORT}`; // emulador Android
  return `http://localhost:${API_PORT}`;
}

export const BASE_URL = resolveBaseUrl();

export class ApiError extends Error {
  constructor(message, { status = null, kind = 'http' } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.kind = kind; // 'network' | 'timeout' | 'http'
  }
  get isConnectionError() {
    return this.kind === 'network' || this.kind === 'timeout';
  }
}

function messageForStatus(status) {
  if (status === 404) return 'Registro não encontrado.';
  if (status === 400 || status === 422) return 'Dados inválidos enviados ao servidor.';
  if (status >= 500) return 'O servidor encontrou um erro. Tente novamente.';
  return `Erro inesperado (${status}).`;
}

export async function request(method, path, body) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new ApiError('O servidor demorou para responder.', { kind: 'timeout' });
    }
    throw new ApiError('Sem conexão com o servidor. Verifique a rede.', { kind: 'network' });
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    throw new ApiError(messageForStatus(response.status), { status: response.status });
  }
  if (response.status === 204) return null;
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

export const http = {
  get: (path) => request('GET', path),
  post: (path, body) => request('POST', path, body),
  put: (path, body) => request('PUT', path, body),
  patch: (path, body) => request('PATCH', path, body),
  delete: (path) => request('DELETE', path),
};
