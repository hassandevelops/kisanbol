import { Cnic, formatPaisa, kgToGrams, maundsToGrams, normalizePkMobile, rupeesToPaisa, type WalletProvider } from "@kisanbol/shared";
import { ApiError, type AgentApi, type CropInfo } from "./api-client";

/** One agent utterance: Urdu is spoken, English is shown alongside for non-Urdu readers. */
export type Say = { ur: string; en: string; done?: boolean; handoff?: boolean };

type Step =
  | "name" | "village" | "tehsil" | "district" | "cnic" | "crops" | "wallet_provider" | "wallet_number" | "confirm_profile"
  | "menu" | "l_crop" | "l_qty" | "l_grade" | "l_price" | "confirm_listing" | "done";

const ALIASES: Record<string, string[]> = {
  tomato: ["tamatar", "tomato", "ٹماٹر"],
  onion: ["piyaz", "pyaz", "onion", "پیاز"],
  potato: ["aloo", "alu", "potato", "آلو"],
  okra: ["bhindi", "okra", "بھنڈی"],
  brinjal: ["baingan", "bengan", "brinjal", "بینگن"],
  spinach: ["palak", "spinach", "پالک"],
};

const toAsciiDigits = (s: string) =>
  s.replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0)).replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
const digitsOf = (s: string) => toAsciiDigits(s).replace(/\D/g, "");
const numberOf = (s: string) => {
  const m = toAsciiDigits(s).replace(/,/g, "").match(/\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
};
const isYes = (s: string) => /^(1|yes|haan|han|haa|ji|jee|theek|ہاں|جی|ٹھیک)/i.test(s.trim());
const isNo = (s: string) => /^(2|no|nahi|nahin|na|نہیں|نہ)/i.test(s.trim());
const spaced = (digits: string) => digits.split("").join(" ");
const kg = (g: number) => `${g / 1000} kg`;

export class Dialogue {
  private step: Step = "name";
  private fails = 0;
  private callId = "";
  private farmer: { id: string; name: string; district: string } | null = null;
  private crops: CropInfo[] = [];
  private profile: Record<string, string> & { cropSlugs?: string[] } = {};
  private listing: { crop?: CropInfo; qtyG?: number; gradeSlug?: string; pricePaisa?: number } = {};

  constructor(private api: AgentApi, private callerPhone: string) {}

  async start(): Promise<Say> {
    const [call, context, crops] = await Promise.all([
      this.api.startCall(this.callerPhone),
      this.api.farmerByPhone(this.callerPhone),
      this.api.crops(),
    ]);
    this.callId = call.id;
    this.crops = crops;
    if (context) {
      this.farmer = context.farmer;
      this.step = "l_crop";
      return { ur: `السلام علیکم ${context.farmer.name}! کون سی فصل بیچنی ہے؟`, en: `Welcome back ${context.farmer.name}! Which crop do you want to sell?` };
    }
    this.step = "name";
    return {
      ur: "السلام علیکم! کسان بول میں خوش آمدید۔ آپ کی دکان بنانے کے لیے یہ کال ریکارڈ ہو رہی ہے۔ آپ کا نام کیا ہے؟",
      en: "Welcome to KisanBol! This call is recorded to set up your shop. What is your name?",
    };
  }

  async turn(input: string): Promise<Say> {
    const text = input.trim();
    if (/insaan|human|person|بندے|انسان/i.test(text)) return this.handoff();
    const reply = await this.handle(text);
    if (reply) {
      this.fails = 0;
      return reply;
    }
    this.fails += 1;
    if (this.fails >= 2) return this.handoff();
    return { ur: "معاف کیجیے، سمجھ نہیں آیا۔ دوبارہ بتائیں۔", en: "Sorry, I didn't understand. Please say that again." };
  }

  private handoff(): Say {
    this.step = "done";
    return { ur: "میں آپ کو ہمارے ساتھی سے ملا رہا ہوں۔", en: "Connecting you to a person from our team.", done: true, handoff: true };
  }

  /** Returns null when the answer couldn't be understood. */
  private async handle(text: string): Promise<Say | null> {
    const p = this.profile;
    switch (this.step) {
      case "name":
        if (text.length < 2) return null;
        p.name = text;
        this.step = "village";
        return { ur: `شکریہ ${text}۔ آپ کا گاؤں کون سا ہے؟`, en: `Thanks ${text}. Which village are you from?` };
      case "village":
        p.village = text;
        this.step = "tehsil";
        return { ur: "تحصیل کون سی ہے؟", en: "Which tehsil?" };
      case "tehsil":
        p.tehsil = text;
        this.step = "district";
        return { ur: "ضلع کون سا ہے؟", en: "Which district?" };
      case "district":
        p.district = text;
        this.step = "cnic";
        return { ur: "اپنا شناختی کارڈ نمبر ایک ایک ہندسہ کر کے بتائیں۔", en: "Say your CNIC number, digit by digit." };
      case "cnic": {
        const cnic = Cnic.safeParse(digitsOf(text));
        if (!cnic.success) return null;
        p.cnic = cnic.data;
        this.step = "crops";
        return { ur: `${spaced(cnic.data)}۔ آپ کون سی فصلیں اگاتے ہیں؟`, en: `CNIC ${spaced(cnic.data)}. Which crops do you grow?` };
      }
      case "crops": {
        const found = this.matchCrops(text);
        if (!found.length) return null;
        p.cropSlugs = found.map((c) => c.slug);
        this.step = "wallet_provider";
        return { ur: "پیسے کس میں لیں گے؟ جاز کیش کے لیے ایک، ایزی پیسہ کے لیے دو۔", en: "Where should we pay you? 1 for JazzCash, 2 for Easypaisa." };
      }
      case "wallet_provider": {
        const provider: WalletProvider | null = /jazz|جاز|^1/i.test(text) ? "jazzcash" : /easy|ایزی|^2/i.test(text) ? "easypaisa" : null;
        if (!provider) return null;
        p.walletProvider = provider;
        this.step = "wallet_number";
        return { ur: "والٹ نمبر بتائیں، یا کہیں 'یہی نمبر'۔", en: "Say the wallet number, or say 'same number'." };
      }
      case "wallet_number": {
        const same = /same|yahi|wahi|یہی|وہی/i.test(text);
        const wallet = same ? this.callerPhone : normalizePkMobile(digitsOf(text));
        if (!wallet) return null;
        p.walletNumber = wallet;
        this.step = "confirm_profile";
        const names = (p.cropSlugs ?? []).map((s) => this.crops.find((c) => c.slug === s)?.nameUr ?? s).join("، ");
        return {
          ur: `تصدیق کریں: ${p.name}، گاؤں ${p.village}، تحصیل ${p.tehsil}، ضلع ${p.district}۔ شناختی کارڈ ${spaced(p.cnic!)}۔ فصلیں ${names}۔ والٹ ${spaced(wallet.slice(3))}۔ کیا یہ ٹھیک ہے؟ ہاں یا نہیں۔`,
          en: `Please confirm: ${p.name}, ${p.village}, ${p.tehsil}, ${p.district}. CNIC ${spaced(p.cnic!)}. Crops: ${p.cropSlugs!.join(", ")}. ${p.walletProvider} ${wallet}. Is this correct? Yes or no.`,
        };
      }
      case "confirm_profile":
        if (isNo(text)) {
          this.step = "name";
          return { ur: "ٹھیک ہے، دوبارہ شروع کرتے ہیں۔ آپ کا نام؟", en: "OK, let's start again. Your name?" };
        }
        if (!isYes(text)) return null;
        try {
          this.farmer = await this.api.createFarmer({
            phone: this.callerPhone,
            name: p.name!,
            language: "ur",
            village: p.village!,
            tehsil: p.tehsil!,
            district: p.district!,
            cnic: p.cnic!,
            cropSlugs: p.cropSlugs!,
            walletProvider: p.walletProvider as WalletProvider,
            walletNumber: p.walletNumber!,
            sourceCallId: this.callId,
            confirmed: true,
          });
        } catch (e) {
          if (e instanceof ApiError && e.code === "farmer_exists") {
            this.step = "done";
            return { ur: "یہ نمبر یا شناختی کارڈ پہلے سے رجسٹر ہے۔ ہمارا ساتھی آپ سے رابطہ کرے گا۔", en: "This phone or CNIC is already registered. Our team will contact you.", done: true, handoff: true };
          }
          throw e;
        }
        this.step = "menu";
        return { ur: "آپ کی دکان بن گئی! تصدیق تک یہ زیرِ جائزہ رہے گی۔ کیا ابھی کوئی فصل بیچنی ہے؟", en: "Your shop is created (pending verification). Do you want to list produce now?" };
      case "menu":
        if (isNo(text)) return this.goodbye();
        if (!isYes(text)) return null;
        this.step = "l_crop";
        return { ur: "کون سی فصل؟", en: "Which crop?" };
      case "l_crop": {
        const [crop] = this.matchCrops(text);
        if (!crop) return null;
        this.listing = { crop };
        this.step = "l_qty";
        return { ur: `${crop.nameUr} کتنا ہے؟ کلو یا من میں بتائیں۔`, en: `How much ${crop.nameEn}? In kg or maunds.` };
      }
      case "l_qty": {
        const n = numberOf(text);
        if (!n || n <= 0) return null;
        const maunds = /mann|maund|man\b|من/i.test(text);
        this.listing.qtyG = maunds ? maundsToGrams(n) : kgToGrams(n);
        this.step = "l_grade";
        const g = this.listing.crop!.grades;
        return {
          ur: `${kg(this.listing.qtyG)}۔ معیار کیسا ہے؟ ${g.map((x, i) => `${i + 1} ${x.nameUr}`).join("، ")}`,
          en: `${kg(this.listing.qtyG)}. What quality? ${g.map((x, i) => `${i + 1} = ${x.nameEn}`).join(", ")}`,
        };
      }
      case "l_grade": {
        const grades = this.listing.crop!.grades;
        const i = numberOf(text);
        const grade = (i && grades[i - 1]) || grades.find((g) => text.includes(g.nameUr) || text.toLowerCase().includes(g.nameEn.toLowerCase()));
        if (!grade) return null;
        this.listing.gradeSlug = grade.slug;
        this.step = "l_price";
        const price = await this.api.mandiPrice(this.listing.crop!.slug, this.farmer!.district);
        return price
          ? {
              ur: `آج ${price.mandi} منڈی میں ریٹ ${formatPaisa(price.modalPaisaPerKg)} فی کلو ہے۔ ہم ${formatPaisa(price.suggestedPaisaPerKg)} تجویز کرتے ہیں۔ آپ کا ریٹ فی کلو؟`,
              en: `Today's ${price.mandi} mandi rate is ${formatPaisa(price.modalPaisaPerKg)}/kg. We suggest ${formatPaisa(price.suggestedPaisaPerKg)}. Your price per kg?`,
            }
          : { ur: "آپ فی کلو کتنے روپے لیں گے؟", en: "What is your price per kg in rupees?" };
      }
      case "l_price": {
        const n = numberOf(text);
        if (!n || n <= 0) return null;
        this.listing.pricePaisa = rupeesToPaisa(n);
        this.step = "confirm_listing";
        const l = this.listing;
        return {
          ur: `تصدیق کریں: ${l.crop!.nameUr}، ${kg(l.qtyG!)}، ${formatPaisa(l.pricePaisa!)} فی کلو، آج سے ایک ہفتے کے لیے۔ ٹھیک ہے؟`,
          en: `Confirm: ${l.crop!.nameEn}, ${kg(l.qtyG!)}, ${formatPaisa(l.pricePaisa!)}/kg, available for a week from today. Correct?`,
        };
      }
      case "confirm_listing": {
        if (isNo(text)) {
          this.step = "l_crop";
          return { ur: "ٹھیک ہے، کون سی فصل؟", en: "OK, which crop?" };
        }
        if (!isYes(text)) return null;
        const l = this.listing;
        const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
        await this.api.createListing({
          farmerId: this.farmer!.id,
          cropSlug: l.crop!.slug,
          gradeSlug: l.gradeSlug!,
          qtyG: l.qtyG!,
          pricePerKgPaisa: l.pricePaisa!,
          readyFrom: day(0),
          availableUntil: day(7),
          sourceCallId: this.callId,
          confirmed: true,
        });
        this.step = "menu";
        return { ur: "آپ کی فصل خریداروں کو نظر آ رہی ہے۔ آپ کو پوری قیمت ملے گی۔ کوئی اور فصل؟", en: "Your produce is now live for buyers. You get the full price. Another crop?" };
      }
      case "done":
        return this.goodbye();
    }
  }

  private goodbye(): Say {
    this.step = "done";
    return { ur: "شکریہ! آرڈر آنے پر ہم آپ کو کال کریں گے۔ اللہ حافظ۔", en: "Thank you! We'll call you when an order comes. Goodbye.", done: true };
  }

  private matchCrops(text: string): CropInfo[] {
    const t = text.toLowerCase();
    return this.crops.filter((c) => [c.slug, c.nameEn.toLowerCase(), c.nameUr, ...(ALIASES[c.slug] ?? [])].some((a) => t.includes(a)));
  }
}
