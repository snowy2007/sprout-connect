import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import OpenAI from 'openai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const GROQ_BASE_URL = 'https://api.groq.com/openai/v1';
const GROQ_CHAT_MODEL = 'qwen/qwen3.8-27b';
const GROQ_RECIPE_MODEL = 'openai/gpt-oss-120b';
const GROQ_VISION_MODEL = 'qwen/qwen3.8-27b';

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const VALID_CATEGORIES = [
  'Vegetables',
  'Fruits',
  'Grains and rice',
  'Pulses and dals',
  'Dairy products',
  'Snacks and namkeen',
  'Masalas and spices',
  'Cooking oils',
  'Bakery products',
  'Packaged foods',
  'Frozen foods',
  'Pickles and sauces',
  'Other food items',
];
const VALID_UNITS = ['kg', 'g', 'litre', 'ml', 'pieces', 'packets'];

function readSanitizedGroqKey(): string {
  if (fs.existsSync(path.resolve(__dirname, '.env')) && (!process.env.GROQ_API_KEY || process.env.GROQ_API_KEY === 'MY_GROQ_API_KEY')) {
    dotenv.config({ override: true });
  }
  let raw = (process.env.GROQ_API_KEY || '').trim();
  raw = raw.replace(/^GROQ_API_KEY\s*=\s*/i, '').replace(/^["'`]+|["'`]+$/g, '').trim();
  if (!raw || raw === 'MY_GROQ_API_KEY') {
    return '';
  }
  return raw;
}

let cachedClient: OpenAI | null = null;
let cachedApiKey = '';

function getGroqClient(): OpenAI | null {
  const apiKey = readSanitizedGroqKey();
  if (!apiKey) {
    cachedClient = null;
    cachedApiKey = '';
    return null;
  }
  if (!cachedClient || cachedApiKey !== apiKey) {
    console.log(`[Sprout Groq] Initializing client (key length: ${apiKey.length}, baseURL: ${GROQ_BASE_URL})`);
    cachedClient = new OpenAI({
      apiKey,
      baseURL: GROQ_BASE_URL,
      timeout: 30000,
      maxRetries: 1,
    });
    cachedApiKey = apiKey;
  }
  return cachedClient;
}

function getGroqErrorPayload(err: unknown): { status: number; error: string } {
  const anyErr = err as {
    status?: number;
    code?: string;
    type?: string;
    message?: string;
    name?: string;
    error?: { message?: string; code?: string; type?: string };
  } | null;

  const message =
    anyErr?.error?.message ||
    anyErr?.message ||
    (err instanceof Error ? err.message : 'Unexpected Groq API error.');
  const code = anyErr?.error?.code || anyErr?.code || '';
  const type = anyErr?.error?.type || anyErr?.type || '';
  const status = typeof anyErr?.status === 'number' ? anyErr.status : 500;

  // Never log raw secrets — strip any gsk_.../sk-... token fragments
  const safeMessage = message.replace(/(?:gsk_|sk-)[a-zA-Z0-9_-]+/g, '***');
  console.error('[Sprout Groq Error]', { status, code, type, message: safeMessage });

  if (status === 401 || code === 'invalid_api_key') {
    return {
      status: 401,
      error: `Groq rejected the API key (${safeMessage}). Verify GROQ_API_KEY in Settings > Secrets and restart the server.`,
    };
  }
  if (status === 403) {
    return {
      status: 403,
      error: `Groq access denied (${safeMessage}). Check your Groq account permissions or network access.`,
    };
  }
  if (status === 404 || code === 'model_not_found' || code === 'model_decommissioned') {
    return {
      status: 404,
      error: `Groq model unavailable (${safeMessage}). Verify the configured Groq model ID.`,
    };
  }
  if (status === 429 || code === 'rate_limit_exceeded' || code === 'insufficient_quota') {
    return {
      status: 429,
      error: `Groq API rate limit or quota exceeded (${safeMessage}). Please wait briefly and try again.`,
    };
  }
  if (anyErr?.name === 'AbortError' || safeMessage.toLowerCase().includes('timeout')) {
    return {
      status: 504,
      error: 'Groq request timed out. Please try again.',
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    error: `Groq service error: ${safeMessage}`,
  };
}

function handleGroqError(res: express.Response, err: unknown) {
  const { status, error } = getGroqErrorPayload(err);
  return res.status(status).json({ error });
}

const FOOD_SAFETY_POLICY = `
CRITICAL FOOD SAFETY RULES (NON-NEGOTIABLE):
1. Always distinguish "Best Before" (quality/peak freshness indicator) from "Use By" / safety expiry dates (food safety deadline for perishables like dairy, paneer, meat, fresh batter).
2. NEVER recommend eating food past a safety-related "Use By" or expiry date.
3. NEVER automatically advise consuming food merely because it "looks or smells normal" — microorganisms and toxins may not alter appearance or smell.
4. When a product is at or near its best-before date, advise inspecting packaging integrity, checking manufacturer storage instructions and product label guidance, and checking for visible spoilage before use.
5. For spoiled, contaminated, or expired perishables, provide safe disposal or wet-waste/composting guidance (note: cooked oily/dairy/meat waste should NOT go into standard home aerobic bins; recommend municipal wet-waste segregation).
6. Only suggest container reuse or craft ideas for clean, uncontaminated, washed packaging/jars — NEVER suggest reusing spoiled food or contaminated containers for crafts or household products.
`;

function formatCompactInventoryLines(items: Array<Record<string, unknown>>): string {
  if (items.length === 0) return 'None';
  return items
    .slice(0, 50)
    .map((item) => {
      const name = String(item.name || '').trim().slice(0, 80);
      if (!name) return '';
      const qty = Number(item.quantity) || 1;
      const unit = String(item.unit || 'pieces').slice(0, 20);
      const loc = String(item.storageLocation || 'Pantry').slice(0, 30);
      const status = String(item.expiryStatus || 'Fresh').slice(0, 50);
      const useBy = typeof item.useByDate === 'string' && item.useByDate ? ` | use-by:${item.useByDate}` : '';
      const bestBefore = typeof item.bestBeforeDate === 'string' && item.bestBeforeDate ? ` | best-before:${item.bestBeforeDate}` : '';
      return `- ${name} (${qty} ${unit}, ${loc}, ${status}${useBy}${bestBefore})`;
    })
    .filter(Boolean)
    .join('\n');
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '8mb' }));

  app.get('/api/health', async (req, res) => {
    const key = readSanitizedGroqKey();
    const payload: Record<string, unknown> = {
      ok: true,
      aiProvider: 'groq',
      baseURL: GROQ_BASE_URL,
      model: GROQ_CHAT_MODEL,
      recipeModel: GROQ_RECIPE_MODEL,
      visionModel: GROQ_VISION_MODEL,
      groqConfigured: Boolean(key),
      timestamp: new Date().toISOString(),
    };
    if (req.query.models === '1') {
      const groq = getGroqClient();
      if (groq) {
        try {
          const list = await groq.models.list();
          payload.availableModels = list.data.map((m) => m.id).sort();
        } catch (err) {
          payload.modelsError = getGroqErrorPayload(err).error;
        }
      }
    }
    res.json(payload);
  });

  // 1. AI Recipe Studio Endpoint (Groq)
  app.post('/api/ai/recipes', async (req, res) => {
    const groq = getGroqClient();
    if (!groq) {
      return res.status(503).json({
        error: 'GROQ_API_KEY is not configured on the server. Add it in Settings > Secrets to generate live AI recipes.',
      });
    }

    const body = req.body ?? {};
    const safeInventory = Array.isArray(body.safeInventory) ? body.safeInventory.slice(0, 60) : [];
    const cuisine = typeof body.cuisine === 'string' ? body.cuisine.slice(0, 60) : 'Pan-Indian';
    const mealType = typeof body.mealType === 'string' ? body.mealType.slice(0, 40) : 'Lunch';
    const dietType = typeof body.dietType === 'string' ? body.dietType.slice(0, 40) : 'Vegetarian';
    const householdSize = Number.isFinite(Number(body.householdSize))
      ? Math.min(20, Math.max(1, Math.round(Number(body.householdSize))))
      : 4;
    const language = typeof body.language === 'string' ? body.language.slice(0, 30) : 'English';
    const customRequest = typeof body.customRequest === 'string' ? body.customRequest.slice(0, 300) : '';

    // Server-side safety filter: exclude any spoiled or past use-by items
    const todayStr = new Date().toISOString().slice(0, 10);
    const verifiedSafeItems = safeInventory.filter((item: Record<string, unknown>) => {
      if (!item || typeof item !== 'object') return false;
      if (item.condition === 'Spoiled') return false;
      if (typeof item.useByDate === 'string' && item.useByDate && item.useByDate < todayStr) return false;
      return typeof item.name === 'string' && item.name.trim().length > 0;
    });

    if (verifiedSafeItems.length === 0) {
      return res.status(400).json({
        error: 'No safe, active inventory items are available to cook with. Add fresh ingredients or verify expiry dates first.',
      });
    }

    const compactInventoryText = formatCompactInventoryLines(verifiedSafeItems);

    try {
      const completion = await groq.chat.completions.create({
        model: GROQ_RECIPE_MODEL,
        temperature: 0.4,
        max_tokens: 2400,
        ...({ reasoning_effort: 'low', include_reasoning: false } as Record<string, unknown>),
        messages: [
          {
            role: 'system',
            content: `You are Sprout's Indian Culinary & Zero-Waste Chef.
${FOOD_SAFETY_POLICY}
Generate exactly 3 realistic, authentic Indian recipes tailored to the household's safe inventory and regional cuisine preference.
Prioritize ingredients whose status indicates "Use soon" or "Approaching best-before date".
Do not invent fake inventory items as available; place any needed extra ingredients in missingIngredients.
Keep instructions clear, practical, and scaled for the household size. Write in ${language} (using clear food names).

Respond ONLY with a valid JSON object matching this exact structure:
{
  "recipes": [
    {
      "title": "string",
      "cuisine": "string",
      "mealType": "string",
      "dietType": "string",
      "prepTimeMinutes": 25,
      "difficulty": "Easy" | "Medium" | "Hard",
      "usesExpiringItems": ["string"],
      "ingredients": ["string"],
      "steps": ["string"],
      "substitutions": ["string"],
      "missingIngredients": ["string"],
      "safetyNote": "string"
    }
  ]
}`,
          },
          {
            role: 'user',
            content: `Generate 3 practical Indian household recipes as JSON for a family of ${householdSize}.
Preferences: Cuisine = ${cuisine}, Meal = ${mealType}, Diet = ${dietType}.
Extra preference: ${customRequest || 'Prioritize ingredients marked Use soon or Approaching best-before date.'}

Safe Household Inventory:
${compactInventoryText}`,
          },
        ],
        response_format: { type: 'json_object' },
      });

      const choice = completion.choices[0];
      if (choice?.message?.refusal) {
        return res.status(400).json({ error: choice.message.refusal });
      }
      const raw = choice?.message?.content?.trim() || '{"recipes":[]}';
      const parsed = JSON.parse(raw) as { recipes?: Array<Record<string, unknown>> };
      const normalizedRecipes = (Array.isArray(parsed.recipes) ? parsed.recipes : []).slice(0, 5).map((r) => {
        const diffRaw = String(r.difficulty || 'Easy');
        const difficulty = diffRaw === 'Medium' || diffRaw === 'Hard' ? diffRaw : 'Easy';
        const prep = Number(r.prepTimeMinutes);
        return {
          title: String(r.title || 'Indian Zero-Waste Dish').trim(),
          cuisine: String(r.cuisine || cuisine),
          mealType: String(r.mealType || mealType),
          dietType: String(r.dietType || dietType),
          prepTimeMinutes: Number.isFinite(prep) && prep > 0 ? Math.round(prep) : 25,
          difficulty,
          usesExpiringItems: Array.isArray(r.usesExpiringItems) ? r.usesExpiringItems.map(String) : [],
          ingredients: Array.isArray(r.ingredients) ? r.ingredients.map(String) : [],
          steps: Array.isArray(r.steps) ? r.steps.map(String) : [],
          substitutions: Array.isArray(r.substitutions) ? r.substitutions.map(String) : [],
          missingIngredients: Array.isArray(r.missingIngredients) ? r.missingIngredients.map(String) : [],
          safetyNote: String(r.safetyNote || 'Check printed use-by dates on perishable items before cooking.'),
        };
      });
      return res.json({ recipes: normalizedRecipes });
    } catch (err) {
      return handleGroqError(res, err);
    }
  });

  // 2. Sprout Assistant Chatbot Endpoint (Groq + optional SSE streaming)
  app.post('/api/ai/chat', async (req, res) => {
    const groq = getGroqClient();
    if (!groq) {
      return res.status(503).json({
        error: 'GROQ_API_KEY is not configured on the server. Add it in Settings > Secrets to use Sprout Assistant.',
      });
    }

    const body = req.body ?? {};
    const rawMessages = Array.isArray(body.messages) ? body.messages.slice(-8) : [];
    const allowInventoryContext = Boolean(body.allowInventoryContext);
    const wantStream = Boolean(body.stream);
    const inventoryContext = allowInventoryContext && Array.isArray(body.inventoryContext)
      ? body.inventoryContext.slice(0, 50)
      : [];
    const householdProfile = body.householdProfile && typeof body.householdProfile === 'object'
      ? body.householdProfile
      : {};

    const chatHistory: Array<{ role: 'user' | 'assistant'; content: string }> = rawMessages
      .filter((m: Record<string, unknown>) => m && typeof m.content === 'string' && m.content.trim().length > 0)
      .map((m: Record<string, unknown>) => ({
        role: m.role === 'assistant' ? ('assistant' as const) : ('user' as const),
        content: String(m.content).trim().slice(0, 1200),
      }));

    if (chatHistory.length === 0) {
      return res.status(400).json({ error: 'At least one message is required.' });
    }

    const profileSummary = `Size: ${householdProfile.size ?? 4}, Diet: ${householdProfile.dietaryPreference ?? 'Vegetarian'}, Cuisines: ${
      Array.isArray(householdProfile.regionalCuisines) ? householdProfile.regionalCuisines.slice(0, 5).join(', ') : 'North Indian, South Indian'
    }, Language: ${householdProfile.preferredLanguage ?? 'English'}`;

    const inventoryBlock = allowInventoryContext
      ? inventoryContext.length > 0
        ? `Allowed Kitchen Inventory (${inventoryContext.length} active items):\n${formatCompactInventoryLines(inventoryContext)}`
        : 'Allowed Kitchen Inventory: Empty (no active items logged yet).'
      : 'Inventory access is DISABLED by user privacy settings. Do NOT claim to know what items are in their kitchen; politely invite them to list ingredients or enable pantry context in Profile settings.';

    const systemPrompt = `You are Sprout Assistant, a fast, accurate, safety-conscious Indian kitchen & sustainability assistant (UN SDG 12).
${FOOD_SAFETY_POLICY}
Household Profile: ${profileSummary}
${inventoryBlock}

Response Rules:
- Answer directly, concisely, and accurately using plain text and short numbered or hyphenated lists (target 60-180 words unless detailed multi-day planning is asked).
- Strictly reference ONLY items present in the Allowed Kitchen Inventory above; never fabricate or guess missing pantry items or dates.
- Do not repeat greetings or restate earlier answers verbatim. If you are unsure or data is missing, state that honestly in one sentence.
- Give practical Indian kitchen storage tips (e.g., coriander in breathable paper towel inside an airtight box, paneer in fresh chilled water changed daily before its use-by date, masalas away from steam) and municipal wet/dry waste rules.`;

    if (!wantStream) {
      try {
        const completion = await groq.chat.completions.create({
          model: GROQ_CHAT_MODEL,
          temperature: 0.3,
          max_tokens: 550,
          ...({ reasoning_effort: 'none' } as Record<string, unknown>),
          messages: [
            { role: 'system', content: systemPrompt },
            ...chatHistory,
          ],
        });
        const reply = completion.choices[0]?.message?.content?.trim() || 'I could not generate a response right now. Please try again.';
        return res.json({ reply });
      } catch (err) {
        return handleGroqError(res, err);
      }
    }

    // SSE streaming path: listen on `res` close (NOT `req` close, which fires when body finishes parsing)
    const abortController = new AbortController();
    res.on('close', () => {
      if (!res.writableFinished) {
        abortController.abort();
      }
    });

    try {
      const stream = await groq.chat.completions.create(
        {
          model: GROQ_CHAT_MODEL,
          temperature: 0.3,
          max_tokens: 550,
          stream: true,
          ...({ reasoning_effort: 'none' } as Record<string, unknown>),
          messages: [
            { role: 'system', content: systemPrompt },
            ...chatHistory,
          ],
        },
        { signal: abortController.signal }
      );

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      for await (const chunk of stream) {
        if (abortController.signal.aborted || res.writableEnded) break;
        const delta = chunk.choices[0]?.delta?.content;
        if (delta) {
          res.write(`data: ${JSON.stringify({ delta })}\n\n`);
        }
      }
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
        res.end();
      }
    } catch (err) {
      if (abortController.signal.aborted) {
        if (!res.writableEnded) res.end();
        return;
      }
      if (!res.headersSent) {
        return handleGroqError(res, err);
      }
      const { error } = getGroqErrorPayload(err);
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify({ error })}\n\n`);
        res.end();
      }
    }
  });

  // 3. Smart Food Scanner Endpoint (Groq Vision & Text Extraction)
  app.post('/api/ai/scan-food', async (req, res) => {
    const groq = getGroqClient();
    if (!groq) {
      return res.status(503).json({
        error: 'GROQ_API_KEY is not configured on the server. Add it in Settings > Secrets to use AI food scanning.',
      });
    }

    const body = req.body ?? {};
    const mode = typeof body.mode === 'string' ? body.mode : 'food_image';
    const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64 : '';
    const mimeType = typeof body.mimeType === 'string' ? body.mimeType : '';
    const textHint = typeof body.textHint === 'string' ? body.textHint.slice(0, 800) : '';
    const barcode = typeof body.barcode === 'string' ? body.barcode.slice(0, 64) : '';

    if ((mode === 'food_image' || mode === 'receipt_ocr') && (!imageBase64 || !ALLOWED_IMAGE_MIMES.has(mimeType))) {
      return res.status(400).json({
        error: 'Please upload a valid JPEG, PNG, or WebP image.',
      });
    }
    if ((mode === 'voice_parse' || mode === 'barcode_lookup') && !textHint && !barcode) {
      return res.status(400).json({
        error: 'Please provide spoken food details or a barcode number.',
      });
    }

    const promptByMode: Record<string, string> = {
      food_image: `Identify the food items visible in this image for an Indian household pantry/fridge inventory.
Suggest category (one of: ${VALID_CATEGORIES.join(', ')}), unit (one of: ${VALID_UNITS.join(', ')}), estimated quantity, weight, storageLocation, and notes.
CRITICAL: NEVER invent an expiry date or best-before date from a food photo! Only extract a date if a clear printed date label is legible in the image (YYYY-MM-DD); otherwise leave bestBeforeDate and useByDate as empty strings "".`,
      receipt_ocr: `Extract all food/grocery items from this Indian grocery receipt or bill image.
For each item, extract name, quantity, unit (one of: ${VALID_UNITS.join(', ')}), priceInr (if printed, else 0), category (one of: ${VALID_CATEGORIES.join(', ')}), and storageLocation.
CRITICAL: NEVER invent expiry dates. Leave bestBeforeDate and useByDate as "" unless explicitly printed on the receipt.`,
      voice_parse: `Parse this spoken/typed Indian grocery entry into structured inventory items: "${textHint}".
Map each item to one of these categories: ${VALID_CATEGORIES.join(', ')}, and one of these units: ${VALID_UNITS.join(', ')}.
Leave bestBeforeDate and useByDate as "" unless the user explicitly stated a date.`,
      barcode_lookup: `A user scanned or entered packaged food barcode "${barcode}" with note "${textHint}".
If you cannot verify the exact packaged SKU from the barcode digits alone, say so clearly in notes, provide a safe template suggestion for user confirmation, and NEVER invent an expiry date (leave bestBeforeDate and useByDate as "").`,
    };

    const userContent: OpenAI.Chat.Completions.ChatCompletionContentPart[] = [
      { type: 'text', text: promptByMode[mode] || promptByMode.food_image },
    ];
    const hasImage = Boolean(imageBase64 && ALLOWED_IMAGE_MIMES.has(mimeType));
    if (hasImage) {
      userContent.push({
        type: 'image_url',
        image_url: {
          url: `data:${mimeType};base64,${imageBase64}`,
        },
      });
    }

    try {
      const completion = await groq.chat.completions.create({
        model: hasImage ? GROQ_VISION_MODEL : GROQ_CHAT_MODEL,
        temperature: 0.2,
        max_tokens: 750,
        ...({ reasoning_effort: 'none' } as Record<string, unknown>),
        messages: [
          {
            role: 'system',
            content: `You are Sprout's Smart Kitchen Scanner. Return accurate, conservative extractions for Indian households.
Never fabricate expiry dates, best-before dates, or prices that are not present. Users will review and confirm every field before saving.

Respond ONLY with a valid JSON object matching this exact structure:
{
  "confidenceNote": "string",
  "items": [
    {
      "name": "string",
      "category": "one of: ${VALID_CATEGORIES.join(', ')}",
      "quantity": 1,
      "weight": 0,
      "unit": "one of: ${VALID_UNITS.join(', ')}",
      "storageLocation": "Pantry | Refrigerator | Freezer | Countertop",
      "priceInr": 0,
      "bestBeforeDate": "",
      "useByDate": "",
      "notes": "string"
    }
  ]
}`,
          },
          {
            role: 'user',
            content: userContent,
          },
        ],
        response_format: { type: 'json_object' },
      });

      const choice = completion.choices[0];
      if (choice?.message?.refusal) {
        return res.status(400).json({ error: choice.message.refusal });
      }
      const raw = choice?.message?.content?.trim() || '{"confidenceNote":"","items":[]}';
      const parsed = JSON.parse(raw) as { confidenceNote?: string; items?: Array<Record<string, unknown>> };
      const normalizedItems = (Array.isArray(parsed.items) ? parsed.items : []).map((it) => ({
        name: String(it.name || 'Food Item').trim(),
        category: VALID_CATEGORIES.includes(String(it.category)) ? String(it.category) : 'Other food items',
        quantity: Number(it.quantity) > 0 ? Number(it.quantity) : 1,
        weight: Number(it.weight) >= 0 ? Number(it.weight) : 0,
        unit: VALID_UNITS.includes(String(it.unit)) ? String(it.unit) : 'pieces',
        storageLocation: String(it.storageLocation || 'Pantry'),
        priceInr: Number(it.priceInr) >= 0 ? Number(it.priceInr) : 0,
        bestBeforeDate: typeof it.bestBeforeDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(it.bestBeforeDate) ? it.bestBeforeDate : '',
        useByDate: typeof it.useByDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(it.useByDate) ? it.useByDate : '',
        notes: String(it.notes || ''),
      }));
      return res.json({
        confidenceNote: String(parsed.confidenceNote || ''),
        items: normalizedItems,
      });
    } catch (err) {
      return handleGroqError(res, err);
    }
  });

  // 4. Smart Shopping Suggestions Endpoint (Personalized from Purchase History + Inventory via Groq)
  app.post('/api/ai/smart-shopping', async (req, res) => {
    const groq = getGroqClient();
    if (!groq) {
      return res.status(503).json({
        error: 'GROQ_API_KEY is not configured on the server. Add it in Settings > Secrets to generate smart shopping suggestions.',
      });
    }

    const body = req.body ?? {};
    const inventory = Array.isArray(body.inventory) ? body.inventory.slice(0, 60) : [];
    const currentShopping = Array.isArray(body.currentShopping) ? body.currentShopping.slice(0, 50) : [];
    const frequentPurchases = Array.isArray(body.frequentPurchases) ? body.frequentPurchases.slice(0, 30) : [];
    const dismissedNames = Array.isArray(body.dismissedNames) ? body.dismissedNames.slice(0, 30) : [];
    const householdSize = Number.isFinite(Number(body.householdSize))
      ? Math.min(20, Math.max(1, Math.round(Number(body.householdSize))))
      : 4;
    const dietaryPreference = typeof body.dietaryPreference === 'string' ? body.dietaryPreference.slice(0, 40) : 'Vegetarian';
    const regionalCuisines = Array.isArray(body.regionalCuisines)
      ? body.regionalCuisines.slice(0, 6).map((c: unknown) => String(c).slice(0, 40))
      : ['North Indian', 'South Indian'];

    const existingShoppingSet = new Set(
      currentShopping.map((s: unknown) => String(s).trim().toLowerCase()).filter(Boolean)
    );
    const dismissedSet = new Set(
      dismissedNames.map((s: unknown) => String(s).trim().toLowerCase()).filter(Boolean)
    );

    try {
      const completion = await groq.chat.completions.create({
        model: GROQ_CHAT_MODEL,
        temperature: 0.45,
        max_tokens: 700,
        ...({ reasoning_effort: 'none' } as Record<string, unknown>),
        messages: [
          {
            role: 'system',
            content: `You are Sprout's Smart Grocery Planner for Indian households.
Recommend up to 5 practical, personalized grocery products based on the household's regular purchases, shopping history, dietary preferences, and current pantry.
Rules:
1. Prioritize replenishing regular staples from Frequent Purchases that are missing or running low/expiring in Current Inventory.
2. Add helpful complementary Indian ingredients that pair naturally with their regular purchases or regional cuisines (${regionalCuisines.join(', ')}).
3. Strictly DO NOT repeat any item already well-stocked in Current Inventory, already listed in Already on Shopping List, or in Excluded Items.
4. Use valid categories (${VALID_CATEGORIES.join(', ')}) and units (${VALID_UNITS.join(', ')}), with realistic Indian INR estimates.
5. Keep each reason crisp (1 short sentence mentioning whether it's a regular replenishment or complementary match).

Respond ONLY with a valid JSON object matching this exact structure:
{
  "suggestions": [
    {
      "name": "string",
      "category": "valid category string",
      "quantity": 1,
      "unit": "valid unit string",
      "estimatedPriceInr": 60,
      "reason": "string",
      "recommendationType": "replenish_regular" | "complementary" | "meal_match"
    }
  ]
}`,
          },
          {
            role: 'user',
            content: `Generate JSON smart shopping recommendations for:
Household size: ${householdSize}, Diet: ${dietaryPreference}, Cuisines: ${regionalCuisines.join(', ')}.
Regular Purchases & History: ${JSON.stringify(frequentPurchases)}
Current Active Inventory: ${JSON.stringify(inventory)}
Already on Shopping List: ${JSON.stringify(currentShopping)}
Excluded / Dismissed Items: ${JSON.stringify(dismissedNames)}`,
          },
        ],
        response_format: { type: 'json_object' },
      });

      const choice = completion.choices[0];
      if (choice?.message?.refusal) {
        return res.status(400).json({ error: choice.message.refusal });
      }
      const raw = choice?.message?.content?.trim() || '{"suggestions":[]}';
      const parsed = JSON.parse(raw) as { suggestions?: Array<Record<string, unknown>> };

      const wellStockedSet = new Set(
        inventory
          .filter((inv: Record<string, unknown>) => {
            if (!inv || typeof inv.name !== 'string') return false;
            const status = String(inv.expiryStatus || 'Fresh');
            const qty = Number(inv.quantity) || 0;
            const u = String(inv.unit || '');
            const isLow = qty <= 0.5 && (u === 'kg' || u === 'litre');
            return status === 'Fresh' && !isLow && qty > 0;
          })
          .map((inv: Record<string, unknown>) =>
            String(inv.name).replace(/\([^)]*\)/g, '').trim().toLowerCase()
          )
          .filter(Boolean)
      );

      // Server-side non-repetition guard
      const seenNames = new Set<string>();
      const filtered = (parsed.suggestions || []).filter((item) => {
        const clean = String(item.name || '').replace(/\([^)]*\)/g, '').trim().toLowerCase();
        if (!clean || seenNames.has(clean)) return false;
        if (existingShoppingSet.has(clean) || dismissedSet.has(clean) || wellStockedSet.has(clean)) {
          return false;
        }
        seenNames.add(clean);
        return true;
      });

      return res.json({ suggestions: filtered.slice(0, 5) });
    } catch (err) {
      return handleGroqError(res, err);
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Sprout server running at http://0.0.0.0:${PORT} (${IS_PROD ? 'production' : 'development'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Sprout server:', err);
  process.exit(1);
});
