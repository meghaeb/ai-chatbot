export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST" });

  try {
    // 1. Only logged-in Firebase users may use the Groq key
    const idToken = (req.headers.authorization || "").replace("Bearer ", "");
    if (!idToken) return res.status(401).json({ error: "Please log in" });
    const check = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${process.env.FIREBASE_API_KEY}`,
      { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idToken }) }
    );
    if (!check.ok) return res.status(401).json({ error: "Login could not be verified" });

    // 2. Accept only user/assistant messages of reasonable size
    const messages = (Array.isArray(req.body?.messages) ? req.body.messages : [])
      .filter((m) => ["user", "assistant"].includes(m?.role) && typeof m.content === "string")
      .slice(-10)
      .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));
    if (!messages.length) return res.status(400).json({ error: "Empty message" });

    // 3. Call Groq
    const groq = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
      body: JSON.stringify({
        model: process.env.GROQ_MODEL || "openai/gpt-oss-20b",
        messages: [{ role: "system", content: "You are a helpful assistant. Reply in plain text, concisely." }, ...messages],
        max_completion_tokens: 2048
      })
    });
    const data = await groq.json();
    if (!groq.ok) {
      console.error(data);
      return res.status(groq.status).json({ error: data.error?.message || "Groq request failed" });
    }
    return res.status(200).json({ reply: data.choices[0].message.content || "No reply, please try again." });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Server error" });
  }
}
