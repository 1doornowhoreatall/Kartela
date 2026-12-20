import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { AiService } from './ai.service.js';

describe('AiService', () => {
  let service: AiService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AiService,
        // AiService reads 'ai.geminiApiKey' via ConfigService; undefined key
        // exercises the local fallback paths the tests assert on.
        { provide: ConfigService, useValue: { get: jest.fn().mockReturnValue(undefined) } },
      ],
    }).compile();

    service = module.get<AiService>(AiService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('deIdentify & reIdentify', () => {
    it('should anonymize and restore patient details correctly', () => {
      const text = 'Pacienti Bledar Hoxha me NID I80514123A ka telefon +355691234567.';
      const patientName = 'Bledar Hoxha';
      const nationalId = 'I80514123A';
      const phone = '+355691234567';

      const { deIdentifiedText, tokens } = service.deIdentify(text, patientName, nationalId, phone);

      expect(deIdentifiedText).not.toContain(patientName);
      expect(deIdentifiedText).not.toContain(nationalId);
      expect(deIdentifiedText).not.toContain(phone);

      const reIdentifiedText = service.reIdentify(deIdentifiedText, tokens);
      expect(reIdentifiedText).toBe(text);
    });
  });

  describe('checkPrescriptions', () => {
    it('should flag ACE inhibitor and NSAID interactions', async () => {
      const medications = ['Lisinopril 10mg', 'Ibuprofen 400mg'];
      const result = await service.checkPrescriptions(medications);

      expect(result.safe).toBe(false);
      expect(result.warnings.length).toBeGreaterThan(0);
      expect(result.warnings[0]).toContain('ACE-Inhibitorëve');
    });

    it('should be safe for simple pain relievers', async () => {
      const medications = ['Paracetamol 500mg'];
      const result = await service.checkPrescriptions(medications);

      expect(result.safe).toBe(true);
      expect(result.warnings.length).toBe(0);
    });
  });
});
