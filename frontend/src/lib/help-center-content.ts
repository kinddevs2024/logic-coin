const ru = [
  { id:"start", title:"С чего начать", entries:[
    ["Главная", "На главной виден баланс в копилке, текущие задания, розыгрыш и уведомления. Справка объясняет разделы, а в «Чеках» хранятся опубликованные подтверждения выплат."],
    ["Аккаунт и профиль", "Откройте аватар для перехода к профилю. В настройках можно сменить язык, тему, формат времени и настроить уведомления."],
  ] },
  { id:"games", title:"Игры и челленджи", entries:[
    ["Обычные игры и тренировка", "В каталоге можно открыть карточку игры и потренироваться. Чтобы результат засчитался в дневной челлендж, запускайте игру из списка этого челленджа."],
    ["Ежедневный челлендж", "Откройте список из шести игр. У каждой игры виден результат или доступная попытка. Прогресс и время окончания показаны на странице челленджа."],
    ["История и активность", "История челленджей показывает прошлые наборы и результаты. Недельная и месячная активность помогают проверить, за какие дни зачтены все игры."],
    ["Рейтинг", "В рейтинге выберите доступный период и показатель. Позиция зависит от выбранного вида рейтинга. Итоги челленджа появляются после расчёта."],
  ] },
  { id:"money", title:"Баланс, вывод и чеки", entries:[
    ["Монеты и денежный баланс", "Монеты из игр и денежный баланс отображаются отдельно. Откройте баланс, чтобы увидеть операции и проверить доступную сумму."],
    ["Как работает вывод", "Нажмите «Вывести» на главной или «Вывод денег» в разделе «Чеки». На странице вывода показаны текущий минимум, доступная сумма, форма и история заявок. После подачи сумма резервируется на время проверки."],
    ["Статусы вывода", "«На проверке» означает, что заявку приняли к рассмотрению. «Одобрено» означает ожидание перевода. «Выплачено» появляется после подтверждения перевода. При отклонении резерв возвращается в доступный баланс."],
    ["Чеки выплат", "В ленте сразу видно фото чека, а под ним сумму, имя из профиля и время перевода. Даты отображаются как в уведомлениях, а время следует настройке 12 или 24 часа."],
  ] },
  { id:"social", title:"Сообщения и сообщество", entries:[
    ["Канал, группа и личные чаты", "Официальный канал публикует новости. В группе можно общаться с участниками. Личные переписки находятся в списке чатов."],
    ["Поддержка", "Откройте чат поддержки в сообщениях. Укажите, на каком экране произошла проблема и что вы делали перед этим. Для ошибки с выплатой укажите ID своей заявки."],
    ["Уведомления", "Откройте профиль на главной и нажмите «Уведомления», чтобы прочитать сообщения о событиях платформы. Доставку на устройство можно настроить в профиле."],
  ] },
  { id:"events", title:"Розыгрыши, подарки и друзья", entries:[
    ["Розыгрыш Hafta Omadi", "На странице розыгрыша смотрите условия текущего выпуска, результаты и объявления. Доступ к участию определяется условиями этого выпуска."],
    ["Задания и подарки", "В карточке каждого задания указаны условия получения. Проверьте статус в соответствующем разделе после выполнения."],
    ["Друзья и приглашения", "В профиле можно открыть приглашение и скопировать свою ссылку или код. Связанные аккаунты и доступные начисления отображаются отдельно."],
  ] },
  { id:"settings", title:"Настройки и безопасность", entries:[
    ["Язык, страна и время", "В настройках укажите язык, страну и удобный формат часов. Формат используется в сообщениях и чеках."],
    ["Приватность и восстановление", "В настройках доступны параметры аккаунта и приватности. Для проблем со входом используйте восстановление на экране входа или обратитесь в поддержку."],
  ] },
] as const;

type Topic = { id: typeof ru[number]["id"]; title: string; entries: readonly (readonly [string, string])[] };
type HelpCopy = { title: string; all: string; navigation: string; topics: readonly Topic[] };

