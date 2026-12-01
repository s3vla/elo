# ELO — Conecte seu grupo em qualquer lugar

Aplicativo **mobile** (React Native + Expo) para grupos de trilha e expedição se comunicarem
por rádio LoRa: lista de grupos, chat, criação/entrada em grupos por convite e
compartilhamento de localização. A comunicação com o "rádio" e o servidor é simulada
por uma **API REST** (json-server).

## Como rodar

Pré-requisitos: Node.js 20+ e o app **Expo Go** no celular (Android ou iOS),
na mesma rede Wi-Fi do computador.

```bash
npm install
npm run api        # terminal 1: API na porta 3000
npx expo start     # terminal 2: mostra o QR code
```

Escaneie o QR code (iPhone: app Câmera; Android: Expo Go). Se o QR code não
aparecer, no Expo Go use "Enter URL manually" com `exp://<IP-do-computador>:8081`.
O app descobre sozinho o IP do computador para acessar a API (`src/api/client.js`).

> O Expo Go precisa estar sem login ou logado na mesma conta do `npx expo login`.
> `npm run dev` roda os dois juntos, mas não mostra o QR code.

Outros comandos:

| Comando            | O que faz                                              |
|--------------------|--------------------------------------------------------|
| `npm run api`      | só a API (json-server com atraso de 700 ms)            |
| `npm start`        | só o Expo                                              |
| `npm run reset-db` | recria `server/db.json` com os dados de exemplo        |

> Se o Windows bloquear o acesso, libere a porta 3000 no Firewall
> (ou rode o Expo com `npx expo start --tunnel` e defina `EXPO_PUBLIC_API_URL`).

## Arquitetura

```
src/
├── app/                  # TELAS (Expo Router: cada arquivo é uma rota)
│   ├── _layout.js        # navegação em pilha + provedor de avisos (toast)
│   ├── index.js          # Boas-vindas
│   ├── grupos.js         # Lista de grupos (busca, filtro, excluir)
│   ├── novo-grupo.js     # Criar grupo (formulário) / Entrar por convite
│   ├── chat/[id].js      # Chat do grupo (mensagens prontas, SOS)
│   ├── membros/[id].js   # Equipe: posição e distância dos membros
│   ├── ajuda.js          # Como funciona (rádio, mensagens, SOS, status)
│   └── configuracoes.js  # Dispositivo (modo de tela, nome, rádios) / Grupo
├── api/                  # COMUNICAÇÃO com a API
│   ├── client.js         # fetch + timeout + ApiError com mensagens amigáveis
│   ├── groupsApi.js      # /groups e /members
│   ├── messagesApi.js    # /messages
│   └── deviceApi.js      # /profiles/:id (perfil deste aparelho) e /radios
├── validation/           # VALIDAÇÃO (funções puras, sem interface)
│   ├── groupValidator.js
│   ├── inviteValidator.js
│   └── messageValidator.js
├── components/           # componentes visuais reutilizáveis
├── theme/                # cores, raios e imagens do Figma
└── utils/                # formatação, máscaras, diálogo de confirmação
server/
└── reset-db.js           # gera o banco de exemplo do json-server
```

A tela nunca chama `fetch` diretamente: ela chama `groupsApi.create(...)`, que usa o
`client.js`. Assim, se a API mudar, só a pasta `api/` é alterada.

## Identidade visual: "instrumento de campo"

O ELO funciona por rádio, sem internet. Por isso a interface foi desenhada como um
equipamento de expedição (GPS, rádio portátil, mapa topográfico), mantendo a base do
Figma: fundo escuro, laranja `#FF5A1F` e fotos de montanha.

- **Tipografia:** Barlow Condensed (títulos, lembra placa de trilha), IBM Plex Sans
  (textos) e IBM Plex Mono (dados: coordenadas, sinal, horários).
- **Dados reais como decoração:** sinal em dBm, frequência 915 MHz, dias até a saída,
  distância e direção de cada membro (fórmula de Haversine em `src/utils/field.js`).
- **Curvas de nível** geradas por algoritmo (marching squares) como textura de fundo.
- **Detalhes de rádio:** avisos "TX OK / TX FALHOU", medidor de pacote de 200 bytes,
  mensagens com coordenadas viram cartão de posição, vibração (haptics) nas ações.

