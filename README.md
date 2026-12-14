# OrçaVoz (MVP)

Prestador de serviço fala o orçamento, confere os itens e envia um PDF com QR Code Pix e Pix copia e cola pelo WhatsApp.

- 100% estático: sem servidor, sem conta, sem chave de API. Dados ficam no localStorage do aparelho.
- Voz: Web Speech API (pt-BR). Funciona no Chrome (Android e desktop). No iPhone, usar o ditado do teclado.
- Interpretação do texto: parser por regras em `core.js` (valores em número ou por extenso, "cada", "conto", centavos, cliente, prazo).
- PDF: jsPDF. QR: qrcode-generator (desenhado vetorialmente no PDF). Pix: BR Code EMV com CRC16 validado.

## Rodar
Abra `index.html` no navegador, ou sirva a pasta: `npx serve .` (microfone exige https ou localhost).

## Deploy
Qualquer hospedagem estática (GitHub Pages, Vercel, Netlify, Cloudflare Pages): basta subir a pasta.

## Próximos passos
1. Enviar áudio do WhatsApp (arquivo .ogg) e transcrever com Whisper/LLM no servidor.
2. Usar LLM para estruturar itens quando o parser falhar.
3. Bot no WhatsApp (Cloud API) para receber o áudio e devolver o PDF direto na conversa.
