export type DishCategory = 'all' | 'burgers' | 'biryani' | 'combos' | 'sides' | 'desserts';

export type FlavorId =
  | 'all'
  | 'makhani-paneer'
  | 'korean-spicy'
  | 'aloo-tikka'
  | 'cheese-smash'
  | 'crispy-chicken'
  | 'hyderabadi-biryani'
  | 'fries-sides';

export type DietaryFilter = 'all' | 'veg' | 'non-veg';

export type SortTab = 'lowest' | 'popular' | 'fastest';

export type ImageKey =
  | 'hero_burger_meal'
  | 'dish_makhani_paneer_burger'
  | 'dish_korean_spicy_burger'
  | 'dish_hyderabadi_biryani'
  | 'dish_choco_lava_cake'
  | 'dish_peri_peri_fries';

export interface CampusGate {
  id: string;
  name: string;
  zone: string;
  extraEtaMin: number;
  extraDeliveryFee: number;
}

export interface FlavorOption {
  id: FlavorId;
  label: string;
  category: DishCategory;
  imageKey: ImageKey;
  subtitle: string;
}

export interface MenuItem {
  id: string;
  itemKey: string;
  name: string;
  category: Exclude<DishCategory, 'all'>;
  flavor: Exclude<FlavorId, 'all'>;
  isVeg: boolean;
  spiceLevel: 'mild' | 'medium' | 'spicy';
  calories: number;
  description: string;
  basePrice: number;
  isPopular: boolean;
  imageKey: ImageKey;
  isAddOn?: boolean;
}

export interface CouponRule {
  code: string;
  title: string;
  minSubtotal: number;
  discountType: 'flat' | 'percent';
  value: number;
  maxDiscount: number;
  description: string;
  offPeakOnly?: boolean;
}

export interface RestaurantOutlet {
  id: string;
  name: string;
  cuisineLabel: string;
  rating: number;
  campusRepeatPct: number;
  baseEtaMin: number;
  distanceKm: number;
  packagingFee: number;
  baseDeliveryFee: number;
  platformFee: number;
  gstRate: number;
  isSponsored: boolean;
  sponsorLabel?: string;
  slowHourNote?: string;
  coupons: CouponRule[];
  menuItems: MenuItem[];
}

export interface BasketEntry {
  itemKey: string;
  name: string;
  category: Exclude<DishCategory, 'all'>;
  flavor: Exclude<FlavorId, 'all'>;
  isVeg: boolean;
  quantity: number;
  referencePrice: number;
  imageKey: ImageKey;
}

export interface MatchedOutletItem {
  itemKey: string;
  menuItemId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  isVeg: boolean;
  imageKey: ImageKey;
  isSubstitute?: boolean;
}

export interface SmartOptimiserSuggestion {
  addItemId: string;
  addItemKey: string;
  addItemName: string;
  addItemPrice: number;
  addItemImageKey: ImageKey;
  addItemIsVeg: boolean;
  unlocksCouponCode: string;
  unlocksFreeDelivery: boolean;
  oldDiscount: number;
  newDiscount: number;
  oldPayable: number;
  newPayable: number;
  netBillDelta: number; // negative means bill actually drops!
  effectiveItemCost: number;
  headline: string;
  ctaLabel: string;
  reason: string;
}

export interface PriceBreakdown {
  baseSubtotal: number;
  packagingFee: number;
  gstTax: number;
  platformFee: number;
  originalDeliveryFee: number;
  deliveryFee: number;
  saverPassDeliverySaved: number;
  couponCode: string | null;
  couponTitle: string | null;
  couponDiscount: number;
  totalSavings: number;
  finalPayable: number;
  grossBeforeSavings: number;
  smartOptimiser: SmartOptimiserSuggestion | null;
}

export interface ComparisonOption {
  outletId: string;
  outletName: string;
  cuisineLabel: string;
  rating: number;
  campusRepeatPct: number;
  etaMinutes: number;
  distanceKm: number;
  isSponsored: boolean;
  sponsorLabel?: string;
  slowHourNote?: string;
  matchedItems: MatchedOutletItem[];
  availableAddOns: MenuItem[];
  breakdown: PriceBreakdown;
  matchTypeLabel: string;
  missingItemCount: number;
  savingsVsHighest: number;
  compositeScore: number;
  isLowestPick?: boolean;
  isPopularPick?: boolean;
  isFastestPick?: boolean;
}

export interface McpStepLog {
  stage: 1 | 2;
  tool: string;
  label: string;
  durationMs: number;
  detail: string;
}

export interface CompareResponse {
  queryLabel: string;
  gate: CampusGate;
  saverPassActive: boolean;
  saverMode: number;
  totalOutletsScanned: number;
  qualifiedOutletsCount: number;
  totalPipelineMs: number;
  results: ComparisonOption[];
  picks: {
    lowest: ComparisonOption | null;
    popular: ComparisonOption | null;
    fastest: ComparisonOption | null;
  };
  mcpTrace: McpStepLog[];
  adapterNotice: string;
}

export interface PriceLockPayload {
  lockId: string;
  lockedAt: string;
  expiresAt: string;
  durationSeconds: number;
  outletId: string;
  outletName: string;
  gate: CampusGate;
  matchedItems: MatchedOutletItem[];
  breakdown: PriceBreakdown;
  etaMinutes: number;
  handoffTarget: string;
}

export interface UsualOrderTemplate {
  id: string;
  title: string;
  subtitle: string;
  estimatedSavings: number;
  imageKey: ImageKey;
  items: BasketEntry[];
}

export interface AddOnCatalogItem {
  itemKey: string;
  name: string;
  category: Exclude<DishCategory, 'all'>;
  flavor: Exclude<FlavorId, 'all'>;
  isVeg: boolean;
  referencePrice: number;
  imageKey: ImageKey;
  tagline: string;
}

export interface ConciergeRecommendation {
  outletId: string;
  outletName: string;
  dishTitle: string;
  allInPayable: number;
  savingsVsUsual: number;
  etaMinutes: number;
  rating: number;
  isVeg: boolean;
  reason: string;
  couponApplied: string | null;
  basketItems: BasketEntry[];
  imageKey: ImageKey;
}

export interface ConciergeResponse {
  reply: string;
  recommendations: ConciergeRecommendation[];
  budgetTip: string;
  groupDynamic: string;
  followUpSuggestions: string[];
  groundedSourceNote: string;
}

export interface ConciergeMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  recommendations?: ConciergeRecommendation[];
  budgetTip?: string;
  groupDynamic?: string;
  followUpSuggestions?: string[];
  error?: string;
}

export interface SavedOrderRecord {
  id: string;
  outletName: string;
  summary: string;
  paidAmount: number;
  savedAmount: number;
  gateName: string;
  orderedAt: string;
}

export interface ParsedCravingFilter {
  query: string;
  category: DishCategory;
  flavor: FlavorId;
  dietary: DietaryFilter;
  maxBudget: number | null;
  saverMode: number;
  summary: string;
}
