export class InvalidPinError extends Error {
  readonly code = 'INVALID_PIN';
}

export class PinAuthenticationConfigurationError extends Error {
  readonly code = 'PIN_AUTHENTICATION_CONFIGURATION_INVALID';
}

export class PinAuthenticationUnavailableError extends Error {
  readonly code = 'PIN_AUTHENTICATION_UNAVAILABLE';
}
