require("dotenv").config();

const {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
  ChannelType,
  PermissionFlagsBits,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder
} = require("discord.js");

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

const commands = [
  new SlashCommandBuilder()
    .setName("panel")
    .setDescription("Afficher le panneau SUPPORT B2P")
    .setDefaultMemberPermissions(
      PermissionFlagsBits.Administrator
    )
];

client.once("ready", async () => {
  console.log(`SUPPORT B2P connecté : ${client.user.tag}`);

  const rest = new REST({ version: "10" })
    .setToken(process.env.BOT_TOKEN);

  try {
    await rest.put(
      Routes.applicationGuildCommands(
        process.env.CLIENT_ID,
        process.env.GUILD_ID
      ),
      { body: commands.map(c => c.toJSON()) }
    );

    console.log("Commandes enregistrées !");
  } catch (error) {
    console.error(error);
  }
});

client.on("interactionCreate", async interaction => {
  if (!interaction.inGuild()) return;

  // COMMANDE PANEL
  if (interaction.isChatInputCommand()) {
    if (interaction.commandName === "panel") {
      const embed = new EmbedBuilder()
        .setColor("#E53935")
        .setTitle("🎫 SUPPORT B2P")
        .setDescription(
          "Bienvenue dans le support B2P !\n\n" +
          "Besoin d'aide pour ton serveur ou ton bot ?\n" +
          "Clique sur le bouton ci-dessous pour ouvrir un ticket privé."
        )
        .setFooter({ text: "SUPPORT B2P" });

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("open_ticket")
          .setLabel("Créer un ticket")
          .setEmoji("🎫")
          .setStyle(ButtonStyle.Danger)
      );

      return interaction.reply({
        embeds: [embed],
        components: [row]
      });
    }
  }

  // OUVERTURE TICKET
  if (
    interaction.isButton() &&
    interaction.customId === "open_ticket"
  ) {
    await interaction.deferReply({ ephemeral: true });

    const guild = interaction.guild;
    const user = interaction.user;

    const existing = guild.channels.cache.find(
      c => c.name === `ticket-${user.id}`
    );

    if (existing) {
      return interaction.editReply(
        `Tu as déjà un ticket : ${existing}`
      );
    }

    let category = guild.channels.cache.find(
      c => c.name === "🎫・SUPPORT B2P" &&
      c.type === ChannelType.GuildCategory
    );

    if (!category) {
      category = await guild.channels.create({
        name: "🎫・SUPPORT B2P",
        type: ChannelType.GuildCategory
      });
    }

    const permissions = [
      {
        id: guild.roles.everyone.id,
        deny: [PermissionFlagsBits.ViewChannel]
      },
      {
        id: user.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory
        ]
      },
      {
        id: client.user.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ManageChannels
        ]
      }
    ];

    if (process.env.SUPPORT_ROLE_ID) {
      permissions.push({
        id: process.env.SUPPORT_ROLE_ID,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory
        ]
      });
    }

    const channel = await guild.channels.create({
      name: `ticket-${user.id}`,
      type: ChannelType.GuildText,
      parent: category.id,
      permissionOverwrites: permissions
    });

    const embed = new EmbedBuilder()
      .setColor("#E53935")
      .setTitle("🎫 TON TICKET SUPPORT")
      .setDescription(
        `Bonjour ${user} !\n\n` +
        "Explique ton problème le plus clairement possible.\n" +
        "Un membre du support viendra te répondre.\n\n" +
        "Pour fermer ton ticket, utilise le bouton ci-dessous."
      );

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("close_ticket")
        .setLabel("Fermer le ticket")
        .setEmoji("🔒")
        .setStyle(ButtonStyle.Secondary)
    );

    await channel.send({
      content: `${user}`,
      embeds: [embed],
      components: [row]
    });

    return interaction.editReply(
      `Ton ticket est ouvert : ${channel}`
    );
  }

  // FERMETURE TICKET
  if (
    interaction.isButton() &&
    interaction.customId === "close_ticket"
  ) {
    const channel = interaction.channel;

    const isSupport = interaction.member.permissions
      .has(PermissionFlagsBits.Administrator) ||
      (process.env.SUPPORT_ROLE_ID &&
       interaction.member.roles.cache.has(
         process.env.SUPPORT_ROLE_ID
       ));

    const ticketOwner = channel.name.startsWith("ticket-") &&
      channel.name === `ticket-${interaction.user.id}`;

    if (!ticketOwner && !isSupport) {
      return interaction.reply({
        content: "Tu ne peux pas fermer ce ticket.",
        ephemeral: true
      });
    }

    await channel.permissionOverwrites.edit(
      channel.name.replace("ticket-", ""),
      { SendMessages: false }
    );

    await channel.setName(
      `ferme-${channel.name.replace("ticket-", "")}`
    );

    return interaction.reply({
      content: "🔒 Ticket fermé. Le support peut toujours consulter le salon.",
    });
  }
});

client.login(process.env.BOT_TOKEN);
