/**
 * Every custom string of the 2FA admin UI, EN + Egyptian Arabic (batch C decision:
 * the view is a plain client component, so the strings live in this dictionary
 * instead of Payload's server-side `i18n.translations` — the language is picked with
 * useTranslation().i18n.language, which follows the account's preferredAdminLanguage
 * through the `${cookiePrefix}-lng` cookie set in Users.ts).
 *
 * Bilingual parity rule: every key exists in BOTH locales (constitution, FR parity).
 */
export type TwoFactorLang = 'en' | 'ar'

export const twoFactorStrings = {
  en: {
    loading: 'Checking your sign-in state…',
    loggedOutTitle: 'Two-step sign-in',
    loggedOutBody: 'Please sign in with your password first.',
    goToLogin: 'Go to sign-in',
    verifyTitle: 'Two-step verification',
    verifyIntro: 'Enter the 6-digit code from your authenticator app.',
    codeLabel: '6-digit code',
    codePlaceholder: 'e.g. 123456',
    verifyButton: 'Verify',
    useBackupInstead: 'Use a backup code instead',
    useAppCodeInstead: 'Use a code from your app instead',
    backupCodeLabel: 'Backup code',
    backupCodePlaceholder: 'e.g. A1B2C3D4E5',
    backupVerifyButton: 'Verify backup code',
    mustReEnrolTitle: 'Set up two-step sign-in again',
    mustReEnrolBody:
      'You signed in with a backup code, so your remaining codes are fewer. Set two-step sign-in up again to get ten fresh codes.',
    reEnrolButton: 'Set up again',
    reEnrolSkip: 'Continue to the dashboard for now',
    setUpTitle: 'Set up two-step sign-in',
    setUpIntro:
      'Scan this QR code with your authenticator app (Google Authenticator, Authy, …). The code it shows unlocks your dashboard at every sign-in.',
    setUpManualKey: 'Or enter this key manually:',
    setUpCodeLabel: 'Code from your app',
    setUpConfirmButton: 'Confirm and finish',
    backupCodesTitle: 'Save your backup codes',
    backupCodesIntro:
      'These ten one-time codes are your way in if the app is unavailable. They are shown only this once — save them somewhere safe now.',
    backupCodesSavedButton: "I saved them — continue to the dashboard",
    errorGeneric: 'Something went wrong. Please try again.',
    errorWrongCode: 'Wrong code. Try again.',
  },
  ar: {
    loading: 'بنشوف حالة الدخول بتاعتك…',
    loggedOutTitle: 'تسجيل الدخول بخطوتين',
    loggedOutBody: 'لازم تسجّل الدخول بكلمة السر الأول.',
    goToLogin: 'روح لصفحة الدخول',
    verifyTitle: 'التحقق بخطوتين',
    verifyIntro: 'اكتب الكود المكوّن من ٦ أرقام من تطبيق المصادقة.',
    codeLabel: 'الكود المكوّن من ٦ أرقام',
    codePlaceholder: 'مثال: ١٢٣٤٥٦',
    verifyButton: 'تحقّق',
    useBackupInstead: 'استخدم كود احتياطي بدل منه',
    useAppCodeInstead: 'استخدم كود من التطبيق بدل منه',
    backupCodeLabel: 'الكود الاحتياطي',
    backupCodePlaceholder: 'مثال: A1B2C3D4E5',
    backupVerifyButton: 'تحقّق من الكود الاحتياطي',
    mustReEnrolTitle: 'ظبّط التحقق بخطوتين من جديد',
    mustReEnrolBody:
      'سجّلت الدخول بكود احتياطي، فالأكواد اللي فاضلة قلّت. ظبّط التحقق بخطوتين تاني عشان تاخد عشر أكواد جديدة.',
    reEnrolButton: 'ظبّطه من جديد',
    reEnrolSkip: 'كمّل للوحة التحكم دلوقتي',
    setUpTitle: 'ظبّط تسجيل الدخول بخطوتين',
    setUpIntro:
      'امسح الكود ده بتطبيق المصادقة عندك (Google Authenticator أو Authy مثلًا). الكود اللي هيظهر منه هو اللي هيفتح لوحة التحكم في كل مرة تسجّل فيها.',
    setUpManualKey: 'أو اكتب المفتاح ده يدويًا:',
    setUpCodeLabel: 'الكود من التطبيق',
    setUpConfirmButton: 'أكّد وخلّص',
    backupCodesTitle: 'احفظ أكواد الاحتياط',
    backupCodesIntro:
      'العشر أكواد دول بيستخدموا مرة واحدة كل واحد، وهما طريقة دخولك لو التطبيق مش متاح. هيتعرضوا المرة دي بس — احفظهم في مكان أمان دلوقتي.',
    backupCodesSavedButton: 'حفظتهم — كمّل للوحة التحكم',
    errorGeneric: 'حصلت مشكلة. جرّب تاني.',
    errorWrongCode: 'الكود غلط. جرّب تاني.',
  },
} as const

export type TwoFactorStrings = (typeof twoFactorStrings)['en']

/** The language of the 2FA UI from Payload's admin i18n language code. */
export function twoFactorLang(adminLanguage: string | undefined | null): TwoFactorLang {
  return adminLanguage?.toLowerCase().startsWith('ar') ? 'ar' : 'en'
}
