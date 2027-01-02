// Setup-file validation only. Never extract a token from concatenated dialog text.
export function validatePrivateIntegrationToken(token) {
 if(typeof token!=='string'||!/^pit-(?:[a-z]{2}-)?[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(token))throw Error('PRIVATE_INTEGRATION_TOKEN_FORMAT');
 return token;
}
