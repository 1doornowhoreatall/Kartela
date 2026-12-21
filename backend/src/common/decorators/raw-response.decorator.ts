import { SetMetadata } from '@nestjs/common';

export const RAW_RESPONSE_KEY = 'rawResponse';

/**
 * Marks a route to bypass the global ResponseTransformInterceptor envelope,
 * returning the handler's value verbatim. Used by the FHIR R4 interoperability
 * layer, which must emit raw FHIR resources (application/fhir+json) rather than
 * the app's { success, data, meta } envelope. Backward-compatible: routes
 * without this decorator are wrapped exactly as before.
 */
export const RawResponse = () => SetMetadata(RAW_RESPONSE_KEY, true);
