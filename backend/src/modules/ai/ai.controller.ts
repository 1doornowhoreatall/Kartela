import { Controller, Post, Body, BadRequestException, UseInterceptors } from '@nestjs/common';
import { AiService } from './ai.service.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '@prisma/client';
import { RequireFeature } from '../../common/decorators/require-feature.decorator.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';

const MAX_TEXT_LENGTH = 5000;

@RequireFeature('ai_assist')
@UseInterceptors(TenantInterceptor, AuditInterceptor)
@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('translate')
  @Roles(UserRole.DOCTOR, UserRole.CLINIC_OWNER)
  async translate(
    @Body('text') text: string,
    @Body('target_lang') targetLang: 'sq' | 'en',
    @Body('patient_name') patientName?: string,
    @Body('national_id') nationalId?: string,
    @Body('phone') phone?: string,
  ) {
    if (!text || text.length > MAX_TEXT_LENGTH) {
      throw new BadRequestException('Text is required and must be 5000 characters or fewer');
    }

    // 1. De-identify patient personal health information (PHI)
    const { deIdentifiedText, tokens } = this.aiService.deIdentify(text, patientName, nationalId, phone);

    // 2. Perform translation on the anonymized clinical text
    const translatedDeIdentified = await this.aiService.translateNote(deIdentifiedText, targetLang || 'en');

    // 3. Re-identify details back to display to the physician client
    const result = this.aiService.reIdentify(translatedDeIdentified, tokens);

    return { translated_text: result };
  }

  @Post('generate-soap')
  @Roles(UserRole.DOCTOR, UserRole.CLINIC_OWNER)
  async generateSoap(@Body('bullet_points') bulletPoints: string) {
    if (!bulletPoints || bulletPoints.length > MAX_TEXT_LENGTH) {
      throw new BadRequestException('Bullet points are required and must be 5000 characters or fewer');
    }
    const soap = await this.aiService.generateSoap(bulletPoints || '');
    return soap;
  }

  @Post('check-prescriptions')
  @Roles(UserRole.DOCTOR, UserRole.CLINIC_OWNER)
  async checkPrescriptions(@Body('medications') medications: string[]) {
    if (!medications || !Array.isArray(medications)) {
      throw new BadRequestException('Medications array is required');
    }
    const alerts = await this.aiService.checkPrescriptions(medications || []);
    return alerts;
  }
}
