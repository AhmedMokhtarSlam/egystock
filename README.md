# EGX Pulse

A lightweight front-end app for the Egyptian Exchange that displays live stock rates when connected to a JSON quote endpoint.

## Features

- EGX-themed dashboard with responsive layout
- Auto-refresh every 30 seconds
- Search and sector filtering
- Watchlist saved in `localStorage`
- Fallback sample feed when no live endpoint is configured

## Run

Start the local server:

```bash
npm start
```

Then open `http://127.0.0.1:4173`.

## Deploy Free On Render

This app includes a backend parser, so deploy it as a `Web Service`, not a static site.

### Option 1: Blueprint

1. Push this project to GitHub.
2. Sign in to Render.
3. Create a new Blueprint instance from your GitHub repo.
4. Render will detect [render.yaml](/Users/maharatechusers/Documents/O+ Connect/render.yaml).
5. Deploy the service on the free plan.

### Option 2: Manual Web Service

1. Push the project to GitHub.
2. In Render, create `New > Web Service`.
3. Select the repository.
4. Use:
   - Build command: `npm install`
   - Start command: `npm start`
5. Choose the free instance type.

### Important

- The server already supports Render-style environment ports through `process.env.PORT`.
- Free Render web services can spin down after inactivity and take some time to wake up again.

## Live data format

Save an API URL in the app that returns either:

```json
{
  "quotes": [
    {
      "symbol": "COMI",
      "name": "Commercial International Bank",
      "sector": "Banking",
      "price": 84.2,
      "change": 1.8,
      "percentChange": 2.18,
      "volume": 2351000
    }
  ]
}
```

or a top-level JSON array with the same objects.

## Notes

- The app currently falls back to sample EGX data if the endpoint is missing, blocked by CORS, or unavailable.
- For production use, connect this front end to your preferred market-data provider or your own backend proxy for EGX quotes.
