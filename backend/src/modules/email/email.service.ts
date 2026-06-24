import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

@Injectable()
export class EmailService implements OnModuleInit {
  private transporter: any = null;
  private readonly logger = new Logger(EmailService.name);

  constructor(private readonly configService: ConfigService) {
    const host = configService.get<string>('smtp.host');
    if (host) {
      this.transporter = nodemailer.createTransport({
        host,
        port: configService.get<number>('smtp.port', 587),
        secure: configService.get<number>('smtp.port') === 465,
        auth: {
          user: configService.get<string>('smtp.user', ''),
          pass: configService.get<string>('smtp.pass', ''),
        },
        tls: {
          rejectUnauthorized: false,
        },
      });
    } else {
      this.logger.error('SMTP host is not configured. Email features will NOT work.');
    }
  }

  async onModuleInit() {
    if (this.transporter) {
      try {
        await this.transporter.verify();
        this.logger.log('SMTP connection verified successfully.');
      } catch (err: any) {
        this.logger.error(`SMTP connection verification failed: ${err.message}`, err.stack);
      }
    }
  }

  private get frontendUrl(): string {
    return (
      this.configService.get<string>('frontend.origin') ||
      this.configService.get<string>('FRONTEND_URL') ||
      'https://kartela.al'
    );
  }

  private get fromAddress(): string {
    return this.configService.get<string>('smtp.from', 'noreply@kartela.al');
  }

  async sendVerificationEmail(to: string, token: string): Promise<void> {
    const verifyUrl = `${this.frontendUrl}/verify-email?token=${token}`;

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background: linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%); padding: 32px; border-radius: 12px 12px 0 0;">
          <h1 style="color: white; margin: 0; font-size: 24px;">Kartela.al — Verifiko Email-in</h1>
          <p style="color: rgba(255,255,255,0.9); margin: 8px 0 0;">Verify your clinic registration</p>
        </div>
        <div style="background: white; border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 12px 12px; padding: 32px;">
          <p style="color: #334155; font-size: 16px; line-height: 1.6;">
            Thank you for registering your clinic on Kartela.al. Please verify your email address by clicking the button below:
          </p>
          <div style="text-align: center; margin: 28px 0;">
            <a href="${verifyUrl}" style="display: inline-block; background: #0ea5e9; color: white; text-decoration: none; padding: 14px 40px; border-radius: 10px; font-weight: 600;">
              Verifiko Email-in
            </a>
          </div>
          <p style="color: #94a3b8; font-size: 14px;">
            Or copy this link:<br>
            <a href="${verifyUrl}" style="color: #0ea5e9;">${verifyUrl}</a>
          </p>
          <p style="color: #94a3b8; font-size: 13px; margin-top: 24px; border-top: 1px solid #f1f5f9; padding-top: 16px;">
            This link expires in 24 hours. If you did not create this account, please ignore this email.
          </p>
        </div>
        <div style="text-align: center; padding: 24px;">
          <p style="color: #94a3b8; font-size: 12px;">
            Kartela.al &mdash; Albanian Healthcare EMR Platform
          </p>
        </div>
      </div>
    `;

    try {
      await this.sendMail(to, 'Verifiko email-in tënd — Kartela.al', html);
    } catch (err: any) {
      this.logger.error(`[Verification Fallback Log] Failed to send email to ${to}: ${err.message}. Verification URL: ${verifyUrl}`);
      throw err;
    }
  }

  async sendPasswordResetEmail(to: string, resetToken: string): Promise<void> {
    const resetUrl = `${this.frontendUrl}/reset-password?token=${resetToken}`;

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 32px;">
          <h1 style="color: #0f172a; margin: 0 0 16px; font-size: 22px;">Rivendos Fjalëkalimin</h1>
          <p style="color: #475569; font-size: 15px; line-height: 1.6;">
            You requested a password reset for your Kartela.al account. Click the button below to set a new password:
          </p>
          <div style="text-align: center; margin: 24px 0;">
            <a href="${resetUrl}" style="display: inline-block; background: #0ea5e9; color: white; text-decoration: none; padding: 14px 36px; border-radius: 10px; font-weight: 600;">
              Rivendos Fjalëkalimin
            </a>
          </div>
          <p style="color: #94a3b8; font-size: 13px;">
            If you did not request this, please ignore this email. The link expires in 1 hour.
          </p>
        </div>
        <div style="text-align: center; padding: 20px;">
          <p style="color: #94a3b8; font-size: 12px;">
            Kartela.al &mdash; Albanian Healthcare EMR Platform
          </p>
        </div>
      </div>
    `;

