import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { Public } from '../../common/decorators/public.decorator.js';
import { ContactService } from './contact.service.js';
import { CreateContactMessageDto } from './dto/create-contact-message.dto.js';

@Controller('contact')
export class ContactController {
  constructor(private readonly contactService: ContactService) {}

  /**
   * Public contact form. Messages are stored in the platform admin inbox
   * (/admin/messages). No email is sent, so this works without SMTP. The
   * endpoint is rate-limited in main.ts (5 submissions/hour/IP).
   */
  @Post()
  @Public()
  @HttpCode(HttpStatus.CREATED)
  async submit(@Body() dto: CreateContactMessageDto) {
    return this.contactService.create(dto);
  }
}
