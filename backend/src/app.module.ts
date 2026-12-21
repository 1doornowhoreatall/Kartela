import { Module, MiddlewareConsumer, NestModule } from '@nestjs/common';
import { APP_GUARD, APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module.js';
import { EmailModule } from './modules/email/email.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { PatientModule } from './modules/patient/patient.module.js';
import { EmrModule } from './modules/emr/emr.module.js';
import { BillingModule } from './modules/billing/billing.module.js';
import { PrescriptionModule } from './modules/prescription/prescription.module.js';
import { AiModule } from './modules/ai/ai.module.js';
import { AuditModule } from './modules/audit/audit.module.js';
import { AppointmentModule } from './modules/appointment/appointment.module.js';
import { UserModule } from './modules/user/user.module.js';
import { LabModule } from './modules/lab/lab.module.js';
import { TenantModule } from './modules/tenant/tenant.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { ReportsModule } from './modules/reports/reports.module.js';
import { FhirModule } from './modules/fhir/fhir.module.js';
import { IntegrationsModule } from './modules/integrations/integrations.module.js';
import { SubscriptionModule } from './modules/subscription/subscription.module.js';
import { WebhookModule } from './modules/webhook/webhook.module.js';
import { DocumentModule } from './modules/document/document.module.js';
import { NotificationModule } from './modules/notification/notification.module.js';
import { AdminModule } from './modules/admin/admin.module.js';
import { ImagingModule } from './modules/imaging/imaging.module.js';
import { InventoryModule } from './modules/inventory/inventory.module.js';
import { TelemedicineModule } from './modules/telemedicine/telemedicine.module.js';
import { HelpModule } from './modules/help/help.module.js';
import { SmsModule } from './modules/sms/sms.module.js';
import { AvailabilityModule } from './modules/availability/availability.module.js';
import { BlogModule } from './modules/blog/blog.module.js';
import { RedisModule } from './redis/redis.module.js';
import { CronModule } from './modules/cron/cron.module.js';
import { BookingModule } from './modules/booking/booking.module.js';
import { QueueModule } from './modules/queue/queue.module.js';
import { RecallModule } from './modules/recall/recall.module.js';
import { RecurringModule } from './modules/recurring/recurring.module.js';
import { IntakeModule } from './modules/intake/intake.module.js';
import { PaymentPlanModule } from './modules/payment-plan/payment-plan.module.js';
import { ConsentModule } from './modules/consent/consent.module.js';
import { MedicationModule } from './modules/medication/medication.module.js';
import { ContactModule } from './modules/contact/contact.module.js';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard.js';
import { RolesGuard } from './common/guards/rbac.guard.js';
import { TenantHeaderGuard } from './common/guards/tenant-header.guard.js';
import { SubscriptionGuard } from './common/guards/subscription.guard.js';
import { PrismaExceptionFilter } from './common/filters/prisma-exception.filter.js';
import { ResponseTransformInterceptor } from './common/interceptors/response-transform.interceptor.js';
import { RequestIdMiddleware } from './common/middleware/request-id.middleware.js';
import { RequestLoggerMiddleware } from './common/middleware/request-logger.middleware.js';
import { XssSanitizeMiddleware } from './common/middleware/xss-sanitize.middleware.js';
import { EnvValidationService } from './config/env-validation.service.js';
import { CacheInvalidateInterceptor } from './common/interceptors/cache-invalidate.interceptor.js';
import configuration from './config/configuration.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      envFilePath: ['.env'],
    }),
    PrismaModule,
    RedisModule,
    EmailModule,
    AuditModule,
    AuthModule,
    PatientModule,
    EmrModule,
    BillingModule,
    PrescriptionModule,
    AiModule,
    AppointmentModule,
    UserModule,
    LabModule,
    TenantModule,
    HealthModule,
    ReportsModule,
    FhirModule,
    IntegrationsModule,
    SubscriptionModule,
    WebhookModule,
    DocumentModule,
    NotificationModule,
    SmsModule,
    AvailabilityModule,
    BlogModule,
    AdminModule,
    TelemedicineModule,
    ImagingModule,
    InventoryModule,
    HelpModule,
    CronModule,
    BookingModule,
    QueueModule,
    RecallModule,
    RecurringModule,
    IntakeModule,
    PaymentPlanModule,
    ConsentModule,
    MedicationModule,
    ContactModule,
  ],
  providers: [
    EnvValidationService,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: TenantHeaderGuard },
    { provide: APP_GUARD, useClass: SubscriptionGuard },
    { provide: APP_FILTER, useClass: PrismaExceptionFilter },
    { provide: APP_INTERCEPTOR, useClass: ResponseTransformInterceptor },
    { provide: APP_INTERCEPTOR, useClass: CacheInvalidateInterceptor },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(RequestIdMiddleware, RequestLoggerMiddleware, XssSanitizeMiddleware)
      .forRoutes('*');
  }
}
