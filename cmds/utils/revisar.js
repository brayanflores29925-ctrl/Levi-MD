/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import sharp from 'sharp'
import jsQR from 'jsqr'
const ACORTADORES=['bit.ly','tinyurl.com','t.co','goo.gl','cutt.ly','rb.gy','is.gd','shorturl.at','rebrand.ly','s.id']
const MARCAS=['whatsapp','facebook','instagram','google','youtube','paypal','netflix','microsoft','apple','amazon','binance','tiktok','telegram','banco','ficohsa','atlantida']
const OFICIALES=['whatsapp.com','facebook.com','instagram.com','google.com','youtube.com','youtu.be','paypal.com','netflix.com','microsoft.com','apple.com','amazon.com','binance.com','tiktok.com','telegram.org','t.me','ficohsa.com','bancatlan.hn']
function sacarUrl(t){
  if(!t) return null
  const m=String(t).match(/https?:\/\/[^\s<>"']+/i)||String(t).match(/\b(?:[a-z0-9-]+\.)+(?:com|net|org|io|me|hn|info|xyz|top|click|link|site|online|app|co|ly|gl|at|gy)(?:\/[^\s<>"']*)?/i)
  if(!m) return null
  let u=m[0].replace(/[).,;:!?]+$/,'')
  if(!/^https?:\/\//i.test(u)) u='https://'+u
  try{return new URL(u)}catch{return null}
}
function textoDe(q){return q?.text||q?.body||q?.caption||q?.msg?.conversation||q?.msg?.extendedTextMessage?.text||q?.msg?.imageMessage?.caption||''}
function esPrivado(h){return h==='localhost'||h.endsWith('.local')||/^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|0\.)/.test(h)}
async function leerQR(buffer){
  for(const ancho of [null,1200,800]){
    try{
      let img=sharp(buffer).rotate().ensureAlpha()
      if(ancho) img=img.resize({width:ancho})
      const {data,info}=await img.raw().toBuffer({resolveWithObject:true})
      const r=jsQR(new Uint8ClampedArray(data),info.width,info.height,{inversionAttempts:'attemptBoth'})
      if(r?.data) return r.data.trim()
    }catch{}
  }
  return null
}
async function phishtank(url){
  try{
    const r=await fetch('https://checkurl.phishtank.com/checkurl/',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded','user-agent':'phishtank/levi-md'},body:new URLSearchParams({url,format:'json'}),signal:AbortSignal.timeout(15000)})
    return (await r.json())?.results||null
  }catch{return null}
}
async function virustotal(url){
  const key=process.env.VIRUSTOTAL_API_KEY||process.env.VT_API_KEY
  if(!key) return null
  try{
    const id=Buffer.from(url).toString('base64url')
    const r=await fetch('https://www.virustotal.com/api/v3/urls/'+id,{headers:{'x-apikey':key},signal:AbortSignal.timeout(15000)})
    if(r.status!==404) return (await r.json())?.data?.attributes?.last_analysis_stats||null
    const s=await fetch('https://www.virustotal.com/api/v3/urls',{method:'POST',headers:{'x-apikey':key,'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({url}),signal:AbortSignal.timeout(15000)})
    const aid=(await s.json())?.data?.id
    if(!aid) return null
    for(let i=0;i<4;i++){
      await new Promise(res=>setTimeout(res,5000))
      const a=await fetch('https://www.virustotal.com/api/v3/analyses/'+aid,{headers:{'x-apikey':key},signal:AbortSignal.timeout(15000)})
      const aj=await a.json()
      if(aj?.data?.attributes?.status==='completed') return aj.data.attributes.stats
    }
    return {pendiente:true}
  }catch{return null}
}
async function destinoFinal(url){
  try{
    const r=await fetch(url,{redirect:'follow',headers:{'user-agent':'Mozilla/5.0'},signal:AbortSignal.timeout(12000)})
    const f=r.url
    try{await r.body?.cancel()}catch{}
    return f&&f!==url?f:null
  }catch{return null}
}
export default {
  command:['revisar','seguro','scanlink'],
  category:'utils',
  description:'Revisa si un enlace o QR es peligroso.',
  run:async({msg,sock,text,usedPrefix,command})=>{
    try{
      const q=msg.quoted||msg
      const mime=q?.mimetype||q?.msg?.mimetype||''
      let origen='enlace'
      let url=sacarUrl((text||'').trim())
      if(!url&&/^image\//i.test(mime)){
        const buffer=await q.download?.()
        if(!buffer?.length) return sock.reply(msg.chat,'《✧》 No pude descargar la imagen del QR',msg)
        await sock.reply(msg.chat,'🔎 Leyendo el QR y revisando el enlace...',msg)
        const contenido=await leerQR(buffer)
        if(!contenido) return sock.reply(msg.chat,'《✧》 No encontré un QR legible. Probá con la foto más cerca y sin recortar.',msg)
        origen='QR'
        url=sacarUrl(contenido)
        if(!url) return sock.reply(msg.chat,'📷 *El QR no trae un enlace*, trae esto:\n\n'+contenido.slice(0,500)+'\n\n⚠️ Si te pide wifi, pagar o llamar, confirmá antes con quien te lo mandó.',msg)
      }
      if(!url) url=sacarUrl(textoDe(q))
      if(!url) return sock.reply(msg.chat,'《✧》 Respondé a un *enlace* o a una *foto de QR* con:\n'+usedPrefix+command+'\n\nO directo: '+usedPrefix+command+' https://ejemplo.com',msg)
      if(esPrivado(url.hostname)) return sock.reply(msg.chat,'🔴 *No lo abrás.* Apunta a una red interna/local.',msg)
      if(origen==='enlace') await sock.reply(msg.chat,'🔎 Revisando el enlace...',msg)
      const destino=await destinoFinal(url.href)
      const final=destino?sacarUrl(destino)||url:url
      const [phish,vt]=await Promise.all([phishtank(final.href),virustotal(final.href)])
      let puntos=0
      const h=[]
      const host=final.hostname.toLowerCase()
      if(destino) h.push('↪️ Redirige a: '+destino)
      if(ACORTADORES.includes(url.hostname.toLowerCase())){puntos+=15;h.push('⚠️ Es un acortador, esconde el destino')}
      if(final.protocol!=='https:'){puntos+=20;h.push('⚠️ No tiene https')}
      if(/^\d+\.\d+\.\d+\.\d+$/.test(host)){puntos+=35;h.push('🚨 Es una IP en vez de dominio')}
      if(host.includes('xn--')){puntos+=30;h.push('🚨 Dominio disfrazado (punycode)')}
      if(url.username){puntos+=25;h.push('🚨 Lleva @ que disfraza el sitio real')}
      if(/\.(apk|exe|msi|bat|scr|jar|dmg)$/i.test(final.pathname)){puntos+=35;h.push('🚨 Descarga un programa/app directo')}
      if(host.split('.').length>=4){puntos+=10;h.push('⚠️ Muchos subdominios, típico de página falsa')}
      const oficial=OFICIALES.some(d=>host===d||host.endsWith('.'+d))
      const marca=MARCAS.find(m=>host.includes(m))
      if(marca&&!oficial){puntos+=40;h.push('🚨 Menciona "'+marca+'" pero NO es el sitio oficial')}
      if(oficial) h.push('✅ Dominio oficial conocido')
      if(phish?.in_database&&phish?.verified&&phish?.valid){puntos+=70;h.push('🚨 PhishTank: phishing verificado')}
      else if(phish?.in_database&&phish?.valid){puntos+=35;h.push('⚠️ PhishTank: reportado, sin verificar')}
      else h.push('✅ PhishTank: sin reportes')
      if(vt?.pendiente) h.push('⏳ VirusTotal: análisis en curso, revisá en 1 minuto')
      else if(vt){
        const malos=(vt.malicious||0)+(vt.suspicious||0)
        const total=Object.values(vt).reduce((a,b)=>a+(Number(b)||0),0)
        if(malos>0) puntos+=Math.min(70,25+malos*10)
        h.push((malos?'🚨':'✅')+' VirusTotal: '+(vt.malicious||0)+' malicioso, '+(vt.suspicious||0)+' sospechoso, de '+total+' motores')
      }else h.push('ℹ️ VirusTotal: no consultado (falta llave gratuita)')
      puntos=Math.min(100,puntos)
      const veredicto=puntos>=50?'🔴 *PELIGROSO, no recomendable abrirlo*':puntos>=20?'🟡 *SOSPECHOSO, mejor no abrirlo*':'🟢 *Sin reportes conocidos*'
      return sock.reply(msg.chat,'🛡️ *REVISIÓN DE '+origen.toUpperCase()+'*\n\n🔗 '+url.href+'\n🌐 Dominio: '+host+'\n📊 Riesgo: '+puntos+'/100\n\n'+h.join('\n')+'\n\n'+veredicto+'\n'+(puntos>=20?'No pongás contraseña, código de WhatsApp ni datos de banco ahí.':'Igual si te pide contraseña o código y no esperabas ese enlace, no lo pongás. Ningún escáner garantiza 100%.'),msg)
    }catch(e){
      return sock.reply(msg.chat,'> Error revisando.\n> [Error: *'+(e?.message||String(e))+'*]',msg)
    }
  }
}
