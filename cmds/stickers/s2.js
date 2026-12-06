/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { crearStickerConAudio } from './saudios.js';

export default {
  command: ['s2'],
  category: 'stickers',
  description: 'Crea un sticker con el sonido del video.',
  run: crearStickerConAudio,
};
