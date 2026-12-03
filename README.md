# Apex Atlas

Geography quiz races on real Grand Prix circuits. React + TypeScript + Vite + Tailwind, Leaflet maps, Firebase Realtime Database for rooms.

## Run

    npm install      # also builds country data, copies flags, downloads circuit data
    npm run dev      # http://localhost:5173 (and your LAN IP for phones)

## Multiplayer + daily leaderboard (Firebase)

1. console.firebase.google.com -> Add project -> Build -> Realtime Database -> Create database.
2. Project settings -> Your apps -> Web app -> copy the config.
3. Copy `.env.example` to `.env` and fill it in. Restart `npm run dev`.
4. Realtime Database -> Rules:

```json
{
  "rules": {
    "rooms": {
      "$code": {
        ".read": true,
        ".write": true,
        ".validate": "$code.length === 5"
      }
    },
    "daily": {
      "$day": {
        ".read": true,
        ".indexOn": ["lapMs"],
        "$uid": { ".write": "!data.exists()" }
      }
    }
  }
}
```

## Deploy

Vercel: import the repo, add the same `VITE_FIREBASE_*` variables, deploy. `vercel.json` handles routing.
Players on phones can "Add to Home screen" (it's a PWA).

Data: bacinger/f1-circuits (MIT), Natural Earth via world-atlas, mledoze/countries, flag-icons (MIT).
Not affiliated with any racing series.