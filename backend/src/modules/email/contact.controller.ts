import { Controller, Post, Body, HttpCode, HttpStatus, Logger } from '@nestjs/common';
import { Public } from '../../common/decorators/public.decorator.js';
import { EmailService } from './email.service.js';
import { IsEmail, IsString, IsOptional, IsIn } from 'class-validator';

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

class ContactFormDto {
  @IsString()
  first_name!: string;

  @IsString()
  last_name!: string;

  @IsEmail()
  email!: string;

  @IsOptional()
  @IsString()
  organization?: string;

  @IsOptional()
  @IsIn(['General inquiry', 'Demo request', 'Technical support', 'Pricing information', 'Partnership'])
  inquiry_type?: string;

  @IsString()
  message!: string;
}

@Controller('contact')
export class ContactController {
  private readonly logger = new Logger(ContactController.name);

  constructor(private readonly emailService: EmailService) {}

  @Post()
  @Public()
  @HttpCode(HttpStatus.OK)
  async submitContactForm(@Body() dto: ContactFormDto) {
    const subject = `[Kartela.al Contact] ${escapeHtml(dto.inquiry_type || 'General inquiry')} from ${escapeHtml(dto.first_name)} ${escapeHtml(dto.last_name)}`;
    const html = `
      <h2>New Contact Form Submission</h2>
      <table style="border-collapse: collapse; width: 100%;">
        <tr><td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">Name</td><td style="padding: 8px; border: 1px solid #ddd;">${escapeHtml(dto.first_name)} ${escapeHtml(dto.last_name)}</td></tr>
        <tr><td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">Email</td><td style="padding: 8px; border: 1px solid #ddd;">${escapeHtml(dto.email)}</td></tr>
        ${dto.organization ? `<tr><td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">Organization</td><td style="padding: 8px; border: 1px solid #ddd;">${escapeHtml(dto.organization)}</td></tr>` : ''}
        <tr><td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">Inquiry Type</td><td style="padding: 8px; border: 1px solid #ddd;">${escapeHtml(dto.inquiry_type || 'General inquiry')}</td></tr>
        <tr><td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">Message</td><td style="padding: 8px; border: 1px solid #ddd;">${escapeHtml(dto.message)}</td></tr>
      </table>
    `;

    try {
      await this.emailService.sendMail('support@kartela.al', subject, html);
      this.logger.log(`Contact form submission from ${escapeHtml(dto.email)}`);
    } catch (err: any) {
      this.logger.warn(`Contact form email failed, logging instead: ${err.message}`);
    }

    return { success: true, message: 'Thank you for contacting us. We will get back to you soon.' };
  }
}
