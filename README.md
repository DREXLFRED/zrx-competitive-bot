# ZRX Competitive Bot

A Railway-ready Discord bot for a Roblox Sniper Duels clan.

## Features

- Duel challenges
- Accept / decline challenges
- Persistent PostgreSQL database
- ELO rating
- Wins / losses / win streak
- Player profiles
- Match history
- Match reporting with optional proof attachment
- Staff/owner match approval
- Leaderboard
- Rank display
- Railway deployment support

## Commands

### Competitive
- `/duel challenge user`
- `/duel accept match_id`
- `/duel decline match_id`
- `/duel active`
- `/reportmatch match_id winner score proof`
- `/confirmmatch match_id`
- `/profile [user]`
- `/stats [user]`
- `/leaderboard`
- `/matchhistory [user]`
- `/rank [user]`

### Admin
- `/adminmatch cancel match_id`
- `/adminmatch resetelo user`
- `/adminmatch setelo user elo`

## 1. Discord application

Create an application in the Discord Developer Portal and add a Bot.

You need:
- Bot Token
- Application ID (Client ID)
- ZRX Server ID
- Your Discord User ID

Do not put the bot token in GitHub.

## 2. Local setup

Install Node.js 20+.

Then:

```bash
npm install
```

Copy `.env.example` to `.env` and fill in the values.

## 3. PostgreSQL

Create a PostgreSQL database and set:

```text
DATABASE_URL=...
```

Railway can provide this automatically when a PostgreSQL service is added to the same project.

## 4. Register slash commands

```bash
npm run register
```

## 5. Start

```bash
npm start
```

## Railway

1. Push this repository to GitHub.
2. Create a Railway project.
3. Deploy the GitHub repository.
4. Add a PostgreSQL service.
5. Add the variables from `.env.example` in the bot service.
6. Railway will run `npm start`.

The bot then runs in the cloud; your PC does not need to stay on.

## ELO

Starting rating: 1000.

The bot uses a standard Elo-style expected-score calculation with K=32.

A confirmed match:
- updates both players' ELO
- records the winner and loser
- increments wins/losses
- updates win streak
- stores match history

Only confirmed matches affect ELO.