    try {
      await this.sendMail(to, 'Rivendos fjalëkalimin — Kartela.al', html);
    } catch (err: any) {
      this.logger.error(`[Password Reset Fallback Log] Failed to send email to ${to}: ${err.message}. Reset URL: ${resetUrl}`);
      throw err;
    }
  }

  async sendMail(to: string, subject: string, html: string): Promise<void> {
    if (!this.transporter) {
      const msg = `SMTP not configured. Email to "${to}" skipped. Subject: "${subject}"`;
      this.logger.error(msg);
      throw new Error(msg);
    }

    let attempts = 0;
    const maxAttempts = 2;

    while (attempts < maxAttempts) {
      try {
        await this.transporter.sendMail({
          from: `Kartela.al <${this.fromAddress}>`,
          to,
          subject,
          html,
        });
        this.logger.log(`Email sent to ${to}: ${subject}`);
        return;
      } catch (err: any) {
        attempts++;
        if (attempts >= maxAttempts) {
          this.logger.error(`Failed to send email to ${to} after ${attempts} attempts: ${err.message}`, err.stack);
          throw err;
        }
        this.logger.warn(`Failed to send email to ${to} (attempt ${attempts}): ${err.message}. Retrying in 3s...`);
        await new Promise((resolve) => setTimeout(resolve, 3000));
      }
    }
  }

  // ── Transactional Email Templates ───────────────────────────────────

  private baseTemplate(title: string, body: string): string {
    return `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto"><div style="background:linear-gradient(135deg,#0ea5e9,#0284c7);padding:28px;border-radius:12px 12px 0 0"><h1 style="color:#fff;margin:0;font-size:20px">${title}</h1></div><div style="background:#fff;border:1px solid #e2e8f0;border-top:none;border-radius:0 0 12px 12px;padding:28px">${body}</div><div style="text-align:center;padding:20px"><p style="color:#94a3b8;font-size:12px;margin:0">Kartela.al — Platforma Mjekesore Shqiptare</p></div></div>`;
  }

  async sendAppointmentConfirmation(to: string, patientName: string, doctorName: string, dateTime: string, clinicName: string): Promise<void> {
    const body = `<p style="color:#334155;font-size:15px">Pershendetje,</p><p style="color:#334155;font-size:15px">Nje takim i ri eshte rezervuar ne <strong>${clinicName}</strong>.</p><div style="background:#f0f9ff;border-radius:10px;padding:16px;margin:20px 0"><p style="margin:4px 0;color:#334155;font-size:13px">Pacienti: <strong>${patientName}</strong></p><p style="margin:4px 0;color:#334155;font-size:13px">Doktori: <strong>${doctorName}</strong></p><p style="margin:4px 0;color:#334155;font-size:13px">Data & Ora: <strong>${dateTime}</strong></p></div>`;
    await this.sendMail(to, `Takim i ri — ${clinicName}`, this.baseTemplate('Takim i Rezervuar', body));
  }

  async sendInvoiceEmail(to: string, patientName: string, amount: string, invoiceNumber: string, clinicName: string): Promise<void> {
    const body = `<p style="color:#334155;font-size:15px">Pershendetje,</p><p style="color:#334155;font-size:15px">Nje fature e re eshte krijuar nga <strong>${clinicName}</strong>.</p><div style="background:#f8fafc;border-radius:10px;padding:16px;margin:20px 0"><p style="margin:4px 0;color:#334155;font-size:13px">Pacienti: <strong>${patientName}</strong></p><p style="margin:4px 0;color:#334155;font-size:13px">Fatura Nr: <strong>${invoiceNumber}</strong></p><p style="margin:4px 0;color:#0ea5e9;font-size:18px;font-weight:700">Shuma: ${amount} Lek</p></div>`;
    await this.sendMail(to, `Fature e Re — ${clinicName}`, this.baseTemplate('Fature e Re', body));
  }

  async sendWelcomeEmail(to: string, clinicName: string): Promise<void> {
    const frontendUrl = this['frontendUrl'] || 'https://kartela.al';
    const body = `<p style="color:#334155;font-size:15px">Mire se vini ne <strong>Kartela EMR</strong>!</p><p style="color:#334155;font-size:15px">Klinika juaj <strong>${clinicName}</strong> eshte regjistruar me sukses me akses te plote.</p><div style="text-align:center;margin:24px 0"><a href="${frontendUrl}/login" style="display:inline-block;background:#0ea5e9;color:#fff;text-decoration:none;padding:14px 40px;border-radius:10px;font-weight:600">Hyni ne Platforme</a></div>`;
    await this.sendMail(to, `Mire se vini ne Kartela.al — ${clinicName}`, this.baseTemplate('Mire se vini!', body));
  }

  async sendPrescriptionEmail(to: string, patientName: string, doctorName: string, clinicName: string): Promise<void> {
    const body = `<p style="color:#334155;font-size:15px">Pershendetje,</p><p style="color:#334155;font-size:15px">Nje recete e re eshte krijuar dhe firmosur ne <strong>${clinicName}</strong>.</p><div style="background:#f0f9ff;border-radius:10px;padding:16px;margin:20px 0"><p style="margin:4px 0;color:#334155;font-size:13px">Pacienti: <strong>${patientName}</strong></p><p style="margin:4px 0;color:#334155;font-size:13px">Doktori: <strong>${doctorName}</strong></p></div>`;
    await this.sendMail(to, `Recete e Re — ${clinicName}`, this.baseTemplate('Recete e Re', body));
  }

  async sendLabResultEmail(to: string, patientName: string, testName: string, clinicName: string): Promise<void> {
    const body = `<p style="color:#334155;font-size:15px">Pershendetje,</p><p style="color:#334155;font-size:15px">Nje rezultat laboratori eshte gati ne <strong>${clinicName}</strong>.</p><div style="background:#f0fdf4;border-radius:10px;padding:16px;margin:20px 0"><p style="margin:4px 0;color:#334155;font-size:13px">Pacienti: <strong>${patientName}</strong></p><p style="margin:4px 0;color:#334155;font-size:13px">Analiza: <strong>${testName}</strong></p></div>`;
    await this.sendMail(to, `Rezultat Laboratori — ${clinicName}`, this.baseTemplate('Rezultati Gati', body));
  }
}
