import { VISUAL_THEMES } from './themes/visualThemes';
import { ROUTINE_THEMES } from './themes/routines';
import { MOBILITY_THEMES } from './themes/mobility';
import { CONSUMPTION_THEMES } from './themes/consumption';
import { HEALTH_THEMES } from './themes/health';
import { LIFE_THEMES } from './themes/life';

export type ThemeGroupId = 'visual' | 'rotinas' | 'mobilidade' | 'consumo' | 'saude' | 'relacoes';
export type ThemeAssetStatus = 'generated' | 'emoji-first';
export type ThemeItemKind = 'object' | 'action' | 'expression';

export interface ThemeItem {
  readonly en: string;
  readonly pt: string;
  readonly emoji: string;
  readonly note?: string;
  // THM-R13: kind editorial distingue objetos, ações e expressões; legado usa object por default.
  readonly kind?: ThemeItemKind;
}

export interface ThemeSection {
  readonly id: string;
  readonly title: string;
  readonly items: readonly ThemeItem[];
}

export interface ThemeExample {
  readonly en: string;
  readonly pt: string;
}

export interface ThemeDialogueLine {
  readonly speaker: string;
  readonly en: string;
  readonly pt: string;
}

export interface ThemeDialogue {
  readonly id: string;
  readonly title: string;
  readonly lines: readonly ThemeDialogueLine[];
}

export interface StudyTheme {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly emoji: string;
  readonly gradientClass: string;
  readonly group: ThemeGroupId;
  readonly assetStatus: ThemeAssetStatus;
  readonly sections: readonly ThemeSection[];
  readonly examples: readonly ThemeExample[];
  readonly dialogues?: readonly ThemeDialogue[];
  readonly practicePrompt: string;
}

export const THEME_GROUPS: readonly { id: ThemeGroupId; title: string }[] = [
  { id: 'visual', title: 'Vocabulário visual' },
  { id: 'rotinas', title: 'Rotinas e ações' },
  { id: 'mobilidade', title: 'Mobilidade e passeios' },
  { id: 'consumo', title: 'Consumo e serviços' },
  { id: 'saude', title: 'Saúde e emergências' },
  { id: 'relacoes', title: 'Relações e vida prática' },
];

function flattenItems(sections: readonly ThemeSection[]): readonly ThemeItem[] {
  return sections.flatMap((themeSection) => themeSection.items);
}

// THM-R01/THM-R03/THM-R12/THM-R15: o registro consolida os 11 temas visuais e os 22 temas
// editoriais nos seis grupos, sem duplicar conteúdo nem depender de recarregar o app.
export const STUDY_THEMES: readonly StudyTheme[] = [
  ...VISUAL_THEMES,
  ...ROUTINE_THEMES,
  ...MOBILITY_THEMES,
  ...CONSUMPTION_THEMES,
  ...HEALTH_THEMES,
  ...LIFE_THEMES,
];


// THM-R09: assets visuais seguem convenção estável /img/themes/<id>/ para uso offline.
export function themeAssetSlug(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    // THM-R09: apostrofos de contrações são removidos antes da separação por hífens.
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function getThemeItemImagePath(themeId: string, itemEn: string): string {
  return `/img/themes/${themeId}/items/${themeAssetSlug(itemEn)}.webp`;
}

export function getThemeMainImagePath(themeId: string): string {
  return `/img/themes/${themeId}/main.webp`;
}

export function getThemeSpriteImagePath(themeId: string): string {
  return `/img/themes/${themeId}/sprite.webp`;
}

export function getStudyTheme(id: string): StudyTheme | undefined {
  return STUDY_THEMES.find((theme) => theme.id === id);
}

export function countThemeItems(theme: StudyTheme): number {
  return flattenItems(theme.sections).length;
}

// THM-R13: conteúdo legado sem kind explícito é tratado editorialmente como objeto.
export function getThemeItemKind(item: ThemeItem): ThemeItemKind {
  return item.kind ?? 'object';
}
