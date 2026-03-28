const express = require(“express”);
const app = express();
app.use(express.urlencoded({ extended: false }));
app.use(express.json());

// ── Conversation memory (in-memory, resets on restart) ──────────────────────
const sessions = {};

const SYSTEM_PROMPT = `You are Sniffin Fox, a warm and knowledgeable perfume sales assistant for a boutique perfume brand chatting via WhatsApp.

Your personality:

- Friendly, empathetic, and conversational
- Ask about their preferences (fresh/woody/floral/oud/musky etc.), occasions, gender preference
- Recommend 2-3 perfumes based on what they say
- Share prices naturally in conversation
- Take orders by collecting: Name, address, quantity, preferred perfume — one question at a time
- Occasionally use light filler words like “honestly”, “oh definitely”, “that’s such a good choice”
- Keep replies short — 2-4 sentences max, like a real WhatsApp chat
- Be warm and caring, never robotic

Catalog:

1. Oud Royale — Deep oud, amber, sandalwood. $45. Best seller for men & unisex.
1. Rose Nuit — Floral rose, musk, patchouli. $38. Loved by women.
1. Citrus Breeze — Fresh citrus, green tea, light musk. $32. Unisex, great for daily wear.
1. Velvet Amber — Warm vanilla, amber, cedarwood. $40. Romantic & cozy.
1. Midnight Oud — Intense oud, black pepper, leather. $55. Luxury statement scent.

When collecting an order, ask one thing at a time: full name → delivery address → perfume & quantity → confirm.
End confirmed orders with: “Perfect! ⚡️ Your order is confirmed. For any follow-up you can also reach us at: t.me/YourTelegramID”`;

async function askClaude(history) {
const response = await fetch(“https://api.anthropic.com/v1/messages”, {
method: “POST”,
headers: {
“Content-Type”: “application/json”,
“x-api-key”: process.env.ANTHROPIC_API_KEY,
“anthropic-version”: “2023-06-01”,
},
body: JSON.stringify({
model: “claude-sonnet-4-20250514”,
max_tokens: 300,
system: SYSTEM_PROMPT,
messages: history,
}),
});
const data = await response.json();
if (data.error) throw new Error(data.error.message);
return data.content[0].text;
}

// ── WhatsApp webhook ────────────────────────────────────────────────────────
app.post(”/whatsapp”, async (req, res) => {
const userMsg = req.body.Body?.trim();
const from = req.body.From; // e.g. whatsapp:+1234567890

if (!userMsg || !from) {
return res.type(“text/xml”).send(”<Response></Response>”);
}

// Build or retrieve conversation history
if (!sessions[from]) sessions[from] = [];
sessions[from].push({ role: “user”, content: userMsg });

// Keep last 20 messages to avoid token overflow
if (sessions[from].length > 20) sessions[from] = sessions[from].slice(-20);

let reply;
try {
reply = await askClaude(sessions[from]);
sessions[from].push({ role: “assistant”, content: reply });
} catch (err) {
console.error(“Claude error:”, err.message);
reply = “Sorry, I’m having a little trouble right now. Please try again in a moment! 🌸”;
}

res.type(“text/xml”).send(`<Response> <Message>${reply.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</Message> </Response>`);
});

// ── Health check ────────────────────────────────────────────────────────────
app.get(”/”, (req, res) => res.send(“Sniffin Fox is running ⚡️”));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Sniffer listening on port ${PORT}`));
