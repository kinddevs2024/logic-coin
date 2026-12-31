import { helpCenterContent } from "./help-center-content";
import { getHelpArticle, helpArticleIds, type HelpLanguage } from "./help-articles";

const labels = {
  ru: [
    "Пройти обучение",
    "Начать с первого шага вместе с Петпалом",
    "Поиск по справке",
    "Ничего не нашли. Попробуйте одно слово, например «пост».",
    "Разделы",
    "Сбросить поиск",
  ],
  uz: [
    "Qo‘llanmani ko‘rish",
    "Petpal bilan birinchi qadamdan boshlang",
    "Yordamdan qidirish",
    "Hech narsa topilmadi. Masalan, «post» deb qidiring.",
    "Bo‘limlar",
    "Qidiruvni tozalash",
  ],
  en: [
    "Start the tutorial",
    "Go back to step one with Petpal",
    "Search help",
    "No results. Try one word, like “post”.",
    "Topics",
    "Clear search",
  ],
};
export const helpLabels = (lang: HelpLanguage) => labels[lang];
type Question = [string, string, string];
const questions: Record<string, Record<HelpLanguage, Question>> = {
  home: {
    ru: [
      "Как ориентироваться на главной?",
      "Вверху слева находится профиль, в центре — рейтинг. Значок вопроса открывает справку.",
      "Внизу слева направо идут главная, игры, челленджи, посты и сообщения. На компьютере эта панель находится слева.",
    ],
    uz: [
      "Bosh sahifada nimalar bor?",
      "Yuqori chapda profil, o‘rtada reyting bor. Savol belgisi yordamni ochadi.",
      "Pastda chapdan o‘ngga bosh sahifa, o‘yinlar, sinovlar, postlar va xabarlar joylashgan. Kompyuterda menyu chap tomonda.",
    ],
    en: [
      "Where do I start?",
      "Your profile is at the top left. Tap the trophy for rankings or the question mark for help.",
      "The tabs are Home, Games, Challenges, Posts and Messages. On a computer they run down the left side.",
    ],
  },
  profile: {
    ru: [
      "Где мой профиль и настройки?",
      "Нажмите на свой аватар вверху любой основной вкладки. Везде открывается один профиль.",
      "Карандаш меняет данные профиля. В разделе «Посты» можно найти свои публикации и те, которые вам понравились. Ниже находится кнопка «Настройки».",
    ],
    uz: [
      "Profil va sozlamalar qayerda?",
      "Asosiy bo‘limlardan birida tepada turgan avataringizni bosing. Hamma joyda bir xil profil ochiladi.",
      "Qalam orqali profilni tahrirlang. Postlar bo‘limida o‘z postlaringiz va yoqtirganlaringiz bor. Pastda «Sozlamalar» tugmasi joylashgan.",
    ],
    en: [
      "Where are my profile and settings?",
      "Tap your avatar at the top of any main tab to open the same profile.",
      "Use the pencil to edit your details. Find your own and liked posts under Posts, then scroll down for Settings.",
    ],
  },
  level: {
    ru: [
      "Что означает щит с цифрой?",
      "Это ваш уровень. Он показывает, в скольких разных играх у вас есть сохранённая партия.",
      "Например, десять партий в одной игре и одна в другой дают уровень 2. Максимум — 20. Наград за уровень нет.",
    ],
    uz: [
      "Qalqondagi raqam nimani anglatadi?",
      "Darajangiz saqlangan natija bor turli o‘yinlar sonini ko‘rsatadi.",
      "Bir o‘yinni o‘n marta, boshqasini bir marta o‘ynasangiz, darajangiz 2 bo‘ladi. Eng yuqori daraja 20. Daraja uchun mukofot berilmaydi.",
    ],
    en: [
      "What does the number on the shield mean?",
      "Your level counts distinct games with at least one recorded play.",
      "Ten rounds of one game and one round of another give level 2. The maximum is 20. Levels have no rewards.",
    ],
  },
  publish: {
    ru: [
      "Как опубликовать пост?",
      "Откройте «Посты» и нажмите плюс вверху. Напишите текст. Ссылки и хэштеги, например #космос, вставляйте прямо в него.",
      "При желании прикрепите фото. Выберите, кто увидит запись, и нажмите «Опубликовать».",
    ],
    uz: [
      "Post qanday yoziladi?",
      "«Postlar» bo‘limidagi yuqori plyusni bosing. Matnga havola va #kosmos kabi heshteglarni qo‘shing.",
      "Xohlasangiz, rasm biriktiring. Postni kim ko‘rishini tanlang va uni chop eting.",
    ],
    en: [
      "How do I publish a post?",
      "Open Posts and tap the plus at the top. Write your text with any links and hashtags like #space.",
      "Add a photo if you like. Choose who can see the post and tap Publish.",
    ],
  },
  audience: {
    ru: [
      "Кто увидит мой пост?",
      "«Все» открывает пост пользователям платформы. «Только подписчики» показывает его вашим текущим подписчикам.",
      "Для личной отправки выберите «Только получатели». После публикации выберите людей. Чтобы отозвать доступ, вновь откройте отправку и нажмите значок удаления рядом с именем.",
    ],
    uz: [
      "Postimni kim ko‘radi?",
      "«Hamma» postni platforma foydalanuvchilariga ochadi. «Faqat obunachilar» rejimida uni hozirgi obunachilaringiz ko‘radi.",
      "«Faqat qabul qiluvchilar»ni tanlasangiz, postni joylagach odamlarni tanlang. Ruxsatni bekor qilish uchun yuborish oynasida ism yonidagi olib tashlash belgisini bosing.",
    ],
    en: [
      "Who can see my post?",
      "Everyone makes your post visible across the platform. Followers only limits access to your current followers.",
      "For Recipients only, select people after publishing. Reopen the share panel and tap the remove icon beside a name to revoke access.",
    ],
  },
  feeds: {
    ru: [
      "Чем отличаются лента и подписки?",
      "Лента учитывает ваши лайки. Если вам нравятся записи с #космос, похожие посты будут появляться чаще.",
      "Нажмите «Подписаться» рядом с автором. Во вкладке «Подписки» появятся посты выбранных авторов. Нажмите на имя, чтобы открыть профиль.",
    ],
    uz: [
      "Lenta va obunalar nimasi bilan farq qiladi?",
      "Lenta siz yoqtirgan postlarni hisobga oladi. #kosmos mavzusini yoqtirsangiz, shunga o‘xshash postlar ko‘proq chiqadi.",
      "Muallif yonidagi obuna tugmasini bosing. Uning postlari «Obunalar»da chiqadi. Ismni bosib profilni oching.",
    ],
    en: [
      "What is the difference between Feed and Following?",
      "Likes shape your feed. Liking posts with #space makes similar posts more likely to appear.",
      "Tap Follow beside an author to see their posts under Following. Tap their name to visit their profile.",
    ],
  },
  saved: {
    ru: [
      "Где сохранённые посты и мои лайки?",
      "Нажмите закладку под публикацией. Она появится во вкладке «Сохранённые». Чтобы убрать её оттуда, нажмите закладку ещё раз.",
      "Сердце ставит лайк. Нажмите свой аватар и выберите «Понравившиеся», чтобы вернуться к таким публикациям.",
    ],
    uz: [
      "Saqlangan va yoqtirgan postlarim qayerda?",
      "Post ostidagi xatcho‘pni bosing. Post saqlanganlar bo‘limiga tushadi. Olib tashlash uchun yana bosing.",
      "Yurakcha bilan postni yoqtiring. Bunday postlarni profilingizdagi «Yoqtirganlarim»dan topasiz.",
    ],
    en: [
      "Where are saved and liked posts?",
      "Tap the bookmark under a post to put it in Saved. Tap again to remove it.",
      "The heart adds a like. Tap your avatar and open Liked posts to find these posts again.",
    ],
  },
  reactions: {
    ru: ["Как поставить или убрать реакцию?", "Нажмите на текст сообщения или карточку в чате. Выберите эмодзи в появившемся меню.", "Чтобы убрать реакцию, выберите её повторно. Чтобы заменить, нажмите на другой эмодзи."],
    uz: ["Reaksiyani qanday qo‘yaman yoki olib tashlayman?", "Chatdagi xabar matni yoki kartochkani bosing. Ochilgan menyudan emoji tanlang.", "Reaksiyani olib tashlash uchun o‘sha emojini qayta tanlang. Almashtirish uchun boshqasini bosing."],
    en: ["How do I add or remove a reaction?", "Tap the message text or card in chat. Choose an emoji from the menu.", "Pick the same emoji again to remove it, or choose a different one to change it."],
  },
  share: {
    ru: [
      "Как отправить пост в чат?",
      "Нажмите стрелку под постом. Выберите собеседника, группу или канал и нажмите «Отправить». Доступны только чаты, где вы можете писать.",
      "В чате появится карточка с автором и отправителем. Нажмите «Открыть пост», чтобы перейти к оригиналу. Закрытые посты можно отправлять только людям с доступом.",
    ],
    uz: [
      "Postni chatga qanday yuboraman?",
      "Post ostidagi o‘qni bosing. Suhbatdosh, guruh yoki kanalni tanlab, «Yuborish»ni bosing. Faqat yozish huquqingiz bor chatlar chiqadi.",
      "Kartochkada muallif va yuboruvchi ko‘rinadi. Asl postni ochish uchun pastdagi tugmani bosing. Yopiq postlar faqat ruxsat berilgan odamlarga yuboriladi.",
    ],
    en: [
      "How do I share a post in chat?",
      "Tap the arrow under a post. Pick a person, group or channel and tap Send. Only chats where you can post are available.",
      "The card shows the author and sender. Tap Open post to see the original. Private posts can only go to eligible individuals.",
    ],
  },
  edit: {
    ru: [
      "Как ответить, изменить или удалить пост?",
      "Нажмите облачко под постом, чтобы написать комментарий. Для ответа выберите стрелку рядом с комментарием.",
      "Чтобы исправить свой пост, откройте меню «…» на нём. Выберите редактирование или удаление. После удаления оригинал станет недоступен и в чатах.",
    ],
    uz: [
      "Qanday javob beraman yoki postni o‘zgartiraman?",
      "Izoh yozish uchun post ostidagi suhbat belgisini bosing. Javob uchun izoh yonidagi o‘qni tanlang.",
      "O‘z postingizdagi «…» menyusidan tahrirlash yoki o‘chirishni tanlang. O‘chirilgan post chatlarda ham ochilmaydi.",
    ],
    en: [
      "How do I reply, edit or delete?",
      "Tap the speech bubble under a post to comment. Use the arrow beside a comment to reply.",
      "Open the … menu on your own post to edit or delete it. Deleting the original also makes it unavailable in chats.",
    ],
  },
  locale: {
    ru: [
      "Как сменить язык и формат времени?",
      "Нажмите аватар, откройте «Настройки» и найдите «Язык». Выберите русский, узбекский или английский.",
      "В разделе формата времени выберите 12 или 24 часа. Если часы показывают неверное время, проверьте часовой пояс устройства.",
    ],
    uz: [
      "Til va vaqt formatini qanday o‘zgartiraman?",
      "Avatar orqali «Sozlamalar»ni oching. Til bo‘limida o‘zbek, rus yoki ingliz tilini tanlang.",
      "Vaqt uchun 12 yoki 24 soatlik formatni tanlang. Vaqt xato bo‘lsa, qurilma vaqt mintaqasini tekshiring.",
    ],
    en: [
      "How do I change the language or time format?",
      "Tap your avatar and open Settings. Under Language choose Uzbek, Russian or English.",
      "Choose the 12-hour or 24-hour clock. Check your device time zone if the time looks wrong.",
    ],
  },
  theme: {
    ru: [
      "Как изменить оформление?",
      "Нажмите свой аватар и перейдите в «Настройки». В блоке «Тема» нажмите на понравившийся образец.",
      "Системная тема следует за настройками устройства. Для своего фона выберите вариант с фотографией и укажите изображение.",
    ],
    uz: [
      "Ko‘rinishni qanday o‘zgartiraman?",
      "Avatarni bosib «Sozlamalar»ga kiring. Mavzu bo‘limida kerakli namunani tanlang.",
      "Tizim mavzusi qurilmangizga moslashadi. Shaxsiy fon uchun rasmli variantni tanlab surat yuklang.",
    ],
    en: [
      "How do I change the appearance?",
      "Open Settings from your avatar and choose a preview under Theme.",
      "System follows your device. For a custom background, select the photo option and choose an image.",
    ],
  },
  security: {
    ru: [
      "Как сменить пароль или почту?",
      "Откройте «Настройки» через аватар. В разделе безопасности выберите пароль и следуйте подсказкам. Может понадобиться текущий пароль или код из письма.",
      "Если для вашего аккаунта доступна смена почты, введите новый адрес. Подтвердите сначала действующую почту, затем новую. Никому не сообщайте коды.",
    ],
    uz: [
      "Parol yoki emailni qanday almashtiraman?",
      "Avatar orqali sozlamalarni oching. Xavfsizlik bo‘limida parolni tanlang. Joriy parol yoki emailga kelgan kod kerak bo‘lishi mumkin.",
      "Email almashtirish mavjud bo‘lsa, yangi manzilni kiriting. Avval hozirgi, keyin yangi pochta manzilini tasdiqlang. Kodlarni hech kimga bermang.",
    ],
    en: [
      "How do I change my password or email?",
      "Open Settings from your avatar and find the password option under security. You may need your current password or an email code.",
      "If your account supports changing email, enter the new address. Confirm the current address first, then the new one. Keep both codes private.",
    ],
  },
  notifications: {
    ru: [
      "Почему не приходят уведомления?",
      "Откройте «Настройки» через профиль и включите «Уведомления». Разрешите браузеру показывать их.",
      "Если запрос уже отклоняли, откройте разрешения сайта в браузере и разрешите уведомления для Logic Coin.",
    ],
    uz: [
      "Nega bildirishnomalar kelmayapti?",
      "Profil orqali sozlamalarda bildirishnomalarni yoqing. Brauzer so‘rasa, ruxsat bering.",
      "Oldin rad etgan bo‘lsangiz, brauzerda sayt ruxsatlarini ochib, Logic Coin uchun bildirishnomalarga ruxsat bering.",
    ],
    en: [
      "Why am I missing notifications?",
      "Open Settings from your profile and turn on notifications. Allow them when the browser asks.",
      "If you declined earlier, open your browser’s site permissions and allow notifications for Logic Coin.",
    ],
  },
};
export function guide(language: HelpLanguage) {
  const items = helpCenterContent[language].topics;
  const i = { ru: 0, uz: 1, en: 2 }[language];
  const sections = [
    ["start", "compass-outline", "Первые шаги", "Boshlash", "Getting started", ["home", "profile"]],
    [
      "posts",
      "newspaper-outline",
      "Посты и подписки",
      "Postlar va obunalar",
      "Posts and following",
      ["publish", "feeds", "saved", "share", "reactions", "audience", "edit"],
    ],
    [
      "settings",
      "options-outline",
      "Настройки и вход",
      "Sozlamalar va kirish",
      "Settings and sign-in",
      ["locale", "theme", "notifications", "security", "privacy"],
    ],
    [
      "social",
      "chatbubbles-outline",
      "Чаты и поддержка",
      "Chatlar va yordam",
      "Chats and support",
      ["chats", "support"],
    ],
    [
      "games",
      "game-controller-outline",
      "Игры и уровень",
      "O‘yinlar va daraja",
      "Games and levels",
      ["level", "practice", "daily-challenge", "activity", "leaderboard"],
    ],
    [
      "money",
      "wallet-outline",
      "Баланс и чеки",
      "Balans va cheklar",
      "Balance and receipts",
      helpArticleIds.money,
    ],
    [
      "events",
      "calendar-outline",
      items.find((t) => t.id === "events")!.title,
      "",
      "",
      helpArticleIds.events,
    ],
  ] as const;
  return sections.map(([id, icon, ru, uz, en, ids]) => ({
    id,
    icon,
    title: [ru, uz, en][i] || ru,
    articles: ids.map((slug) => {
      const q = questions[slug]?.[language];
      const old = q ? null : getHelpArticle(language, slug);
      return {
        slug,
        title: q?.[0] ?? old!.title,
        steps: q ? q.slice(1) : [...new Set([old!.summary, ...old!.paragraphs])],
      };
    }),
  }));
}
