import nodemailer from "nodemailer";

export async function sendResetCodeEmail(toEmail: string, resetCode: string, resetLink: string) {
  const host = process.env.SMTP_HOST || "smtp.gmail.com";
  const port = parseInt(process.env.SMTP_PORT || "465");
  const user = process.env.SMTP_USER || process.env.EMAIL_USER;
  const pass = process.env.SMTP_PASS || process.env.EMAIL_PASS;

  if (!user || !pass) {
    console.warn("⚠️ SMTP credentials not configured (SMTP_USER / SMTP_PASS). Reset code is:", resetCode);
    return { sent: false, code: resetCode };
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 16px; background-color: #ffffff;">
      <div style="text-align: center; margin-bottom: 24px;">
        <h2 style="color: #4f46e5; margin: 0; font-size: 24px; font-weight: 800;">ConnectUs</h2>
        <p style="color: #64748b; font-size: 13px; margin-top: 4px;">Password Reset Verification</p>
      </div>
      
      <p style="color: #334155; font-size: 15px; line-height: 1.5;">Hello,</p>
      <p style="color: #334155; font-size: 14px; line-height: 1.6;">
        We received a request to reset the password for your ConnectUs account. Use the 6-digit verification code below to set a new password:
      </p>

      <div style="text-align: center; margin: 28px 0;">
        <div style="display: inline-block; letter-spacing: 8px; font-size: 32px; font-weight: 800; color: #4f46e5; background: #eef2ff; border: 1px dashed #6366f1; padding: 12px 28px; border-radius: 12px;">
          ${resetCode}
        </div>
      </div>

      <div style="text-align: center; margin-bottom: 24px;">
        <a href="${resetLink}" style="display: inline-block; background-color: #4f46e5; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 600; padding: 12px 24px; border-radius: 10px;">
          Reset Password Directly
        </a>
      </div>

      <p style="color: #ef4444; font-size: 13px; font-weight: 600; text-align: center;">
        ⏳ This code expires in 20 minutes.
      </p>
      
      <hr style="border: 0; border-top: 1px solid #f1f5f9; margin: 24px 0;" />
      
      <p style="color: #94a3b8; font-size: 12px; line-height: 1.5; text-align: center; margin: 0;">
        If you did not request a password reset, please ignore this email. Your account remains secure.
      </p>
    </div>
  `;

  await transporter.sendMail({
    from: `"ConnectUs" <${user}>`,
    to: toEmail,
    subject: `Your ConnectUs Password Reset Code: ${resetCode}`,
    html,
  });

  return { sent: true, code: resetCode };
}
