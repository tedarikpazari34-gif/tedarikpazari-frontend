import { adminOrdersTranslations } from "./adminOrdersTranslations";

export const financeLanguages = ["tr", "en", "ka", "ru", "de", "ar", "uz"] as const;
export type FinanceLanguage = typeof financeLanguages[number];

const labels = {
  tr: {
    reconcileTitle: "iyzico Ödeme Mutabakatı",
    reconcileDescription: "Elle inceleme gerektiren iyzico ödeme kayıtları",
    reconcileLoading: "Ödeme kayıtları yükleniyor...",
    reconcileEmpty: "İnceleme bekleyen ödeme bulunmuyor.",
    order: "Sipariş",
    buyer: "Alıcı",
    seller: "Satıcı",
    orderStatus: "Sipariş durumu",
    attemptId: "Ödeme denemesi numarası",
    paymentId: "iyzico ödeme numarası",
    reviewedAt: "İncelemeye alınma",
    inspect: "iyzico'da Kontrol Et",
    markFailed: "Başarısız Olarak Sonuçlandır",
    failedReasonPrompt: "Bu ödeme kaydını başarısız olarak sonuçlandırma gerekçesini yazın (en az 10 karakter):",
    failedConfirm: "İncelemedeki ödeme kaydı başarısız olarak sonuçlandırılacak. Devam edilsin mi?",
    failedSuccess: "Ödeme incelemesi başarısız olarak sonuçlandırıldı.",
    webhookTitle: "iyzico Bildirim İncelemesi",
    webhookDescription: "Bildirimler yalnızca görüntülenir. Bu ekrandan ödeme onaylanmaz.",
    webhookFilter: "Bildirim durum filtresi",
    all: "Tümü",
    received: "Alındı",
    investigation: "İnceleme gerekli",
    loading: "Yükleniyor...",
    webhookEmpty: "Bildirim kaydı bulunamadı.",
    eventType: "Bildirim türü",
    paymentStatus: "Ödeme bildirimi",
    deliveryCount: "Bildirim sayısı",
    date: "Tarih",
    refresh: "Yenile",
  },
  en: {
    reconcileTitle: "iyzico Payment Reconciliation",
    reconcileDescription: "iyzico payments requiring manual review",
    reconcileLoading: "Loading payments...",
    reconcileEmpty: "No payments awaiting review.",
    order: "Order",
    buyer: "Buyer",
    seller: "Seller",
    orderStatus: "Order status",
    attemptId: "Payment attempt ID",
    paymentId: "iyzico payment ID",
    reviewedAt: "Reviewed at",
    inspect: "Inspect with iyzico",
    markFailed: "Resolve as Failed",
    failedReasonPrompt: "Enter a reason for resolving this payment as failed (at least 10 characters):",
    failedConfirm: "This payment review will be resolved as failed. Continue?",
    failedSuccess: "Payment review resolved as failed.",
    webhookTitle: "iyzico Webhook Review",
    webhookDescription: "Notifications are read-only. Payments cannot be approved here.",
    webhookFilter: "Notification status filter",
    all: "All",
    received: "Received",
    investigation: "Investigation required",
    loading: "Loading...",
    webhookEmpty: "No notifications found.",
    eventType: "Event type",
    paymentStatus: "Payment status",
    deliveryCount: "Delivery count",
    date: "Date",
    refresh: "Refresh",
  },
  ka: {
    reconcileTitle: "iyzico-ს გადახდების შეჯერება",
    reconcileDescription: "ხელით შესამოწმებელი iyzico-ს გადახდები",
    reconcileLoading: "გადახდები იტვირთება...",
    reconcileEmpty: "შესამოწმებელი გადახდები არ არის.",
    order: "შეკვეთა",
    buyer: "მყიდველი",
    seller: "გამყიდველი",
    orderStatus: "შეკვეთის სტატუსი",
    attemptId: "გადახდის მცდელობის ნომერი",
    paymentId: "iyzico-ს გადახდის ნომერი",
    reviewedAt: "შემოწმების დრო",
    inspect: "შემოწმება iyzico-ში",
    markFailed: "წარუმატებლად დასრულება",
    failedReasonPrompt: "შეიყვანეთ წარუმატებლად დასრულების მიზეზი (მინიმუმ 10 სიმბოლო):",
    failedConfirm: "გადახდის შემოწმება წარუმატებლად დასრულდება. გააგრძელოთ?",
    failedSuccess: "გადახდის შემოწმება წარუმატებლად დასრულდა.",
    webhookTitle: "iyzico-ს შეტყობინებების შემოწმება",
    webhookDescription: "შეტყობინებები მხოლოდ სანახავადაა. აქ გადახდის დამტკიცება შეუძლებელია.",
    webhookFilter: "შეტყობინების სტატუსის ფილტრი",
    all: "ყველა",
    received: "მიღებულია",
    investigation: "საჭიროა შემოწმება",
    loading: "იტვირთება...",
    webhookEmpty: "შეტყობინებები არ მოიძებნა.",
    eventType: "შეტყობინების ტიპი",
    paymentStatus: "გადახდის სტატუსი",
    deliveryCount: "შეტყობინებების რაოდენობა",
    date: "თარიღი",
    refresh: "განახლება",
  },
  ru: {
    reconcileTitle: "Сверка платежей iyzico",
    reconcileDescription: "Платежи iyzico для ручной проверки",
    reconcileLoading: "Загрузка платежей...",
    reconcileEmpty: "Нет платежей, ожидающих проверки.",
    order: "Заказ",
    buyer: "Покупатель",
    seller: "Продавец",
    orderStatus: "Статус заказа",
    attemptId: "Номер попытки оплаты",
    paymentId: "Номер платежа iyzico",
    reviewedAt: "Дата проверки",
    inspect: "Проверить в iyzico",
    markFailed: "Отметить как неуспешный",
    failedReasonPrompt: "Укажите причину неуспешного завершения (не менее 10 символов):",
    failedConfirm: "Проверка платежа будет завершена как неуспешная. Продолжить?",
    failedSuccess: "Проверка платежа завершена с неуспешным результатом.",
    webhookTitle: "Проверка уведомлений iyzico",
    webhookDescription: "Уведомления доступны только для просмотра. Подтвердить платёж здесь нельзя.",
    webhookFilter: "Фильтр уведомлений",
    all: "Все",
    received: "Получено",
    investigation: "Требуется проверка",
    loading: "Загрузка...",
    webhookEmpty: "Уведомлений не найдено.",
    eventType: "Тип уведомления",
    paymentStatus: "Статус платежа",
    deliveryCount: "Число уведомлений",
    date: "Дата",
    refresh: "Обновить",
  },
  de: {
    reconcileTitle: "iyzico-Zahlungsabgleich",
    reconcileDescription: "iyzico-Zahlungen zur manuellen Prüfung",
    reconcileLoading: "Zahlungen werden geladen...",
    reconcileEmpty: "Keine Zahlungen zur Prüfung.",
    order: "Bestellung",
    buyer: "Käufer",
    seller: "Verkäufer",
    orderStatus: "Bestellstatus",
    attemptId: "Zahlungsversuchsnummer",
    paymentId: "iyzico-Zahlungsnummer",
    reviewedAt: "Geprüft am",
    inspect: "Bei iyzico prüfen",
    markFailed: "Als fehlgeschlagen abschließen",
    failedReasonPrompt: "Grund für den fehlgeschlagenen Abschluss eingeben (mindestens 10 Zeichen):",
    failedConfirm: "Diese Zahlungsprüfung wird als fehlgeschlagen abgeschlossen. Fortfahren?",
    failedSuccess: "Zahlungsprüfung als fehlgeschlagen abgeschlossen.",
    webhookTitle: "iyzico-Benachrichtigungsprüfung",
    webhookDescription: "Benachrichtigungen sind schreibgeschützt. Zahlungen werden hier nicht genehmigt.",
    webhookFilter: "Benachrichtigungsfilter",
    all: "Alle",
    received: "Empfangen",
    investigation: "Prüfung erforderlich",
    loading: "Wird geladen...",
    webhookEmpty: "Keine Benachrichtigungen vorhanden.",
    eventType: "Ereignistyp",
    paymentStatus: "Zahlungsstatus",
    deliveryCount: "Anzahl der Benachrichtigungen",
    date: "Datum",
    refresh: "Aktualisieren",
  },
  ar: {
    reconcileTitle: "تسوية مدفوعات iyzico",
    reconcileDescription: "مدفوعات iyzico التي تتطلب مراجعة يدوية",
    reconcileLoading: "جارٍ تحميل المدفوعات...",
    reconcileEmpty: "لا توجد مدفوعات بانتظار المراجعة.",
    order: "الطلب",
    buyer: "المشتري",
    seller: "البائع",
    orderStatus: "حالة الطلب",
    attemptId: "رقم محاولة الدفع",
    paymentId: "رقم دفعة iyzico",
    reviewedAt: "وقت المراجعة",
    inspect: "التحقق عبر iyzico",
    markFailed: "إنهاء باعتباره فاشلاً",
    failedReasonPrompt: "أدخل سبب اعتبار الدفعة فاشلة (10 أحرف على الأقل):",
    failedConfirm: "سيتم إنهاء مراجعة الدفع باعتبارها فاشلة. هل تريد المتابعة؟",
    failedSuccess: "تم إنهاء مراجعة الدفع باعتبارها فاشلة.",
    webhookTitle: "مراجعة إشعارات iyzico",
    webhookDescription: "الإشعارات للعرض فقط. لا يمكن الموافقة على الدفع من هنا.",
    webhookFilter: "تصفية الإشعارات",
    all: "الكل",
    received: "تم الاستلام",
    investigation: "تتطلب المراجعة",
    loading: "جارٍ التحميل...",
    webhookEmpty: "لا توجد إشعارات.",
    eventType: "نوع الإشعار",
    paymentStatus: "حالة الدفع",
    deliveryCount: "عدد الإشعارات",
    date: "التاريخ",
    refresh: "تحديث",
  },
  uz: {
    reconcileTitle: "iyzico to‘lovlarini solishtirish",
    reconcileDescription: "Qo‘lda tekshiriladigan iyzico to‘lovlari",
    reconcileLoading: "To‘lovlar yuklanmoqda...",
    reconcileEmpty: "Tekshiriladigan to‘lovlar yo‘q.",
    order: "Buyurtma",
    buyer: "Xaridor",
    seller: "Sotuvchi",
    orderStatus: "Buyurtma holati",
    attemptId: "To‘lov urinishi raqami",
    paymentId: "iyzico to‘lov raqami",
    reviewedAt: "Tekshirilgan vaqt",
    inspect: "iyzico orqali tekshirish",
    markFailed: "Muvaffaqiyatsiz deb yakunlash",
    failedReasonPrompt: "To‘lovni muvaffaqiyatsiz deb yakunlash sababini kiriting (kamida 10 belgi):",
    failedConfirm: "To‘lov tekshiruvi muvaffaqiyatsiz deb yakunlanadi. Davom etilsinmi?",
    failedSuccess: "To‘lov tekshiruvi muvaffaqiyatsiz deb yakunlandi.",
    webhookTitle: "iyzico bildirishnomalarini tekshirish",
    webhookDescription: "Bildirishnomalar faqat ko‘rish uchun. Bu yerda to‘lov tasdiqlanmaydi.",
    webhookFilter: "Bildirishnoma filtri",
    all: "Barchasi",
    received: "Qabul qilindi",
    investigation: "Tekshirish kerak",
    loading: "Yuklanmoqda...",
    webhookEmpty: "Bildirishnomalar topilmadi.",
    eventType: "Bildirishnoma turi",
    paymentStatus: "To‘lov holati",
    deliveryCount: "Bildirishnomalar soni",
    date: "Sana",
    refresh: "Yangilash",
  },
} as const;

