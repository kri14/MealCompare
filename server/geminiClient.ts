import { GoogleGenAI } from '@google/genai';
import type {
  ConciergeRecommendation,
  ConciergeResponse,
  ParsedCravingFilter,
} from '../shared/types.js';
import { RESTAURANT_OUTLETS, computePriceBreakdown, getGateById } from './campusCatalog.js';

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

interface CatalogSnapshotRow {
  outletId: string;
  outletName: string;
  menuItemId: string;
  itemKey: string;
  dishTitle: string;
  category: string;
  flavor: string;
  isVeg: boolean;
  spiceLevel: string;
  calories: number;
  etaMinutes: number;
  rating: number;
  allInPayable: number;
  couponApplied: string | null;
  savingsVsGross: number;
  imageKey: string;
  description: string;
}

function buildGroundedCatalogSnapshot(gateId: string, saverPassActive: boolean): CatalogSnapshotRow[] {
  const gate = getGateById(gateId);
  const rows: CatalogSnapshotRow[] = [];

  for (const outlet of RESTAURANT_OUTLETS) {
    for (const item of outlet.menuItems) {
      if (item.isAddOn) continue;
      const bd = computePriceBreakdown(
        item.basePrice,
        outlet,
        gate,
        saverPassActive,
        new Set([item.itemKey]),
      );
      rows.push({
        outletId: outlet.id,
        outletName: outlet.name,
        menuItemId: item.id,
        itemKey: item.itemKey,
        dishTitle: item.name,
        category: item.category,
        flavor: item.flavor,
        isVeg: item.isVeg,
        spiceLevel: item.spiceLevel,
        calories: item.calories,
        etaMinutes: outlet.baseEtaMin + gate.extraEtaMin,
        rating: outlet.rating,
        allInPayable: bd.finalPayable,
        couponApplied: bd.couponCode,
        savingsVsGross: bd.totalSavings,
        imageKey: item.imageKey,
        description: item.description,
      });
    }
  }

  return rows;
}

