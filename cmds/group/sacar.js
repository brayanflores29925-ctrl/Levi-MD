module.exports = {
  name: "sacar",
  alias: ["kick", "expulsar", "sacar"],
  category: 'moderacion',
  desc: "Saca a un usuario del grupo y de la comunidad",
  use: ".sacar @usuario | responde a su mensaje con .sacar",
  async execute(sock, msg, args, { from, sender, isGroup, isAdmin, isBotAdmin, quoted, mentionedJid, reply }) {

    if (!isGroup) return reply("❌ Este comando solo funciona en grupos.");

    if (!isAdmin) return reply("❌ Solo admins pueden usar este comando.");
    if (!isBotAdmin) return reply("❌ Yo tengo que ser admin para poder sacar a alguien.");

    // 1. Sacar por respuesta o por etiqueta
    let target = null;

    if (quoted && quoted.sender) {
      target = quoted.sender;
    } else if (mentionedJid && mentionedJid.length > 0) {
      target = mentionedJid[0];
    } else if (args[0] && args[0].replace(/[^0-9]/g, "").length > 7) {
      target = args[0].replace(/[^0-9]/g, "") + "@s.whatsapp.net";
    }

    if (!target) return reply("❌ Respondé al mensaje de la persona o usá:\n`.sacar @usuario`");

    if (target === sender) return reply("❌ No te podés sacar vos mismo.");
    if (target === sock.user.id) return reply("❌ No me puedo sacar yo mismo.");

    // 2. Verificar si el grupo es parte de una comunidad
    let communityId = null;
    let isInCommunity = false;
    try {
      const metadata = await sock.groupMetadata(from);
      // En WhatsApp, si el grupo tiene comunidad, viene en linkedParent
      if (metadata.linkedParent) {
        communityId = metadata.linkedParent;
        isInCommunity = true;
      }
      // Algunos bots lo guardan como parent
      if (metadata.parent) {
        communityId = metadata.parent;
        isInCommunity = true;
      }
    } catch (e) {}

    // 3. Sacar del grupo
    try {
      await sock.groupParticipantsUpdate(from, [target], "remove");
    } catch (e) {
      return reply("❌ No pude sacarlo del grupo. ¿Soy admin? ¿La persona es admin?");
    }

    // 4. Si está en comunidad, intentar sacarlo también de la comunidad
    if (isInCommunity && communityId) {
      try {
        await sock.groupParticipantsUpdate(communityId, [target], "remove");
        return reply(`✅ *Sacado del grupo y de la comunidad.*\n\n👤 @${target.split("@")[0]}\n📢 Grupo + Comunidad`, { mentions: [target] });
      } catch (e) {
        return reply(`✅ *Sacado del grupo.*\n⚠️ No pude sacarlo de la comunidad, capaz no tengo permiso ahí.\n\n👤 @${target.split("@")[0]}`, { mentions: [target] });
      }
    } else {
      return reply(`✅ *Sacado del grupo.*\nℹ️ Este grupo no está en una comunidad, así que solo lo saqué de acá.\n\n👤 @${target.split("@")[0]}`, { mentions: [target] });
    }
  }
};
