/**
 * Banner 变体集合。
 *
 * 每个变体包含一段 ASCII 图案与品牌标题。`pickVariant` 在会话启动时
 * 随机选取一个，整个会话期间不变。
 *
 * MVP 仅包含 1 个变体（原始小狗）。新增变体只需向数组追加条目，
 * 无需改动其他代码。
 */

export interface BannerVariant {
  art: string;
  title: string;
  subtitle?: string;
}

const DEFAULT_SUBTITLE = 'AI 智能助手';

const DOG_VARIANT: BannerVariant = {
  art: `   / \\__
  (    @\\___
  /         O
 /   (_____ /
/_____/   U`,
  title: '码狗 Code Dog',
  subtitle: DEFAULT_SUBTITLE,
};

const VARIANTS: BannerVariant[] = [DOG_VARIANT];

/**
 * 随机选取一个 banner 变体。
 */
export function pickVariant(): BannerVariant {
  return VARIANTS[Math.floor(Math.random() * VARIANTS.length)]!;
}

/** 默认副标题，供组件 fallback 使用。 */
export const DEFAULT_BANNER_SUBTITLE = DEFAULT_SUBTITLE;
