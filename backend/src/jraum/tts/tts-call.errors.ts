export class TtsCallConfigurationError extends Error {
  readonly code = 'TTS_CALL_CONFIGURATION_INVALID';
}

export class TtsCallInputError extends Error {
  readonly code = 'TTS_CALL_INPUT_INVALID';
}

export class TtsCallNotCallableError extends Error {
  readonly code = 'TTS_CALL_NOT_CALLABLE';
}

export class TtsCallUnavailableError extends Error {
  readonly code = 'TTS_CALL_UNAVAILABLE';
}
