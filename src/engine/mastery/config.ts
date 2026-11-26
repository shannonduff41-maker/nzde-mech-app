import rawMastery from '../../../content/_shared/mastery.json' with { type: 'json' };
import { MasteryConfig } from '../../content/schema/shared.ts';

/** The default mastery policy, validated for callers outside the compiled catalogue. */
export const masteryConfig = MasteryConfig.parse(rawMastery);
