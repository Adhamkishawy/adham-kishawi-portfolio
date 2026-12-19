import type { Locale } from '@/i18n/routing'
import { readBilingual } from '@/lib/content/shared'

export type TourBranchId = 'hiring' | 'client' | 'browsing'

export const TOUR_ROUTE_HREFS = ['/work', '/resume', '/services', '/contact', '/about', '/faq'] as const
export type TourRouteHref = (typeof TOUR_ROUTE_HREFS)[number]

export interface PublicTourBranch {
  id: TourBranchId
  chipLabel: string
  reply: string
  primaryLabel: string
  primaryHref: TourRouteHref
  secondaryLabel: string
  secondaryHref: TourRouteHref
}

export interface PublicCompanionTour {
  greeting: string
  routeHints: {
    work: string
    about: string
    services: string
    contact: string
  }
  branches: Record<TourBranchId, PublicTourBranch>
  reactions: {
    nightHint: string
    askTeaser: string
    throwAngry: string
    dustOff: string
    yawnNight: string
    shadesOn: string
  }
}

export const STARTER_COMPANION_TOUR_DATA = {
  greeting: {
    en: 'Welcome in — grab a coffee. What brings you to the studio today?',
    ar: 'أهلاً بيك في الاستوديو — استريح خد فنجان قهوة. بتدور على إيه النهاردة؟',
  },
  routeHints: {
    work: {
      en: 'Each case study opens with a 30-second TL;DR — role, decisions, and measured outcomes.',
      ar: 'كل دراسة حالة بتبدأ بملخص ٣٠ ثانية — دوري، القرارات المهمة، والنتايج.',
    },
    about: {
      en: 'This is the studio story and timeline, plus the books beside my desk.',
      ar: 'هنا قصة الاستوديو ومسيرتي بالتفصيل، مع الكتب اللي جنب مكتبي.',
    },
    services: {
      en: 'Clear deliverables and how we work together step by step — no guesswork.',
      ar: 'الخدمات واضحة مع خطوات الشغل سوا خطوة بخطوة — من غير تعقيد.',
    },
    contact: {
      en: 'Drop a quick brief here or jump straight to WhatsApp — I usually reply within 24 hours.',
      ar: 'ابعتلي تفاصيل بسيطة هنا أو كلمني واتساب مباشرة — بردّ عادةً خلال ٢٤ ساعة.',
    },
  },
  hiring: {
    chipLabel: { en: 'Hiring / Evaluating fit', ar: 'التوظيف / تقييم المستوى' },
    reply: {
      en: 'Let’s save your 30 seconds: start with real shipped case studies, or open the one-page Resume.',
      ar: 'خليني أوفرلك وقتك: ابدأ بمشاريع اتسلمت فعلياً، أو افتح السيرة الذاتية المختصرة في صفحة واحدة.',
    },
    primaryLabel: { en: 'See selected work', ar: 'شوف أبرز الأعمال' },
    primaryHref: '/work' as TourRouteHref,
    secondaryLabel: { en: 'Open Resume / CV', ar: 'افتح السيرة الذاتية' },
    secondaryHref: '/resume' as TourRouteHref,
  },
  client: {
    chipLabel: { en: 'I have a project', ar: 'عندي مشروع / فريلانس' },
    reply: {
      en: 'Let’s turn your idea into fast, maintainable product code — see how engagements run or send your brief.',
      ar: 'يلا نحول فكرتك لمنتج سريع وسهل الصيانة — شوف تفاصيل الخدمات أو ابعتلي تفاصيل مشروعك.',
    },
    primaryLabel: { en: 'Explore services', ar: 'استكشف الخدمات' },
    primaryHref: '/services' as TourRouteHref,
    secondaryLabel: { en: 'Start a conversation', ar: 'ابدأ التواصل' },
    secondaryHref: '/contact' as TourRouteHref,
  },
  browsing: {
    chipLabel: { en: 'Just exploring', ar: 'بتصفح الاستوديو بس' },
    reply: {
      en: 'Take a quiet look around — the studio story or any shipped build makes a great starting point.',
      ar: 'خد راحتك في اللفة — قصة الاستوديو أو المشاريع المنشورة بداية لطيفة جداً.',
    },
    primaryLabel: { en: 'Read studio story', ar: 'اقرأ قصة الاستوديو' },
    primaryHref: '/about' as TourRouteHref,
    secondaryLabel: { en: 'Browse work archive', ar: 'تصفح كل الأعمال' },
    secondaryHref: '/work' as TourRouteHref,
  },
  reactions: {
    nightHint: {
      en: 'Lamp’s on for the late shift — take your time exploring.',
      ar: 'المصباح منور لسهرتك — خد وقتك في استكشاف الشغل.',
    },
    askTeaser: {
      en: 'Looking for quick answers? Check the FAQ',
      ar: 'عندك سؤال سريع؟ بص على الأسئلة الشائعة',
    },
    throwAngry: {
      en: 'Hey, easy there! Watch the jacket.',
      ar: 'إيه يا عم بالراحة! هتبهدل الجاكيت.',
    },
    dustOff: {
      en: 'Alright… jacket’s clean again.',
      ar: 'ماشي ماشي… نفضّنا الجاكيت.',
    },
    yawnNight: {
      en: 'Lamp’s on — prime coding hours.',
      ar: 'المصباح نور… أحلى وقت للشغل.',
    },
    shadesOn: {
      en: 'Bright day out — shades on.',
      ar: 'الشمس حلوة — نلبس النظارة شوية.',
    },
  },
} as const

