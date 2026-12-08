# Client

This folder contains the React website for the King Arthur chat experience.

## Requirements

- Node.js
- The server running on port `3001`

## Setup

```bash
npm install
npm run dev
```

Open the local address displayed by Vite in your browser.

## Available Scripts

- `npm run dev` - Start the development website
- `npm run build` - Create a production build
- `npm run lint` - Check the code for lint errors
- `npm run preview` - Preview the production build

## How It Works

The website starts a session with the Express server, displays King Arthur's greeting, and sends each message to the conversation API.
