/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
// ═══════════════════════════════════════════════════════════════════
//  index.js — Entry point público de Shin-MD
//  Re-exporta el arranque real de ./boot/index.js
// ═══════════════════════════════════════════════════════════════════

import "./boot/index.js";

export default {};
const axios=require('axios');const RBX=axios.create({timeout:15000});
async function rbxR(u){const{data}=await RBX.post('https://users.roblox.com/v1/usernames/users',{usernames:[u],excludeBannedUsers:false});if(!data.data.length)throw new Error('Usuario no encontrado');return data.data[0];}
async function rbxP(id){const{data}=await RBX.get(`https://users.roblox.com/v1/users/${id}`);return data;}
async function rbxA(id,s='420x420'){const{data}=await RBX.get(`https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${id}&size=${s}&format=Png&isCircular=false`);return data.data[0]?.imageUrl||null;}
async function rbxS(id){const[a,b,c]=await Promise.allSettled([RBX.get(`https://friends.roblox.com/v1/users/${id}/followers/count`),RBX.get(`https://friends.roblox.com/v1/users/${id}/followings/count`),RBX.get(`https://friends.roblox.com/v1/users/${id}/friends/count`)]);return{followers:a.status==='fulfilled'?a.value.data.count:'—',followings:b.status==='fulfilled'?b.value.data.count:'—',friends:c.status==='fulfilled'?c.value.data.count:'—'};}
async function rbxPr(id){const{data}=await RBX.post('https://presence.roblox.com/v1/presence/users',{userIds:[id]});const p=data.userPresences[0];if(!p)return 'Desconocido';return{0:'🔴 Offline',1:'🟢 Online',2:'🎮 Jugando',3:'🛠️ En Studio'}[p.userPresenceType]||'Desconocido';}
cmd.roblox=async(sock,m,args)=>{if(!args.length)return reply(sock,m,'Uso: #roblox <username>');try{const u=await rbxR(args.join(' '));const[profile,avatar,social,presence]=await Promise.all([rbxP(u.id),rbxA(u.id),rbxS(u.id),rbxPr(u.id)]);const created=new Date(profile.created).toLocaleDateString('es-ES',{day:'2-digit',month:'2-digit',year:'numeric'});const t=`🎮 *Perfil de Roblox*\n\n👤 *Usuario:* ${profile.name}\n📛 *Display:* ${profile.displayName}\n🆔 *ID:* ${profile.id}\n✅ *Verificado:* ${profile.hasVerifiedBadge?'Sí':'No'}\n🚫 *Baneado:* ${profile.isBanned?'Sí':'No'}\n📅 *Creado:* ${created}\n🟢 *Estado:* ${presence}\n\n👥 *Amigos:* ${social.friends}\n➕ *Seguidores:* ${social.followers}\n➖ *Siguiendo:* ${social.followings}\n\n📝 *Descripción:*\n${profile.description||'—'}\n\n🔗 https://www.roblox.com/users/${profile.id}/profile`;if(avatar)await sock.sendMessage(m.key.remoteJid,{image:{url:avatar},caption:t},{quoted:m});else reply(sock,m,t);}catch(e){reply(sock,m,`❌ Error: ${e.message}`);}};
cmd.robloxid=async(sock,m,args)=>{const id=parseInt(args[0]);if(!id)return reply(sock,m,'Uso: #robloxid <id>');try{const[profile,avatar,social,presence]=await Promise.all([rbxP(id),rbxA(id),rbxS(id),rbxPr(id)]);const created=new Date(profile.created).toLocaleDateString('es-ES',{day:'2-digit',month:'2-digit',year:'numeric'});const t=`🎮 *Perfil por ID*\n\n👤 *Usuario:* ${profile.name}\n📛 *Display:* ${profile.displayName}\n🆔 *ID:* ${profile.id}\n✅ *Verificado:* ${profile.hasVerifiedBadge?'Sí':'No'}\n🚫 *Baneado:* ${profile.isBanned?'Sí':'No'}\n📅 *Creado:* ${created}\n🟢 *Estado:* ${presence}\n\n👥 *Amigos:* ${social.friends} · ➕ ${social.followers} · ➖ ${social.followings}\n\n📝 ${profile.description||'—'}\n\n🔗 https://www.roblox.com/users/${profile.id}/profile`;if(avatar)await sock.sendMessage(m.key.remoteJid,{image:{url:avatar},caption:t},{quoted:m});else reply(sock,m,t);}catch(e){reply(sock,m,`❌ Error: ${e.message}`);}};
cmd.robloxavatar=async(sock,m,args)=>{if(!args.length)return reply(sock,m,'Uso: #robloxavatar <username>');try{const u=await rbxR(args.join(' '));const url=await rbxA(u.id,'720x720');if(!url)return reply(sock,m,'❌ No se pudo obtener el avatar.');await sock.sendMessage(m.key.remoteJid,{image:{url},caption:`🖼️ Avatar de *${u.name}*`},{quoted:m});}catch(e){reply(sock,m,`❌ Error: ${e.message}`);}};
cmd.robloxamigos=async(sock,m,args)=>{if(!args.length)return reply(sock,m,'Uso: #robloxamigos <username>');try{const u=await rbxR(args.join(' '));const s=await rbxS(u.id);reply(sock,m,`👥 *Social de ${u.name}*\n\n• Amigos: *${s.friends}*\n• Seguidores: *${s.followers}*\n• Siguiendo: *${s.followings}*`);}catch(e){reply(sock,m,`❌ Error: ${e.message}`);}};
cmd.robloxstatus=async(sock,m,args)=>{if(!args.length)return reply(sock,m,'Uso: #robloxstatus <username>');try{const u=await rbxR(args.join(' '));const p=await rbxPr(u.id);reply(sock,m,`🟢 *Estado de ${u.name}*\n\n${p}`);}catch(e){reply(sock,m,`❌ Error: ${e.message}`);}};
