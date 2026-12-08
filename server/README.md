# Server

This folder contains the Express API for the King Arthur chat experience.

## Setup

```bash
npm install
npm start
```

The server runs at `http://localhost:3001`.

## API Routes

- `POST /api/session/start` - Start a new conversation
- `POST /api/conversation/step` - Send a message and receive a reply

## Conversation Data

Conversation topics, responses, keywords, and fallback text are stored in `data/figure.json`.
