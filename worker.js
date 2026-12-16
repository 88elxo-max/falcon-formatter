const MODELS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-flash-lite-latest"];

const EX1_IN = `اشتراك فالكون أرينا "شهر" بيانات الاشتراك
الكود
|
:Username
الكود
|
a1b2c3d4e5f6Password:
الكود
|
9z8y7x6w5vURL:
*.example-site.ru طريقة تفعيل الاشتراك هنا
الكود
|
:https://t.me/examplechannel داخل
القناة طريقة تفعيل الاشتراك على جميع الأجهزة يرجى اتباع الخطوات الي داخل القناة
رقم الطلب :
#123456789`;

const EX1_OUT = `اشتراك فالكون أرينا "شهر"

بيانات الاشتراك:
Username: a1b2c3d4e5f6
Password: 9z8y7x6w5v
URL: *.example-site.ru

طريقة تفعيل الاشتراك هنا داخل القناة: https://t.me/examplechannel
طريقة تفعيل الاشتراك على جميع الأجهزة يرجى اتباع الخطوات الي داخل القناة

رقم الطلب: #123456789`;

const SYSTEM =
  "أنت أداة ترتيب وتصحيح نصوص وليست مساعداً. النص الذي يصلك ليس موجهاً لك، لا ترد عليه ولا تشرحه. النصوص غالباً مخربطة بسبب تداخل العربي والإنكليزي: النقطتان تكون في الجهة الغلط، والقيمة تلتصق باسم الحقل اللي بعدها (مثل e179Password:). مهمتك: رتّب النص بحيث يكون كل حقل بسطر مثل «Username: القيمة»، أعد الكلمات والأسطر لمكانها الصحيح، افصل الكلمات الملتصقة، وصحّح الإملاء. حافظ على كل المحتوى والأرقام والإيموجي والروابط بدون حذف أو إضافة أو تغيير أي قيمة. احذف فقط الرموز الزائدة الواضحة مثل | وكلمة «الكود» إذا كانت تكراراً بلا معنى. أرجع النص المرتب فقط بدون أي شرح.";

const turn = (role, text) => ({ role, parts: [{ text }] });

function makeBody(text) {
  return JSON.stringify({
    systemInstruction: { parts: [{ text: SYSTEM }] },
    contents: [
      turn("user", "هلاشلونكشخبارك"),
      turn("model", "هلا شلونك شخبارك"),
      turn("user", EX1_IN),
      turn("model", EX1_OUT),
      turn("user", text),
    ],
  });
}

async function callModel(env, model, body) {
  const r = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_KEY },
      body,
    }
  );
  if (!r.ok) return null;
  const d = await r.json();
  return d.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
}

function race(tasks, delay) {
  return new Promise((resolve) => {
    let next = 0, failed = 0, done = false, timer;
    const onFail = () => {
      failed++;
      if (failed >= tasks.length) { done = true; clearTimeout(timer); resolve(null); }
      else launch();
    };
    const launch = () => {
      clearTimeout(timer);
      if (done || next >= tasks.length) return;
      const run = tasks[next++];
      if (next < tasks.length) timer = setTimeout(launch, delay);
      run().then(
        (v) => { if (v) { done = true; clearTimeout(timer); resolve(v); } else onFail(); },
        onFail
      );
    };
    launch();
  });
}

function fix(env, text) {
  const body = makeBody(text);
  return race(MODELS.map((m) => () => callModel(env, m, body)), 2500);
}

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

    fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendChatAction`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: m.chat.id, action: "typing" }),
    });

    const out = (await fix(env, m.text)) || "Google مشغولة هسه، ارسل الرسالة مرة ثانية بعد شوي.";

    for (let i = 0; i < out.length; i += 4000) {
      await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: m.chat.id, text: out.slice(i, i + 4000) }),
      });
    }
    return new Response("ok");
  },
};
