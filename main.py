
import os
import re
from telegram import Update
from telegram.ext import (
    Application,
    CommandHandler,
    MessageHandler,
    ContextTypes,
    filters,
)

def format_message(text):
    text = text.strip()

    # Keep URLs and codes unchanged
    lines = [line.strip() for line in text.splitlines()]

    # Remove excessive empty lines
    cleaned = []
    for line in lines:
        if line or (cleaned and cleaned[-1]):
            cleaned.append(line)

    text = "\n".join(cleaned)

    # Organize common labels
    replacements = {
        "username:": "👤 Username:",
        "password:": "🔐 Password:",
        "url:": "🔗 URL:",
        "رقم الطلب:": "🧾 رقم الطلب:",
        "بيانات الاشتراك": "🃏 بيانات الاشتراك",
    }

    for old, new in replacements.items():
        text = re.sub(
            re.escape(old),
            new,
            text,
            flags=re.IGNORECASE
        )

    text = re.sub(r"\n{3,}", "\n\n", text)

    return text

async def start(update: Update, context: ContextTypes.DEFAULT_TYPE):
    await update.message.reply_text(
        "أهلاً بك في Falcon Formatter!\n\n"
        "أرسل أي رسالة وسأرتبها لك تلقائياً."
    )

async def handle_message(update: Update, context: ContextTypes.DEFAULT_TYPE):
    original = update.message.text

    if not original:
        return

    result = format_message(original)

    if len(result) > 4000:
        await update.message.reply_text(
            "الرسالة طويلة جداً، يرجى تقسيمها."
        )
        return

    await update.message.reply_text(result)

def main():
    token = os.getenv("BOT_TOKEN")

    if not token:
        raise RuntimeError("BOT_TOKEN is missing")

    app = Application.builder().token(token).build()

    app.add_handler(CommandHandler("start", start))
    app.add_handler(
        MessageHandler(filters.TEXT & ~filters.COMMAND, handle_message)
    )

    print("Falcon Formatter is running...")
    app.run_polling()

if __name__ == "__main__":
    main()