const paymentStatuses = {
  tr: {
    INITIATED: "Başlatıldı",
    REVIEW: "İncelemede",
    SUCCESS: "Başarılı",
    FAILED: "Başarısız",
    RECEIVED: "Alındı",
    INVESTIGATION_REQUIRED: "İnceleme gerekli",
  },
  en: {
    INITIATED: "Initiated",
    REVIEW: "Under review",
    SUCCESS: "Successful",
    FAILED: "Failed",
    RECEIVED: "Received",
    INVESTIGATION_REQUIRED: "Investigation required",
  },
  ka: {
    INITIATED: "დაწყებულია",
    REVIEW: "განიხილება",
    SUCCESS: "წარმატებულია",
    FAILED: "წარუმატებელია",
    RECEIVED: "მიღებულია",
    INVESTIGATION_REQUIRED: "საჭიროა შემოწმება",
  },
  ru: {
    INITIATED: "Начато",
    REVIEW: "На проверке",
    SUCCESS: "Успешно",
    FAILED: "Неуспешно",
    RECEIVED: "Получено",
    INVESTIGATION_REQUIRED: "Требуется проверка",
  },
  de: {
    INITIATED: "Gestartet",
    REVIEW: "In Prüfung",
    SUCCESS: "Erfolgreich",
    FAILED: "Fehlgeschlagen",
    RECEIVED: "Empfangen",
    INVESTIGATION_REQUIRED: "Prüfung erforderlich",
  },
  ar: {
    INITIATED: "بدأت العملية",
    REVIEW: "قيد المراجعة",
    SUCCESS: "ناجح",
    FAILED: "فاشل",
    RECEIVED: "تم الاستلام",
    INVESTIGATION_REQUIRED: "تتطلب المراجعة",
  },
  uz: {
    INITIATED: "Boshlangan",
    REVIEW: "Tekshirilmoqda",
    SUCCESS: "Muvaffaqiyatli",
    FAILED: "Muvaffaqiyatsiz",
    RECEIVED: "Qabul qilindi",
    INVESTIGATION_REQUIRED: "Tekshirish kerak",
  },
} as const;

