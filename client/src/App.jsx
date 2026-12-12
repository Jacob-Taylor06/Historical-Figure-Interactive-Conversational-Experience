import { useEffect, useState, useRef } from "react";
import "./App.css";

const IDLE_SECONDS = [10, 30, 60, 120, 0];
const IDLE_LINES = [
  "Hast thou fallen silent, or art thou pondering thy next question?",
  "The hall grows quiet. What wouldst thou ask of me?",
  "Merlin once made me wait three days for an answer. Take thy time.",
  "There is a seat by the fire if thou wouldst linger awhile.",
  "Shall I tell thee why my knights gather at a round table?",
  "The bards sing many tales of Excalibur. Which hast thou heard?",
  "Even a king must sometimes pause to find the right words.",
  "I am still here, traveller. Speak when thou art ready.",
];

const clock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });

function createMessage(sender, text, idle = false) {
  return { sender, text, idle, sentAt: new Date() };
}

function TypingIndicator({ name }) {
  const [dots, setDots] = useState(1);

  useEffect(() => {
    const timer = setInterval(() => setDots(count => (count % 3) + 1), 400);
    return () => clearInterval(timer);
  }, []);

  return (
    <p className="msg msg-arthur" role="status">
      <em>{name} is typing<span aria-hidden="true" style={{ display: "inline-block", width: "1em" }}>{".".repeat(dots)}</span></em>
    </p>
  );
}

