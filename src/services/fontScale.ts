// STD-R15: aplica a escala tipográfica global no elemento raiz —
// todos os tamanhos em rem (texto e espaçamento) escalam juntos
import { FONT_SCALE_PERCENT, type FontScale } from '../domain/types';

export function applyFontScale(scale: FontScale): void {
  document.documentElement.style.fontSize = `${FONT_SCALE_PERCENT[scale]}%`;
}