export type FinanceUiKey = keyof typeof labels.tr;

function resolveLanguage(value: string): FinanceLanguage {
  const code = value.toLowerCase().split("-")[0];
  return financeLanguages.find(item => item === code) ?? "tr";
}

export function financeUiText(language: string, key: FinanceUiKey): string {
  return labels[resolveLanguage(language)][key];
}

export function financeStatusText(language: string, code: string | null | undefined): string {
  if (!code) return "-";
  const lang = resolveLanguage(language);
  const payment = paymentStatuses[lang] as Record<string, string>;
  const orders = adminOrdersTranslations[lang].statusLabels as Record<string, string>;
  return payment[code] ?? orders[code] ?? code;
}

// Display-only labels. API and database codes remain unchanged.
const financeLedgerLabels = {
  tr: {
    ESCROW_REFUND_BUYER: "Alıcıya emanet tutardan iade",
    COMMISSION_REVERSAL: "Komisyon iadesi",
    ADJUSTMENT: "Finansal düzeltme",
  },
  en: {
    ESCROW_REFUND_BUYER: "Escrow refund to buyer",
    COMMISSION_REVERSAL: "Commission reversal",
    ADJUSTMENT: "Financial adjustment",
  },
  ka: {
    ESCROW_REFUND_BUYER: "მყიდველისთვის თანხის დაბრუნება",
    COMMISSION_REVERSAL: "საკომისიოს დაბრუნება",
    ADJUSTMENT: "ფინანსური კორექტირება",
  },
  ru: {
    ESCROW_REFUND_BUYER: "Возврат средств покупателю",
    COMMISSION_REVERSAL: "Возврат комиссии",
    ADJUSTMENT: "Финансовая корректировка",
  },
  de: {
    ESCROW_REFUND_BUYER: "Treuhand-Erstattung an Käufer",
    COMMISSION_REVERSAL: "Provisionsrückbuchung",
    ADJUSTMENT: "Finanzielle Korrektur",
  },
  ar: {
    ESCROW_REFUND_BUYER: "رد المبلغ المحجوز إلى المشتري",
    COMMISSION_REVERSAL: "عكس العمولة",
    ADJUSTMENT: "تسوية مالية",
  },
  uz: {
    ESCROW_REFUND_BUYER: "Xaridorga saqlangan mablag‘ni qaytarish",
    COMMISSION_REVERSAL: "Komissiyani qaytarish",
    ADJUSTMENT: "Moliyaviy tuzatish",
  },
} as const;