const ROUTE_SET: ReadonlySet<string> = new Set(TOUR_ROUTE_HREFS)

function normalizeHref(value: unknown, fallback: TourRouteHref): TourRouteHref {
  return typeof value === 'string' && ROUTE_SET.has(value) ? (value as TourRouteHref) : fallback
}

type RawTourBranch = {
  chipLabel?: { en?: string | null; ar?: string | null } | null
  reply?: { en?: string | null; ar?: string | null } | null
  primaryLabel?: { en?: string | null; ar?: string | null } | null
  primaryHref?: string | null
  secondaryLabel?: { en?: string | null; ar?: string | null } | null
  secondaryHref?: string | null
} | null

export type RawCompanionTourDoc = {
  greeting?: { en?: string | null; ar?: string | null } | null
  routeHints?: {
    work?: { en?: string | null; ar?: string | null } | null
    about?: { en?: string | null; ar?: string | null } | null
    services?: { en?: string | null; ar?: string | null } | null
    contact?: { en?: string | null; ar?: string | null } | null
  } | null
  hiring?: RawTourBranch
  client?: RawTourBranch
  browsing?: RawTourBranch
  reactions?: {
    nightHint?: { en?: string | null; ar?: string | null } | null
    askTeaser?: { en?: string | null; ar?: string | null } | null
    throwAngry?: { en?: string | null; ar?: string | null } | null
    dustOff?: { en?: string | null; ar?: string | null } | null
    yawnNight?: { en?: string | null; ar?: string | null } | null
    shadesOn?: { en?: string | null; ar?: string | null } | null
  } | null
} | null

export function mapCompanionTour(
  doc: RawCompanionTourDoc | undefined,
  locale: Locale,
): PublicCompanionTour {
  const s = STARTER_COMPANION_TOUR_DATA
  const mapBranch = (id: TourBranchId): PublicTourBranch => {
    const raw = doc?.[id]
    const def = s[id]
    return {
      id,
      chipLabel: readBilingual(raw?.chipLabel, locale) || def.chipLabel[locale],
      reply: readBilingual(raw?.reply, locale) || def.reply[locale],
      primaryLabel: readBilingual(raw?.primaryLabel, locale) || def.primaryLabel[locale],
      primaryHref: normalizeHref(raw?.primaryHref, def.primaryHref),
      secondaryLabel: readBilingual(raw?.secondaryLabel, locale) || def.secondaryLabel[locale],
      secondaryHref: normalizeHref(raw?.secondaryHref, def.secondaryHref),
    }
  }

  return {
    greeting: readBilingual(doc?.greeting, locale) || s.greeting[locale],
    routeHints: {
      work: readBilingual(doc?.routeHints?.work, locale) || s.routeHints.work[locale],
      about: readBilingual(doc?.routeHints?.about, locale) || s.routeHints.about[locale],
      services: readBilingual(doc?.routeHints?.services, locale) || s.routeHints.services[locale],
      contact: readBilingual(doc?.routeHints?.contact, locale) || s.routeHints.contact[locale],
    },
    branches: {
      hiring: mapBranch('hiring'),
      client: mapBranch('client'),
      browsing: mapBranch('browsing'),
    },
    reactions: {
      nightHint: readBilingual(doc?.reactions?.nightHint, locale) || s.reactions.nightHint[locale],
      askTeaser: readBilingual(doc?.reactions?.askTeaser, locale) || s.reactions.askTeaser[locale],
      throwAngry: readBilingual(doc?.reactions?.throwAngry, locale) || s.reactions.throwAngry[locale],
      dustOff: readBilingual(doc?.reactions?.dustOff, locale) || s.reactions.dustOff[locale],
      yawnNight: readBilingual(doc?.reactions?.yawnNight, locale) || s.reactions.yawnNight[locale],
      shadesOn: readBilingual(doc?.reactions?.shadesOn, locale) || s.reactions.shadesOn[locale],
    },
  }
}

export const DEFAULT_COMPANION_TOUR: Record<Locale, PublicCompanionTour> = {
  en: mapCompanionTour(null, 'en'),
  ar: mapCompanionTour(null, 'ar'),
}
