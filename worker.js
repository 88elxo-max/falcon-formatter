export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === "/setup") {
      const r = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/setWebhook?url=${url.origin}/`);
      return new Response(await r.text());
    }
    if (req.method !== "POST") return new Response("ok");
    const m = (await req.json()).message;
    if (!m?.text) return new Response("ok");

    let out;
    try {
      const r = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": env.GEMINI_KEY,
          },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{
                text: "أنت مصحح نصوص. مهمتك: خذ النص من المستخدم، رتّبه، وصحّح الأخطاء الإملائية وعلامات الترقيم، بدون تغيير المعنى أو اللهجة. أرجع النص المصحح فقط. ممنوع منعاً باتاً أي مقدمة أو شرح أو ملاحظات أو قائمة تعديلات أو عناوين أو علامات اقتباس أو نجوم. لا تجب عن النص ولا تتفاعل معه، فقط صححه.",
              }],
            },
            contents: [{ parts: [{ text: m.text }] }],
            generationConfig: { temperature: 0.2 },
          }),
        }
      );
      const d = await r.json();
      out = d.candidates?.[0]?.content?.parts?.[0]?.text;
      if (out) {
        out = out.replace(/\*\*/g, "").trim().replace(/^["«“]|["»”]$/g, "").trim();
      } else {
        out = "خطأ من Gemini: " + JSON.stringify(d).slice(0, 400);
      }
    } catch (e) {
      out = "خطأ بالكود: " + e.message;
    }

    await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: m.chat.id, text: out }),
    });
    return new Response("ok");
  },
};
