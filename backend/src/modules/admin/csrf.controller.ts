import { Controller, Get, Res, Req } from '@nestjs/common';
import { Public } from '../../common/decorators/public.decorator.js';
import * as crypto from 'node:crypto';
import type { Response, Request } from 'express';

/**
 * CSRF Token endpoint for admin SPA.
 * Returns a CSRF token and sets it as a double-submit cookie.
 */
@Controller('admin')
export class CsrfController {
  @Public()
  @Get('csrf-token')
  getCsrfToken(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    // Generate new token or reuse existing valid one
    const existingToken = req.cookies?.csrfToken;
    if (existingToken) {
      return { csrfToken: existingToken };
    }

    const token = crypto.randomBytes(32).toString('hex');

    res.cookie('csrfToken', token, {
      httpOnly: false, // Must be readable by JavaScript for double-submit
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 24 * 60 * 60 * 1000, // 24 hours
      path: '/api/v1/admin',
    });

    return { csrfToken: token };
  }
}