const financeWebhookLabels = {
  tr: {
    PAYMENT_SUCCESS: "Ödeme başarılı",
    PAYMENT_FAILED: "Ödeme başarısız",
    PAYMENT_COMPLETED: "Ödeme tamamlandı",
    PAYMENT_AUTHORIZED: "Ödeme yetkilendirildi",
    PAYMENT_CANCELLED: "Ödeme iptal edildi",
    REFUND_SUCCESS: "İade başarılı",
    REFUND_FAILED: "İade başarısız",
  },
  en: {
    PAYMENT_SUCCESS: "Payment successful",
    PAYMENT_FAILED: "Payment failed",
    PAYMENT_COMPLETED: "Payment completed",
    PAYMENT_AUTHORIZED: "Payment authorized",
    PAYMENT_CANCELLED: "Payment cancelled",
    REFUND_SUCCESS: "Refund successful",
    REFUND_FAILED: "Refund failed",
  },
  ka: {
    PAYMENT_SUCCESS: "გადახდა წარმატებულია",
    PAYMENT_FAILED: "გადახდა წარუმატებელია",
    PAYMENT_COMPLETED: "გადახდა დასრულდა",
    PAYMENT_AUTHORIZED: "გადახდა ავტორიზებულია",
    PAYMENT_CANCELLED: "გადახდა გაუქმდა",
    REFUND_SUCCESS: "თანხა დაბრუნდა",
    REFUND_FAILED: "თანხის დაბრუნება ვერ მოხერხდა",
  },
  ru: {
    PAYMENT_SUCCESS: "Платёж успешен",
    PAYMENT_FAILED: "Платёж неуспешен",
    PAYMENT_COMPLETED: "Платёж завершён",
    PAYMENT_AUTHORIZED: "Платёж авторизован",
    PAYMENT_CANCELLED: "Платёж отменён",
    REFUND_SUCCESS: "Возврат успешен",
    REFUND_FAILED: "Возврат неуспешен",
  },
  de: {
    PAYMENT_SUCCESS: "Zahlung erfolgreich",
    PAYMENT_FAILED: "Zahlung fehlgeschlagen",
    PAYMENT_COMPLETED: "Zahlung abgeschlossen",
    PAYMENT_AUTHORIZED: "Zahlung autorisiert",
    PAYMENT_CANCELLED: "Zahlung storniert",
    REFUND_SUCCESS: "Erstattung erfolgreich",
    REFUND_FAILED: "Erstattung fehlgeschlagen",
  },
  ar: {
    PAYMENT_SUCCESS: "نجحت عملية الدفع",
    PAYMENT_FAILED: "فشلت عملية الدفع",
    PAYMENT_COMPLETED: "اكتملت عملية الدفع",
    PAYMENT_AUTHORIZED: "تم تفويض الدفع",
    PAYMENT_CANCELLED: "تم إلغاء الدفع",
    REFUND_SUCCESS: "نجحت عملية الاسترداد",
    REFUND_FAILED: "فشلت عملية الاسترداد",
  },
  uz: {
    PAYMENT_SUCCESS: "To‘lov muvaffaqiyatli",
    PAYMENT_FAILED: "To‘lov muvaffaqiyatsiz",
    PAYMENT_COMPLETED: "To‘lov yakunlandi",
    PAYMENT_AUTHORIZED: "To‘lovga ruxsat berildi",
    PAYMENT_CANCELLED: "To‘lov bekor qilindi",
    REFUND_SUCCESS: "Pul qaytarildi",
    REFUND_FAILED: "Pulni qaytarish muvaffaqiyatsiz",
  },
} as const;