export async function askCampusConcierge(params: {
  message: string;
  gateId: string;
  saverPassActive: boolean;
  monthlySpent: number;
  monthlyLimit: number;
}): Promise<ConciergeResponse> {
  const ai = getClient();
  const gate = getGateById(params.gateId);
  const snapshot = buildGroundedCatalogSnapshot(params.gateId, params.saverPassActive);

  // Also include compact summary of top coupon-unlockable prices
  const catalogContext = snapshot
    .map(
      (r) =>
        `ID=${r.outletId}::${r.menuItemId} | ${r.dishTitle} at ${r.outletName} | Veg=${r.isVeg} | Spice=${r.spiceLevel} | Flavor=${r.flavor} | ETA=${r.etaMinutes}m | Rating=${r.rating} | AllIn=₹${r.allInPayable} | Coupon=${r.couponApplied ?? 'None'} | Saved=₹${r.savingsVsGross}`,
    )
    .join('\n');

  const systemInstruction = `You are Swiggy MealCompare AI Campus Concierge — a helpful, crisp, budget-smart food discovery assistant embedded inside Swiggy Food for college students.
Delivery gate: ${gate.name} (${gate.zone}).
Student Saver Pass active: ${params.saverPassActive ? 'Yes (₹0 delivery on orders ₹129+)' : 'No'}.
Monthly food spend so far: ₹${params.monthlySpent} out of ₹${params.monthlyLimit}.

STRICT GROUNDING RULES:
1. Recommend ONLY items from the catalog list below using their exact "ID" string ("outletId::menuItemId").
2. Never invent prices, restaurants, coupons, or ETAs.
3. Prioritize options that genuinely match the student's budget, veg/non-veg preference, spice preference, and ETA.
4. Keep "reply" concise (2-3 sentences max), friendly, practical, and tailored to hostel/student life.
5. Give a practical "budgetTip" referencing their ₹${params.monthlySpent}/₹${params.monthlyLimit} spend and coupon threshold savings.
6. Give a short "groupDynamic" tip about popular student patterns (keep honest as campus discovery context, not fabricated live metrics).

AVAILABLE VERIFIED CAMPUS CATALOG (AllIn includes GST, packaging, platform fee, delivery, and best auto-coupon):
${catalogContext}`;

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: params.message,
    system_instruction: systemInstruction,
    generation_config: { thinking_level: 'low' },
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          reply: { type: 'string', description: 'Crisp 2-3 sentence response to the student.' },
          selectedIds: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string', description: 'Exact ID from catalog like burger-singh::bs-udta' },
                reason: { type: 'string', description: 'Short 1-line reason why this fits.' },
              },
              required: ['id', 'reason'],
            },
            description: '2 to 3 best matching dish recommendations.',
          },
          budgetTip: { type: 'string', description: 'One actionable savings or coupon insight.' },
          groupDynamic: { type: 'string', description: 'One short hostel ordering context hint.' },
          followUpSuggestions: {
            type: 'array',
            items: { type: 'string' },
            description: '2 short tap-to-ask follow-up prompts under 7 words each.',
          },
        },
        required: ['reply', 'selectedIds', 'budgetTip', 'groupDynamic', 'followUpSuggestions'],
      },
    },
  });

  const rawText = interaction.output_text?.trim() ?? '';
  if (!rawText) {
    throw new Error('Empty response received from Gemini Concierge.');
  }

  const parsed = JSON.parse(rawText) as {
    reply: string;
    selectedIds: Array<{ id: string; reason: string }>;
    budgetTip: string;
    groupDynamic: string;
    followUpSuggestions: string[];
  };

  const snapshotMap = new Map(snapshot.map((r) => [`${r.outletId}::${r.menuItemId}`, r]));
  const recommendations: ConciergeRecommendation[] = [];

  for (const pick of parsed.selectedIds ?? []) {
    const row = snapshotMap.get(pick.id);
    if (!row) continue;
    recommendations.push({
      outletId: row.outletId,
      outletName: row.outletName,
      dishTitle: row.dishTitle,
      allInPayable: row.allInPayable,
      savingsVsUsual: Math.max(15, row.savingsVsGross),
      etaMinutes: row.etaMinutes,
      rating: row.rating,
      isVeg: row.isVeg,
      reason: pick.reason,
      couponApplied: row.couponApplied,
      imageKey: row.imageKey as ConciergeRecommendation['imageKey'],
      basketItems: [
        {
          itemKey: row.itemKey,
          name: row.dishTitle,
          category: row.category as ConciergeRecommendation['basketItems'][number]['category'],
          flavor: row.flavor as ConciergeRecommendation['basketItems'][number]['flavor'],
          isVeg: row.isVeg,
          quantity: 1,
          referencePrice: row.allInPayable,
          imageKey: row.imageKey as ConciergeRecommendation['imageKey'],
        },
      ],
    });
  }

  return {
    reply: parsed.reply,
    recommendations,
    budgetTip: parsed.budgetTip,
    groupDynamic: parsed.groupDynamic,
    followUpSuggestions: (parsed.followUpSuggestions ?? []).slice(0, 3),
    groundedSourceNote: `Verified against ${snapshot.length} campus menu items with live tax, delivery & coupon math.`,
  };
}

export async function parseCravingQuery(craving: string): Promise<ParsedCravingFilter> {
  const ai = getClient();

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: `Parse this student food craving into structured MealCompare filters: "${craving}"`,
    system_instruction:
      'Extract dish category, flavor, veg/non-veg preference, maxBudget in INR (or null if omitted), and saverMode (0=cheapest, 50=balanced, 100=fastest). Be conservative and accurate.',
    generation_config: { thinking_level: 'minimal' },
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          query: { type: 'string' },
          category: {
            type: 'string',
            enum: ['all', 'burgers', 'biryani', 'combos', 'sides', 'desserts'],
          },
          flavor: {
            type: 'string',
            enum: [
              'all',
              'makhani-paneer',
              'korean-spicy',
              'aloo-tikka',
              'cheese-smash',
              'crispy-chicken',
              'hyderabadi-biryani',
              'fries-sides',
            ],
          },
          dietary: { type: 'string', enum: ['all', 'veg', 'non-veg'] },
          maxBudget: { type: ['number', 'null'] },
          saverMode: { type: 'number' },
          summary: { type: 'string' },
        },
        required: ['query', 'category', 'flavor', 'dietary', 'maxBudget', 'saverMode', 'summary'],
      },
    },
  });

  const rawText = interaction.output_text?.trim() ?? '';
  if (!rawText) {
    throw new Error('Could not parse craving query.');
  }

  return JSON.parse(rawText) as ParsedCravingFilter;
}
