import { initializeApp } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, onAuthStateChanged, signOut }
  from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";
import { firebaseConfig } from "./firebase-config.js";

const auth = getAuth(initializeApp(firebaseConfig));
const $ = (id) => document.getElementById(id);
let history = [];

onAuthStateChanged(auth, (user) => {
  $("auth").hidden = !!user;
  $("chat").hidden = !user;
  history = [];
  $("messages").replaceChildren();
  if (user) addMessage("assistant", "Hi! Ask me anything.");
});

$("auth-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("auth-error").textContent = "";
  const action = e.submitter?.value === "signup" ? createUserWithEmailAndPassword : signInWithEmailAndPassword;
  try {
    await action(auth, $("email").value, $("password").value);
    e.target.reset();
  } catch (err) {
    const messages = {
      "auth/email-already-in-use": "That email already has an account. Log in instead.",
      "auth/invalid-credential": "Wrong email or password."
    };
    $("auth-error").textContent = messages[err.code] || err.message;
  }
});

$("logout").addEventListener("click", () => signOut(auth));

function addMessage(role, text) {
  const div = document.createElement("div");
  div.className = `msg ${role}`;
  div.textContent = text;
  $("messages").append(div);
  $("messages").scrollTop = $("messages").scrollHeight;
  return div;
}

$("chat-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = $("prompt").value.trim();
  if (!text || $("send").disabled) return;
  $("prompt").value = "";
  $("send").disabled = true;
  addMessage("user", text);
  const bubble = addMessage("assistant", "Thinking...");
  const current = history;
  const messages = [...current, { role: "user", content: text }].slice(-10);
  try {
    const token = await auth.currentUser.getIdToken();
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ messages })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    bubble.textContent = data.reply;
    current.push({ role: "user", content: text }, { role: "assistant", content: data.reply });
  } catch (err) {
    bubble.textContent = "Could not get a reply: " + err.message;
  }
  $("send").disabled = false;
  $("messages").scrollTop = $("messages").scrollHeight;
});
