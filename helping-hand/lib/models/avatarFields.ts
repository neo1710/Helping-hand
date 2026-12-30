import { controls } from '../avatarConfig';

export const sculptSchema = {
  version: Number,
  sculpt: Object.fromEntries(Object.keys(controls).map((key) => [key, { type: Number, min: -1, max: 1 }])),
};
