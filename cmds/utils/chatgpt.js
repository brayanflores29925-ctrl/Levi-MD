/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import fetch from 'node-fetch';
import FormData from 'form-data';
import { sendAiResponse } from '../../src/lib/aiFormatter.js';

// Memoria por chat: { chatId: [ {role:'user'|'model', text:string} ] }
const memoria = {};
const MEM_MAX = 10;
const URL_GEMINI = (key, model) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`;

async function subirLitterbox(buffer, mime) {
  const ext = (mime || 'image/jpeg').split('/')[1]?.split(';')[0] || 'jpg';
  const filename = `shin_${Date.now()}.${ext}`;
  for (const t of ['1h', '12h', '24h', '72h']) {
    try {
      const form = new FormData();
      form.append('reqtype', 'fileupload');
      form.append('time', t);
      form.append('fileToUpload', buffer, { filename, contentType: mime || 'image/jpeg' });
      const res = await fetch('https://litterbox.catbox.moe/resources/internals/api.php', {
        method: 'POST',
        body: form,
      });
      const text = await res.text();
      if (text.startsWith('https://')) return text;
    } catch (_) {}
  }
  return null;
}

async function geminiPedir(key, model, contents, sysPrompt) {
  const safetySettings = [
    { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
    { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
    { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
    { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
  ];
  const arr = [];
  if (sysPrompt) {
    arr.push({ role: 'user', parts: [{ text: sysPrompt }] });
    arr.push({ role: 'model', parts: [{ text: 'Entendido. Seguiré esas instrucciones.' }] });
  }
  arr.push(...contents);
  const modelos = [...new Set([model, 'gemini-3.5-flash-lite', 'gemini-3-flash', 'gemini-3.5-flash', 'gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-3-pro'])];
  let ultimoError = 'Sin respuesta';
  for (const m of modelos) {
    try {
      const res = await fetch(URL_GEMINI(key, m), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: arr, safetySettings, generationConfig: { maxOutputTokens: 900, temperature: 0.75 } }),
      });
      const txt = await res.text();
      let data = null;
      try { data = JSON.parse(txt); } catch {}
      if (!res.ok) {
        ultimoError = data?.error?.message || ('HTTP ' + res.status);
        if (/not found|not supported|no longer available|deprecated|not available|high demand|overloaded|quota|ResourceExhausted|429|503|temporarily|busy/i.test(ultimoError)) continue;
        throw new Error(ultimoError);
      }
      const blocked = data?.promptFeedback?.blockReason || data?.candidates?.[0]?.finishReason === 'SAFETY';
      if (blocked) throw new Error('La IA bloqueó esta respuesta por políticas de seguridad.');
      const resp = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!resp) { ultimoError = 'Gemini no devolvió respuesta.'; continue; }
      return resp.trim();
    } catch (e) {
      ultimoError = e.message || String(e);
      if (/not found|not supported|no longer available|deprecated|not available|high demand|overloaded|quota|ResourceExhausted|429|503|temporarily|busy/i.test(ultimoError)) continue;
      throw e;
    }
  }
  throw new Error(ultimoError);
}

export default {
  command: ['ai', 'ia', 'chatgpt', 'gemini', 'chat'],
  category: 'utils',
  description: 'Chatear con la IA con memoria conversacional y formato Meta AI.',
  run: async ({ msg, sock, args, usedPrefix, command, text }) => {
    const key = global.geminiKey || process.env.GEMINI_KEY;
    const model = global.geminiModel || 'gemini-3.5-flash-lite';
    const chatId = msg.chat;

    const comando = (text || '').trim().toLowerCase();

    // Reset de memoria
    if (['reset', 'limpiar', 'clear', 'borrar'].includes(comando)) {
      delete memoria[chatId];
      return msg.reply('🧠 *Memoria conversacional borrada.* Empezamos de cero.');
    }

    let texto = text?.trim() || '';
    let imageUrl = null;
    const q = msg.quoted || null;
    const mimeCitado = q?.mimetype || '';

    if (q && /^image\//.test(mimeCitado)) {
      try {
        const buf = await q.download();
        if (buf) {
          const up = await subirLitterbox(buf, mimeCitado);
          if (up) imageUrl = up;
        }
      } catch (_) {}
    }

    if (!texto && !imageUrl) {
      return msg.reply(
        `╭──〔 🤖 *SHIN-MD AI* 〕──⬣\n` +
        `│ Escribe una pregunta o petición.\n` +
        `│ \n` +
        `│ 💡 *Uso:* \`${usedPrefix}ai <pregunta>\`\n` +
        `│ 🖼️ *Con imagen:* Responde a una foto con \`${usedPrefix}ai ¿qué ves aquí?\`\n` +
        `│ 🗑️ *Borrar:* \`${usedPrefix}ai reset\`\n` +
        `╰─────────────────────────⬣`
      );
    }

    if (!key || key === 'tu_key_aqui') {
      // Sin key: API gratis, sin registro
      try {
        const r = await fetch('https://text.pollinations.ai/' + encodeURIComponent(texto || 'Hola'), { headers: { 'User-Agent': 'Mozilla/5.0' } });
        const txt = (await r.text() || '').trim();
        if (txt.length > 2) return msg.reply(txt);
      } catch {}
      try {
        const r2 = await fetch('https://api.llm7.io/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer unused' },
          body: JSON.stringify({ model: 'gpt-4o-mini', messages: [{ role: 'user', content: texto || 'Hola' }] })
        });
        const j = await r2.json();
        const txt2 = j?.choices?.[0]?.message?.content || '';
        if (txt2) return msg.reply(txt2);
      } catch {}
      return msg.reply('Sin key y la API gratis esta ocupada, espera 45 segundos y proba de nuevo.');
    }

    try { await msg.react('💭'); } catch (_) {}
    const startTime = Date.now();

    try {
      const historial = memoria[chatId] || [];
      const systemPrompt =
        'Eres Shin-MD, un asistente inteligente de WhatsApp creado por riokuroxi-svg. '
        + 'Responde siempre en español, de forma clara, educada, concisa y con formato markdown pulido. '
        + 'Si te envían una imagen, descríbela con precisión.';

      const parts = [];
      const reqText = texto || (imageUrl ? 'Describe esta imagen.' : '');
      parts.push({ text: reqText });
      if (imageUrl) parts.push({ file_data: { mime_type: 'image/jpeg', file_uri: imageUrl } });

      const contenido = [];
      contenido.push(...historial);
      contenido.push({ role: 'user', parts });

      const respuesta = await geminiPedir(key, model, contenido, systemPrompt);
      const latencyMs = Date.now() - startTime;

      if (!memoria[chatId]) memoria[chatId] = [];
      memoria[chatId].push({ role: 'user', parts: [{ text: reqText }] });
      memoria[chatId].push({ role: 'model', parts: [{ text: respuesta }] });
      if (memoria[chatId].length > MEM_MAX * 2) {
        memoria[chatId] = memoria[chatId].slice(-MEM_MAX * 2);
      }

      try { await msg.react('✨'); } catch (_) {}

      // Intento 1: formato bonito con botones
      try {
        await sendAiResponse(sock, chatId, {
          model: "Gemini 1.5 Flash",
          query: reqText,
          answer: respuesta,
          latencyMs,
          senderId: msg.sender,
          senderName: msg.pushName || "Usuario",
          quoted: msg,
        });
      } catch (e2) {
        // Intento 2: si lo interactivo falla, mandar texto normal SI O SI
        console.log('[AI] sendAiResponse fallo, usando reply normal:', e2.message);
        await msg.reply(respuesta);
      }

      return null;
    } catch (e) {
      // Gemini saturado -> fallback gratis sin key
      try {
        const r = await fetch('https://text.pollinations.ai/' + encodeURIComponent(texto || 'Hola'), { headers: { 'User-Agent': 'Mozilla/5.0' } });
        const txt = (await r.text() || '').trim();
        if (txt.length > 2) {
          try { await msg.react('✨'); } catch {}
          return msg.reply(txt);
        }
      } catch {}
      try { await msg.react('❌'); } catch (_) {}
      return msg.reply(`❌ *Error en la IA:* ${e.message}\n\nLa IA de Google esta saturada, espera 1 minuto y proba de nuevo.`);
    }
  },
};