const financeUnknownLabels = {
  tr: {
    ledger: "Diğer finans hareketi",
    event: "Diğer bildirim türü",
  },
  en: {
    ledger: "Other financial transaction",
    event: "Other notification type",
  },
  ka: {
    ledger: "სხვა ფინანსური ოპერაცია",
    event: "სხვა შეტყობინების ტიპი",
  },
  ru: {
    ledger: "Другая финансовая операция",
    event: "Другой тип уведомления",
  },
  de: {
    ledger: "Andere Finanztransaktion",
    event: "Anderer Benachrichtigungstyp",
  },
  ar: {
    ledger: "معاملة مالية أخرى",
    event: "نوع إشعار آخر",
  },
  uz: {
    ledger: "Boshqa moliyaviy operatsiya",
    event: "Boshqa bildirishnoma turi",
  },
} as const;

export function financeLedgerTypeText(
  language: string,
  code: string | null | undefined,
): string {
  if (!code) return "-";
  const lang = resolveLanguage(language);
  const labels = financeLedgerLabels[lang] as Record<string, string>;
  return labels[code] ??
    `${financeUnknownLabels[lang].ledger} (${code})`;
}

export function financeWebhookEventText(
  language: string,
  code: string | null | undefined,
): string {
  if (!code) return "-";
  const lang = resolveLanguage(language);
  const labels = financeWebhookLabels[lang] as Record<string, string>;
  return labels[code] ??
    `${financeUnknownLabels[lang].event} (${code})`;
}