Referências: Gaia GPS, Garmin inReach, Arc'teryx e painéis da Teenage Engineering.

## Vários aparelhos no mesmo servidor

O servidor simula a rede de rádio para a turma toda. Cada celular ou navegador ganha um
código próprio (guardado no aparelho) e um perfil em `/profiles/:código`, com nome, tema,
rádio pareado, grupos em que está, fixados e mensagens lidas.

- A mensagem leva o código de quem enviou: as suas ficam à direita e as dos outros à esquerda.
- No primeiro acesso, a tela de boas-vindas pergunta o nome e o aparelho entra nos grupos que já existem.
  Grupos criados depois chegam pelo convite.
- "Remover" tira o grupo só deste aparelho. Quando o último aparelho sai, o grupo é apagado do servidor.
- O chat busca mensagens novas a cada 3 s e a lista de grupos a cada 5 s.

## Requisitos do trabalho

| Requisito | Onde está |
|---|---|
| **3+ telas com navegação** | Boas-vindas → Grupos → Chat / Novo grupo / Ajustes, mais Equipe e Como funciona (7 telas, Expo Router) |
| **3+ interações** | Busca de grupos · filtro Todos/Ativos/Silêncio · excluir com confirmação (segurar o grupo ou menu ⋮ do chat) · selecionar/conectar rádio · alternar compartilhamento de localização · escolher intervalo · reenviar mensagem que falhou · mensagens prontas e a própria posição no chat · SOS (segurar 1 s) · convite com QR code · colar convite · fixar grupo · puxar para atualizar |
| **Formulário com 5+ campos** | "Criar grupo": nome, destino, data de saída, máx. membros, contato de emergência, descrição (6 campos) |
| **Obrigatórios + 2 regras extras** | Nome 3–30 caracteres · data DD/MM/AAAA válida, não no passado e em até 1 ano · membros inteiro entre 2 e 50 · telefone com 10–11 dígitos · descrição até 200. Erros aparecem em vermelho abaixo do campo |
| **3+ operações HTTP** | `GET` (grupos, mensagens, rádios, membros, perfil, minha posição) · `POST` (criar grupo, enviar mensagem ou posição, perfil do aparelho no 1º acesso) · `PATCH` (perfil, entrar em grupo, membro, fixar, marcar como lido) · `PUT` (parear/desparear rádio: substitui o perfil) · `DELETE` (apagar o grupo quando o último aparelho sai) |
| **Carregando / sucesso / erro** | Indicadores de carregamento nas listas e botões · toast verde de sucesso · toast vermelho e telas de erro |
| **Falha de comunicação** | Desligue a API (Ctrl+C no `npm run api`): a lista mostra "Falha de comunicação" com **Tentar novamente**; no chat, a mensagem fica vermelha e pode ser reenviada com um toque quando a API voltar |
| **Separação de responsabilidades** | `app/` (interface) · `validation/` (regras) · `api/` (HTTP) |

## Roteiro sugerido para a demonstração (10 min)

1. Boas-vindas → Grupos: mostrar busca e filtro.
2. **+ Novo grupo**: tentar criar vazio (erros), corrigir campos, criar (POST) → aparece na lista.
3. Aba **Entrar**: convite `SERRA-AZUL-123` (inválido) e depois `https://meshtastic.org/e/#serra-azul-a8k2x`.
4. Abrir o chat, enviar mensagem (POST) e ver "Enviando" → "Enviado à rede"; mostrar o medidor
   de 200 bytes. Tocar em "Posição" (vira cartão de coordenadas). No menu "…", abrir
   "Convite do grupo" (QR code). Tocar em "pessoas vistas" abre a Equipe com posição e distância.
   Fotos não são enviadas: o rádio LoRa só leva texto e posição.
5. **Desligar a API**, enviar mensagem → falha → religar → tocar para reenviar.
6. Ajustes: rádio em primeiro lugar, trocar de rádio (PUT), desconectar → "Criar grupo" vira "Conectar rádio".
   Em "Versões de firmware", consultar a API pública de releases do GitHub (REST externo; sem internet
   mostra a última consulta).
7. ⋮ ou segurar um grupo → "Remover" (DELETE na API de demonstração; no rádio, o canal só sai deste aparelho).
