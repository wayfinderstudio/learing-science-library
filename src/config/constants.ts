/**
 * Maximum number of images allowed per section in the AI-assisted audit.
 * The Claude API supports up to 20 images per request, so this is a UX/cost control limit.
 */
export const MAX_IMAGES_PER_SECTION = 10;

/**
 * Claude model used by the AI-assisted audit. Retirement dates:
 * https://platform.claude.com/docs/en/about-claude/model-deprecations
 */
export const AI_MODEL = 'claude-sonnet-5-6';
