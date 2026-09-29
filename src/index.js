require("dotenv").config();

const fs = require("fs");
const path = require("path");
const {
  Client,
  Collection,
  GatewayIntentBits,
  Events
} = require("discord.js");
const { initDatabase } = require("./database/db");

if (!process.env.DISCORD_TOKEN) throw new Error("DISCORD_TOKEN is missing.");
if (!process.env.CLIENT_ID) throw new Error("CLIENT_ID is missing.");
if (!process.env.GUILD_ID) throw new Error("GUILD_ID is missing.");
if (!process.env.OWNER_ID) throw new Error("OWNER_ID is missing.");

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds
  ]
});

client.commands = new Collection();

const commandsPath = path.join(__dirname, "commands");
for (const file of fs.readdirSync(commandsPath).filter(f => f.endsWith(".js"))) {
  const command = require(path.join(commandsPath, file));
  client.commands.set(command.data.name, command);
}

client.once(Events.ClientReady, c => {
  console.log(`✅ ZRX bot online as ${c.user.tag}`);
});

client.on(Events.InteractionCreate, async interaction => {
  if (!interaction.isChatInputCommand()) return;

  const command = client.commands.get(interaction.commandName);
  if (!command) return;

  try {
    await command.execute(interaction);
  } catch (error) {
    console.error(`Command error [${interaction.commandName}]`, error);

    const response = {
      content: "❌ Something went wrong while running that command.",
      ephemeral: true
    };

    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(response).catch(() => {});
    } else {
      await interaction.reply(response).catch(() => {});
    }
  }
});

(async () => {
  await initDatabase();
  await client.login(process.env.DISCORD_TOKEN);
})();
