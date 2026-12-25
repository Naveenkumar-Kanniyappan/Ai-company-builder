import asyncio
import smtplib
from email.message import EmailMessage
import httpx
from app.config import settings

async def notify_founder(subject: str, message: str) -> dict:
    results = {"telegram": "not_configured", "email": "not_configured"}
    if settings.telegram_bot_token and settings.telegram_chat_id:
        try:
            async with httpx.AsyncClient(timeout=10) as client:
                response = await client.post(
                    f"https://api.telegram.org/bot{settings.telegram_bot_token}/sendMessage",
                    json={"chat_id": settings.telegram_chat_id, "text": f"{subject}\n\n{message}"})
                response.raise_for_status()
            results["telegram"] = "sent"
        except httpx.HTTPError:
            results["telegram"] = "failed"
    if settings.smtp_host and settings.notification_email:
        def send_email():
            email = EmailMessage()
            email["Subject"] = subject
            email["From"] = settings.smtp_username or settings.notification_email
            email["To"] = settings.notification_email
            email.set_content(message)
            with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as smtp:
                smtp.starttls()
                if settings.smtp_username:
                    smtp.login(settings.smtp_username, settings.smtp_password)
                smtp.send_message(email)
        try:
            await asyncio.to_thread(send_email)
            results["email"] = "sent"
        except (OSError, smtplib.SMTPException):
            results["email"] = "failed"
    return results
