// OrçaVoz core: transcript parser + Pix BR Code. Works in browser and Node.
(function (root) {
  const UNITS = { zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9,
    dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19,
    vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90,
    cem: 100, cento: 100, duzentos: 200, duzentas: 200, trezentos: 300, trezentas: 300, quatrocentos: 400, quatrocentas: 400,
    quinhentos: 500, quinhentas: 500, seiscentos: 600, seiscentas: 600, setecentos: 700, setecentas: 700,
    oitocentos: 800, oitocentas: 800, novecentos: 900, novecentas: 900 };

  function strip(s) { return s.normalize('NFD').replace(/[̀-ͯ]/g, ''); }

  // "mil e duzentos e cinquenta" -> "1250". Leaves other words alone.
  function wordsToDigits(text) {
    const tokens = text.split(/(\s+)/);
    const out = [];
    let i = 0;
    while (i < tokens.length) {
      const w = strip(tokens[i].toLowerCase());
      if (UNITS[w] !== undefined || w === 'mil') {
        let total = 0, cur = 0, j = i, lastNum = i, any = false;
        while (j < tokens.length) {
          const t = strip(tokens[j].toLowerCase());
          if (/^\s+$/.test(tokens[j])) { j++; continue; }
          if (UNITS[t] !== undefined) { cur += UNITS[t]; lastNum = j; any = true; j++; continue; }
          if (t === 'mil') { total += (cur || 1) * 1000; cur = 0; lastNum = j; any = true; j++; continue; }
          if (t === 'e' && any) {
            // only continue if next non-space token is a number word
            let k = j + 1; while (k < tokens.length && /^\s+$/.test(tokens[k])) k++;
            const n = k < tokens.length ? strip(tokens[k].toLowerCase()) : '';
            if (UNITS[n] !== undefined || n === 'mil') { j = k; continue; }
          }
          break;
        }
        const value = total + cur;
        // "um/uma" alone is usually an article ("uma tomada"), keep as word
        if (lastNum === i && (w === 'um' || w === 'uma')) { out.push(tokens[i]); i++; continue; }
        out.push(String(value));
        i = lastNum + 1;
        continue;
      }
      out.push(tokens[i]);
      i++;
    }
    return out.join('');
  }

  function parseMoney(s) {
    s = s.trim();
    if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s)) return parseFloat(s.replace(/\./g, '').replace(',', '.'));
    if (/^\d+,\d{1,2}$/.test(s)) return parseFloat(s.replace(',', '.'));
    if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(s)) return parseFloat(s.replace(/,/g, ''));
    return parseFloat(s);
  }

  const FILLER = /^(e|mais|tambem|tb|o|a|os|as|um|uma|de|do|da|pra|para|por|fica|ficou|custa|vai ser|vai ficar|sai|sai por|cobro|cobrar|valor|preco|no valor de|que|entao|ai|ah|e o|e a)\s+/i;
  const TRAIL = /\s+(por|de|a|fica|ficou|custa|vai ser|vai ficar|sai|sai por|sai a|cobro|no valor de|e|que|valor|preco|em)$/i;

  function cleanDesc(d) {
    d = d.replace(/[\s,.;:!?-]+$/g, '').replace(/^[\s,.;:!?-]+/g, '').trim();
    let prev;
    do { prev = d; d = d.replace(FILLER, '').replace(TRAIL, '').trim(); } while (d !== prev);
    if (!d) return '';
    return d.charAt(0).toUpperCase() + d.slice(1);
  }

  // Returns { items: [{desc, qty, unit}], cliente, prazo }
  function parseTranscript(raw) {
    let text = ' ' + wordsToDigits(raw.replace(/\n/g, '. ')) + ' ';
    text = text.replace(/(\d)\s*conto\b|(\d)\s*contos\b|(\d)\s*pila\b/gi, (m, a, b, c) => (a || b || c) + ' reais');
    const priceRe = /(R\$\s*(\d[\d.,]*\d|\d)(\s*(reais|real))?|(\d[\d.,]*\d|\d)\s*(reais|real)\b)(\s*(e|com)\s*(\d{1,2})\s*centavos)?(\s*(cada|a unidade|cada um|cada uma|por unidade))?/gi;
    const items = [];
    let last = 0, m;
    // remove client sentence from item text
    let cliente = '';
    const cm = raw.match(/\b(?:[Cc]liente|[Pp]ara o|[Pp]ara a|[Pp]ro|[Pp]ra)\s+(?:senhor|senhora|seu|dona|sr\.?|sra\.?)?\s*([A-ZÁÉÍÓÚÂÊÔÃÕÇ][\wáéíóúâêôãõç]+(?:\s+[A-ZÁÉÍÓÚÂÊÔÃÕÇ][\wáéíóúâêôãõç]+)?)/);
    if (cm) cliente = cm[1];
    while ((m = priceRe.exec(text)) !== null) {
      let numStr = m[2] || m[5];
      let value = parseMoney(numStr);
      if (m[9]) value += parseInt(m[9], 10) / 100;
      let desc = text.slice(last, m.index);
      // keep only the last clause before the price
      const parts = desc.split(/[.;!?]|,(?!\d)/);
      desc = parts[parts.length - 1].trim() || (parts.length > 1 ? parts[parts.length - 2] : '');
      let qty = 1;
      const each = !!m[10];
      const qm = desc.match(/(^|\s)(\d+)\s+/);
      if (each && qm) { qty = parseInt(qm[2], 10); desc = desc.replace(qm[0], qm[1]); }
      desc = cleanDesc(desc);
      if (cliente) desc = desc.replace(new RegExp('.*\\b' + cliente + '\\b\\s*', 'i'), '');
      desc = cleanDesc(desc) || 'Serviço';
      if (!isNaN(value) && value > 0) items.push({ desc, qty, unit: Math.round(value * 100) / 100 });
      last = m.index + m[0].length;
    }
    let prazo = '';
    const pm = text.match(/(\d+)\s*(dias?|horas?|semanas?)/i);
    if (pm && !/reais/.test(pm[0])) prazo = pm[1] + ' ' + pm[2];
    return { items, cliente, prazo };
  }

  // ---------- Pix BR Code (EMV QRCPS-MPM) ----------
  function tlv(id, value) { return id + String(value.length).padStart(2, '0') + value; }
  function crc16(str) {
    let crc = 0xFFFF;
    for (let i = 0; i < str.length; i++) {
      crc ^= str.charCodeAt(i) << 8;
      for (let j = 0; j < 8; j++) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF;
    }
    return crc.toString(16).toUpperCase().padStart(4, '0');
  }
  function pixSafe(s, max) { return strip(s || '').replace(/[^A-Za-z0-9 .\-]/g, '').trim().slice(0, max).toUpperCase(); }
  function normalizeKey(key) {
    key = (key || '').trim();
    if (key.includes('@')) return key.toLowerCase();
    const digits = key.replace(/\D/g, '');
    if (/^\+/.test(key)) return '+' + digits;
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(key)) return key.toLowerCase();
    if (digits.length === 11 && /[.\-]/.test(key) && /\d{3}\.\d{3}\.\d{3}-\d{2}/.test(key)) return digits; // CPF formatted
    if (digits.length === 14) return digits; // CNPJ
    if ((digits.length === 10 || digits.length === 11) && /[()\s]/.test(key)) return '+55' + digits; // phone formatted
    return digits.length === key.replace(/[\s.\-\/()]/g, '').length ? digits : key;
  }
  function pixPayload({ key, name, city, amount, txid }) {
    const mai = tlv('00', 'br.gov.bcb.pix') + tlv('01', normalizeKey(key));
    let p = tlv('00', '01') + tlv('26', mai) + tlv('52', '0000') + tlv('53', '986');
    if (amount && amount > 0) p += tlv('54', amount.toFixed(2));
    p += tlv('58', 'BR') + tlv('59', pixSafe(name, 25) || 'RECEBEDOR') + tlv('60', pixSafe(city, 15) || 'BRASIL');
    p += tlv('62', tlv('05', (txid || '***').replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***'));
    p += '6304';
    return p + crc16(p);
  }

  const api = { parseTranscript, wordsToDigits, pixPayload, crc16, normalizeKey };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.OrcaCore = api;
})(this);
