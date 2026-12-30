"""Server-side email delivery via Resend API or SMTP TLS.

Security rule: Never log, print, or return verification codes or credentials.
"""

from email.message import EmailMessage
import logging
import smtplib
import ssl
import httpx

from app.core.config import get_settings

logger = logging.getLogger("qlearn.email")


def send_password_reset_email(to_email: str, code: str, expires_minutes: int = 15) -> bool:
    """Deliver a single-use password reset verification code over a configured channel.

    Returns True only when a real provider accepts the message.
    Returns False if email delivery is unconfigured or fails.
    """
    settings = get_settings()
    subject = "QLearn AI password recovery verification code"
    body_text = (
        "You requested a password reset for your QLearn AI account.\n\n"
        f"Your single-use verification code is: {code}\n\n"
        f"This code expires in {expires_minutes} minutes. "
        "If you did not request this reset, you can safely ignore this email."
    )

    if settings.resend_api_key.strip() and settings.resend_from_email.strip():
        try:
            res = httpx.post(
                "https://api.resend.com/emails",
                headers={
                    "Authorization": f"Bearer {settings.resend_api_key.strip()}",
                    "Content-Type": "application/json",
                },
                json={
                    "from": settings.resend_from_email.strip(),
                    "to": [to_email],
                    "subject": subject,
                    "text": body_text,
                },
                timeout=10.0,
            )
            if 200 <= res.status_code < 300:
                return True
            logger.warning("Resend email delivery failed with status=%s", res.status_code)
            return False
        except Exception as exc:
            logger.warning("Resend email delivery error=%s", type(exc).__name__)
            return False

    if settings.smtp_host.strip() and settings.smtp_from_email.strip():
        try:
            msg = EmailMessage()
            msg["Subject"] = subject
            msg["From"] = settings.smtp_from_email.strip()
            msg["To"] = to_email
            msg.set_content(body_text)

            if settings.smtp_port == 465:
                context = ssl.create_default_context()
                with smtplib.SMTP_SSL(settings.smtp_host.strip(), settings.smtp_port, context=context, timeout=10) as server:
                    if settings.smtp_username.strip():
                        server.login(settings.smtp_username.strip(), settings.smtp_password)
                    server.send_message(msg)
            elif settings.smtp_use_tls:
                context = ssl.create_default_context()
                with smtplib.SMTP(settings.smtp_host.strip(), settings.smtp_port, timeout=10) as server:
                    server.starttls(context=context)
                    if settings.smtp_username.strip():
                        server.login(settings.smtp_username.strip(), settings.smtp_password)
                    server.send_message(msg)
            else:
                with smtplib.SMTP(settings.smtp_host.strip(), settings.smtp_port, timeout=10) as server:
                    if settings.smtp_username.strip():
                        server.login(settings.smtp_username.strip(), settings.smtp_password)
                    server.send_message(msg)
            return True
        except Exception as exc:
            logger.warning("SMTP email delivery error=%s", type(exc).__name__)
            return False

    return False