const en: Topic[] = [
  { id: "start", title: "Getting started", entries: [
    ["Home", "The home screen shows your savings balance, current tasks and the giveaway. Use Help to learn how each section works. Published payout receipts appear in Receipts."],
    ["Account and profile", "Tap your avatar to open your profile. In Settings you can change the language, theme and time format, and manage notifications."],
  ] },
  { id: "games", title: "Games and challenges", entries: [
    ["Games and practice", "Open a game from the catalog to practise. To count a result toward the daily challenge, launch the game from that challenge’s list."],
    ["Daily challenge", "Open the daily list of six games. Each game shows your result or an available attempt. The challenge page also shows your progress and when the challenge ends."],
    ["History and activity", "Challenge history shows previous sets and their results. Weekly and monthly activity show the days on which you completed the required games."],
    ["Leaderboard", "Choose an available period and metric. Your position depends on the selected leaderboard. Challenge results appear after they have been calculated."],
  ] },
  { id: "money", title: "Balance, withdrawals and receipts", entries: [
    ["Coins and cash balance", "Game coins and cash are displayed separately. Open your balance to review transactions and see how much is available."],
    ["How withdrawals work", "Select Withdraw on Home or in Receipts. The withdrawal page shows the current minimum, available balance, request form and history. The requested amount is held while the request is reviewed."],
    ["Withdrawal statuses", "Under review means the request is being checked. Approved means the transfer is pending. Paid means the transfer was confirmed. If the request is rejected, the held amount is returned to your available balance."],
    ["Payout receipts", "The receipt photo appears directly in the feed, with the amount, profile name and transfer time below it. Dates follow the notification format, and times use your 12- or 24-hour setting."],
  ] },
  { id: "social", title: "Messages and community", entries: [
    ["Channel, group and private chats", "The official channel posts platform news. Use the group to talk with other members. Private conversations are in your chat list."],
    ["Support", "Open the support chat from Messages. Include the screen where the problem happened and what you did just before it. For a payout issue, include your withdrawal request ID."],
    ["Notifications", "Open your profile from Home and select Notifications to see platform updates. You can manage delivery to your device in Settings."],
  ] },
  { id: "events", title: "Giveaways, gifts and friends", entries: [
    ["Hafta Omadi giveaway", "Open the giveaway page for the current rules, results and announcements. The rules for each round explain who can enter."],
    ["Tasks and gifts", "Each task card explains what you need to do. Check the relevant section for the status after completing a task."],
    ["Friends and invites", "Open Invites from your profile to copy your link or code. Linked accounts and available rewards are listed separately."],
  ] },
  { id: "settings", title: "Settings and security", entries: [
    ["Language, country and time", "Choose your language, country and clock format in Settings. The clock format applies to messages and receipts."],
    ["Privacy and account recovery", "Open Settings to manage account and privacy options. If you cannot sign in, use recovery on the sign-in screen or contact support."],
  ] },
];