function App() {
  const [idleSeconds, setIdleSeconds] = useState(() => {
    const saved = Number(localStorage.getItem("arthurIdleSeconds") ?? 60);
    return IDLE_SECONDS.includes(saved) ? saved : 60;
  });
  const lastIdleLine = useRef(null);
  const sessionVersion = useRef(0);
  const [sessionId, setSessionId] = useState("");
  const [figureName, setFigureName] = useState("King Arthur");
  const [messages, setMessages] = useState([]);
  const [contextNote, setContextNote] = useState("");
  const [state, setState] = useState({ rapport: 0 });
  const [inputText, setInputText] = useState("");
  const [error, setError] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const chatEndRef = useRef(null);
  const [theme, setTheme] = useState(() => localStorage.getItem("theme") || "light");
  const [showSettings, setShowSettings] = useState(false);
  const [fontSize, setFontSize] = useState(
    () => Number(localStorage.getItem("fontSize")) || 16
  );

  useEffect(() => {
    document.documentElement.style.setProperty("--font-size", `${fontSize}px`);
    localStorage.setItem("fontSize", fontSize);
  }, [fontSize]);

  // Apply the selected theme to the document and persist it across visits.
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("theme", theme);
  }, [theme]);

  async function startSession() {
    const version = ++sessionVersion.current;
    setSessionId("");
    setError("");
    setIsTyping(false);
    try {
      const response = await fetch("http://localhost:3001/api/session/start", {
        method: "POST",
      });
      const payload = await response.json();
      if (version !== sessionVersion.current) return;
      if (!response.ok) {
        setError(payload.error || "Something went wrong");
        return;
      }
      setSessionId(payload.sessionId);
      setFigureName(payload.figureName);
      setState(payload.state);
      setContextNote("");
      setMessages([createMessage(payload.figureName, payload.greeting)]);
    } catch {
      if (version !== sessionVersion.current) return;
      setError("Failed to connect to the server. Please try again later.");
    }
  }

  useEffect(() => {
    startSession();
  }, []);

  // Keep the newest message visible whenever the transcript or typing state changes.
  useEffect(() => {
    chatEndRef.current.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  // Each edit or new reply starts a fresh countdown, even with an unfinished draft.
  useEffect(() => {
    if (!idleSeconds || !sessionId || isTyping || error || messages.at(-1)?.idle) return;

    const deadline = Date.now() + idleSeconds * 1000;
    let timer;
    let sent = false;
    function checkIdle() {
      clearTimeout(timer);
      if (sent) return;
      const remaining = deadline - Date.now();
      if (remaining > 0) {
        timer = setTimeout(checkIdle, remaining);
        return;
      }

      const choices = IDLE_LINES.filter(line => line !== lastIdleLine.current);
      const line = choices[Math.floor(Math.random() * choices.length)];
      lastIdleLine.current = line;
      sent = true;
      const prompt = createMessage(figureName, line, true);
      setMessages(prev => [...prev, prompt]);
    }

    checkIdle();
    // Background tabs can delay timers. Catch up on return without resetting the deadline.
    document.addEventListener("visibilitychange", checkIdle);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", checkIdle);
    };
  }, [idleSeconds, sessionId, isTyping, error, inputText, messages, figureName]);

  // Send a user's message, show temporary typing feedback, and append the reply.
  async function handleSend(e) {
    e.preventDefault();
    const userMessage = inputText.trim();
    if (!sessionId || !userMessage || isTyping) return;

    const version = sessionVersion.current;
    const startedAt = performance.now();
    setInputText("");
    setError("");
    const outgoing = createMessage("You", userMessage);
    setMessages((prev) => [...prev, outgoing]);
    setIsTyping(true);

    try {
      const response = await fetch("http://localhost:3001/api/conversation/step", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, message: userMessage }),
      });
      const payload = await response.json();
      if (version !== sessionVersion.current) return;
      if (!response.ok) {
        setError(payload.error || "Something went wrong");
        return;
      }

      // Longer replies take more time. Count time already spent waiting for the server.
      const typingMs = 1200 + Math.min(payload.speakerLine.length * 10, 1800) + Math.random() * 1000;
      const remainingMs = typingMs - (performance.now() - startedAt);
      if (remainingMs > 0) {
        await new Promise(resolve => setTimeout(resolve, remainingMs));
      }
      if (version !== sessionVersion.current) return;

      setState(payload.state);
      setContextNote(payload.context);
      const reply = createMessage(figureName, payload.speakerLine);
      setMessages((prev) => [...prev, reply]);
    } catch {
      if (version === sessionVersion.current) {
        setError("Failed to connect to the server. Please try again later.");
      }
    } finally {
      if (version === sessionVersion.current) setIsTyping(false);
    }
  }

  return (
    <main className="app-container">
      <header className="app-header">
        <div>
          <h1>👑 {figureName} 👑</h1>
          <p className="subtitle">King of Camelot • Interactive Conversation</p>
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "0.5rem" }}>
          <p className="rapport-badge">
            <strong>Rapport:</strong> {state.rapport}
          </p>
          <button
            type="button"
            className="theme-select"
            onClick={() => setShowSettings((prev) => !prev)}
          >
            {showSettings ? "✕ Close" : "⚙️ Settings"}
          </button>
        </div>
      </header>

      {showSettings && (
        <section className="settings">
          <div className="setting-row">
            <label htmlFor="idle-delay"><strong>Idle message after</strong></label>
            <select
              id="idle-delay"
              className="theme-select"
              value={idleSeconds}
              onChange={(event) => {
                localStorage.setItem("arthurIdleSeconds", event.target.value);
                setIdleSeconds(Number(event.target.value));
              }}
            >
              {IDLE_SECONDS.map(seconds => (
                <option key={seconds} value={seconds}>
                  {seconds ? seconds + " seconds" : "Off"}
                </option>
              ))}
            </select>
          </div>
          <div className="setting-row">
            <label htmlFor="theme-select"><strong>Display Theme</strong></label>
            <select
              id="theme-select"
              className="theme-select"
              value={theme}
              onChange={(e) => setTheme(e.target.value)}
            >
              <option value="light">Parchment</option>
              <option value="dark">Dark Mode</option>
              <option value="colorblind">Colourblind</option>
            </select>
          </div>

          <div className="setting-row">
            <label htmlFor="font-slider">
              <strong>Text Size ({fontSize}px)</strong>
            </label>
            <input
              id="font-slider"
              type="range"
              min="14"
              max="22"
              value={fontSize}
              onChange={(e) => setFontSize(Number(e.target.value))}
            />
          </div>
        </section>
      )}  

      {error && <p style={{ color: "crimson" }}>{error}</p>}

      {/* Render each message with a role-specific visual style. */}
      <div className="chat-box">
        {messages.map((msg, index) => (
          <p
            key={index}
            className={msg.sender === figureName ? "msg msg-arthur" : "msg msg-user"}
          >
            <strong>{msg.sender}:</strong> {msg.text}
            <time
              dateTime={msg.sentAt.toISOString()}
              title={msg.sentAt.toLocaleString()}
              style={{ display: "block", textAlign: "right", marginTop: "0.25em", fontSize: "0.8em", fontVariantNumeric: "tabular-nums", opacity: 0.85 }}
            >
              {clock.format(msg.sentAt)}
            </time>
          </p>
        ))}
        {isTyping && <TypingIndicator name={figureName} />}
        <div ref={chatEndRef} />
      </div>

      {/* Display the server's suggested next topics when available. */}
      {contextNote && <p className="context-note">📜 {contextNote}</p>}

      <form onSubmit={handleSend} className="chat-form">
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder="Speak to King Arthur..."
          className="chat-input"
        />
        <button type="submit" className="btn-send" disabled={!sessionId || isTyping}>
          Send
        </button>
      </form>

      <button onClick={startSession} className="btn-restart">
        Restart Conversation
      </button>
    </main>
  );
}

export default App;
