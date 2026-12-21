import type { ImageKey } from '../../shared/types';

export const IMAGE_PATHS: Record<ImageKey, string> = {
  hero_burger_meal: '/src/assets/images/hero_burger_meal_1797870694144.jpg',
  dish_makhani_paneer_burger: '/src/assets/images/dish_makhani_paneer_burger_1797870692668.jpg',
  dish_korean_spicy_burger: '/src/assets/images/dish_korean_spicy_burger_1797870694547.jpg',
  dish_hyderabadi_biryani: '/src/assets/images/dish_hyderabadi_biryani_1797870694175.jpg',
  dish_choco_lava_cake: '/src/assets/images/dish_choco_lava_cake_1797870693173.jpg',
  dish_peri_peri_fries: '/src/assets/images/dish_peri_peri_fries_1797870694413.jpg',
};

export function getImagePath(key?: ImageKey | string): string {
  if (key && key in IMAGE_PATHS) {
    return IMAGE_PATHS[key as ImageKey];
  }
  return IMAGE_PATHS.hero_burger_meal;
}
