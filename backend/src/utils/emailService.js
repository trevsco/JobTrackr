const { Resend } = require("resend");

const escapeHtml = (str = "") =>
  String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

const sendVerificationEmail = async (email, name, token) => {
  const apiUrl = process.env.API_URL || "http://localhost:5000";
  const verificationUrl = `${apiUrl}/api/auth/verify-email?token=${encodeURIComponent(token)}`;

  if (!process.env.RESEND_API_KEY) {
    if (process.env.NODE_ENV !== "test") {
      console.info(`[Dev Email Fallback] Verification URL for ${email}: ${verificationUrl}`);
    }
    return { skipped: true, verificationUrl };
  }

  const resend = new Resend(process.env.RESEND_API_KEY);
  const safeName = escapeHtml(name);

  await resend.emails.send({
    from: process.env.EMAIL_FROM || "JobTrackr <onboarding@resend.dev>",
    to: email,
    subject: "Verify your JobTrackr account",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h1 style="color: #3b82f6;">JobTrackr</h1>
        <h2>Hey ${safeName}, welcome aboard!</h2>
        <p>Thanks for signing up. Just one more step — verify your email address to activate your account.</p>
        <a href="${verificationUrl}"
           style="display: inline-block; background: #3b82f6; color: white; padding: 12px 24px;
                  border-radius: 8px; text-decoration: none; font-weight: bold; margin: 20px 0;">
          Verify My Email
        </a>
        <p style="color: #64748b; font-size: 14px;">If you didn't create an account, ignore this email.</p>
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;">
        <p style="color: #94a3b8; font-size: 12px;">JobTrackr — Track your job hunt smarter.</p>
      </div>
    `,
  });

  return { skipped: false, verificationUrl };
};

module.exports = { sendVerificationEmail };
