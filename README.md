# Base Web App

- **Client**: React + TypeScript (Vite) — `client/`
- **Server**: ASP.NET Core 8 Web API (C#) — `server/`
- **DB**: SQLite via Entity Framework Core (`server/app.db`, created automatically on startup)

## Pages
- `/` — Home
- `/details` — lists items from the DB and saves new items

## API
- `GET /api/items`
- `GET /api/items/{id}`
- `POST /api/items` — `{ "name": "...", "description": "..." }`

## Run
Prerequisites: .NET 8 SDK, Node.js 20+.

```sh
# terminal 1
cd server
dotnet run          # http://localhost:5000 (Swagger at /swagger)

# terminal 2
cd client
npm install
npm run dev         # http://localhost:5173 (proxies /api to the server)
```
