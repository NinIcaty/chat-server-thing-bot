import express from "express";
import fetch from "node-fetch";
import { Firestore } from "@google-cloud/firestore";

const app = express();
app.use(express.json());

// 🔧 CONFIG — CHANGE THESE
const SERVER = "play.example.com"; // Minecraft server
const SPACE_ID = "spaces/AAAA123456"; // Google Chat space ID

const db = new Firestore();

/**
 * Cloud Scheduler hits this endpoint every minute
 */
app.get("/check", async (req, res) => {
  try {
    // Load previous state
    const docRef = db.collection("status").doc("minecraft");
    const snap = await docRef.get();
    const wasOnline = snap.exists ? snap.data().online : false;

    // Ping Minecraft server
    const api = `https://api.mcstatus.io/v2/status/java/${SERVER}`;
    const r = await fetch(api);
    const data = await r.json();
    const isOnline = data.online === true;

    // Save current state
    await docRef.set({ online: isOnline });

    // OFFLINE → ONLINE trigger
    if (!wasOnline && isOnline) {
      await fetch(
        `https://chat.googleapis.com/v1/${SPACE_ID}/messages`,
        {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${process.env.GOOGLE_OAUTH_ACCESS_TOKEN}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            text:
              `@all 🟢 **Minecraft server is ONLINE!**\n` +
              `🌍 ${SERVER}\n` +
              `👥 Players: ${data.players.online}/${data.players.max}`
          })
        }
      );
    }

    res.send("OK");
  } catch (err) {
    console.error(err);
    res.status(500).send("Error");
  }
});

app.listen(8080, () => console.log("Bot running"));