const uz: Topic[] = [
  { id: "start", title: "Nimadan boshlash kerak", entries: [
    ["Asosiy sahifa", "Asosiy sahifada jamg‘arma balansi, joriy topshiriqlar va sovrinli o‘yin ko‘rinadi. Yordam bo‘limi platformani tushuntiradi. E’lon qilingan to‘lov cheklari Cheklar bo‘limida turadi."],
    ["Hisob va profil", "Profilni ochish uchun avataringizni bosing. Sozlamalarda til, mavzu, vaqt formati va bildirishnomalarni o‘zgartirish mumkin."],
  ] },
  { id: "games", title: "O‘yinlar va sinovlar", entries: [
    ["O‘yinlar va mashq", "Mashq qilish uchun katalogdan o‘yinni oching. Natija kunlik sinovga hisoblanishi uchun o‘yinni aynan shu sinov ro‘yxatidan boshlang."],
    ["Kunlik sinov", "Oltita o‘yin ro‘yxatini oching. Har bir o‘yinda natija yoki mavjud urinish ko‘rsatiladi. Shu sahifada jarayon va sinovning tugash vaqtini ham ko‘rasiz."],
    ["Tarix va faollik", "Sinovlar tarixi avvalgi to‘plamlar va natijalarni ko‘rsatadi. Haftalik va oylik faollikdan barcha kerakli o‘yinlar qaysi kunlarda bajarilganini tekshiring."],
    ["Reyting", "Reytingda mavjud davr va ko‘rsatkichni tanlang. O‘rningiz tanlangan reytingga bog‘liq. Sinov natijalari hisob-kitobdan keyin chiqadi."],
  ] },
  { id: "money", title: "Balans, pul yechish va cheklar", entries: [
    ["Tangalar va pul balansi", "O‘yin tangalari va pul balansi alohida ko‘rsatiladi. Amallar tarixi va mavjud summani ko‘rish uchun balansni oching."],
    ["Pul qanday yechiladi", "Asosiy sahifada yoki Cheklar bo‘limida «Yechib olish»ni bosing. Sahifada joriy minimal miqdor, mavjud summa, ariza shakli va tarix ko‘rsatiladi. Ariza tekshirilguncha so‘ralgan summa zaxirada turadi."],
    ["Ariza holatlari", "«Tekshiruvda» — ariza ko‘rib chiqilmoqda. «Tasdiqlangan» — pul o‘tkazilishi kutilmoqda. «To‘langan» — o‘tkazma tasdiqlangan. Ariza rad etilsa, zaxiradagi pul mavjud balansga qaytadi."],
    ["To‘lov cheklari", "Chek surati lentada darhol ko‘rinadi. Uning ostida summa, profildagi ism va o‘tkazma vaqti yoziladi. Sana bildirishnomalardagidek, soat esa 12 yoki 24 soatlik sozlamangiz bo‘yicha chiqadi."],
  ] },
  { id: "social", title: "Xabarlar va hamjamiyat", entries: [
    ["Kanal, guruh va shaxsiy chatlar", "Rasmiy kanalda platforma yangiliklari chiqadi. Guruhda boshqa ishtirokchilar bilan suhbatlashing. Shaxsiy yozishmalar chatlar ro‘yxatida turadi."],
    ["Yordam xizmati", "Xabarlar ichidan yordam xizmatining chatini oching. Muammo qaysi ekranda yuz bergani va undan oldin nima qilganingizni yozing. To‘lov bilan bog‘liq muammo bo‘lsa, ariza ID raqamini kiriting."],
    ["Bildirishnomalar", "Platforma xabarlarini o‘qish uchun asosiy sahifada profilingizni ochib, «Bildirishnomalar»ni tanlang. Qurilmaga yetkazish sozlamalarini Sozlamalar bo‘limida boshqarasiz."],
  ] },
  { id: "events", title: "Sovrinli o‘yinlar, sovg‘alar va do‘stlar", entries: [
    ["Hafta Omadi sovrinli o‘yini", "Joriy qoidalar, natijalar va e’lonlarni sovrinli o‘yin sahifasida ko‘ring. Har bir tur qoidalarida kim qatnasha olishi yoziladi."],
    ["Topshiriqlar va sovg‘alar", "Har bir topshiriq kartasida bajarish shartlari yozilgan. Bajarganingizdan keyin holatini tegishli bo‘limda tekshiring."],
    ["Do‘stlar va takliflar", "Havola yoki kodni nusxalash uchun profildan Takliflar bo‘limini oching. Bog‘langan hisoblar va mavjud mukofotlar alohida ko‘rsatiladi."],
  ] },
  { id: "settings", title: "Sozlamalar va xavfsizlik", entries: [
    ["Til, mamlakat va vaqt", "Sozlamalarda til, mamlakat va soat formatini tanlang. Soat formati xabarlarda va cheklarda qo‘llanadi."],
    ["Maxfiylik va hisobni tiklash", "Hisob va maxfiylik parametrlarini Sozlamalarda boshqaring. Hisobga kira olmasangiz, kirish ekranidagi tiklash funksiyasidan foydalaning yoki yordam xizmatiga yozing."],
  ] },
];

export const helpCenterContent = {
  ru: { title: "Справка", all: "Все разделы", navigation: "Разделы справки", topics: ru },
  uz: { title: "Yordam", all: "Barcha bo‘limlar", navigation: "Yordam bo‘limlari", topics: uz },
  en: { title: "Help", all: "All sections", navigation: "Help sections", topics: en },
} satisfies Record<"ru" | "uz" | "en", HelpCopy>;
