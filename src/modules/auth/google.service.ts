import { OAuth2Client } from 'google-auth-library';

import config from '../../config/index.js';
import ApiError from '../../common/utils/api-error.js';

export interface GoogleProfile {
  sub: string;
  email: string;
  emailVerified: boolean;
  name?: string;
  picture?: string;
}

export const verifyGoogleIdToken = async (idToken: string): Promise<GoogleProfile> => {
  const client = new OAuth2Client();
  const ticket = await client.verifyIdToken({
    idToken,
    audience: config.googleClientIds,
  });
  const payload = ticket.getPayload();

  if (!payload?.sub || !payload.email) {
    throw ApiError.unauthorized('Invalid Google token', 'invalid_google_token');
  }

  return {
    sub: payload.sub,
    email: payload.email.toLowerCase(),
    emailVerified: payload.email_verified === true,
    ...(payload.name === undefined ? {} : { name: payload.name }),
    ...(payload.picture === undefined ? {} : { picture: payload.picture }),
  };
};
