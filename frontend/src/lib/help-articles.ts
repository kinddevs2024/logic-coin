import { helpCenterContent } from "./help-center-content";

export type HelpLanguage = keyof typeof helpCenterContent;
type TopicId = typeof helpCenterContent.ru.topics[number]["id"];

export const helpArticleIds = {
  start: ["home", "profile"],
  games: ["practice", "daily-challenge", "activity", "leaderboard"],
  money: ["balance", "withdrawal", "withdrawal-status", "receipts"],
  social: ["chats", "support", "notifications"],
  events: ["giveaway", "tasks", "invites"],
  settings: ["locale", "privacy"],
} as const satisfies Record<TopicId, readonly string[]>;

type ArticleId = typeof helpArticleIds[TopicId][number];
const details: Record<ArticleId, Record<HelpLanguage, readonly [string, string]>> = {
  home: {
    ru: ["На главной начните с копилки: она показывает денежный баланс. Кнопка «Челлендж» ведёт к сегодняшним играм, «Вывести» — к форме заявки на вывод. Разделы «Справка» и «Чеки» открываются значками в правом верхнем углу.", "Ниже копилки расположены игры дня и карточки активности. Если нужно проверить прошлую игру, откройте историю челленджей. Рейтинг доступен по кнопке с кубком сверху."],
    en: ["Start with the savings jar, which shows your cash balance. Challenge opens today’s games and Withdraw opens the request form. The icons in the upper-right corner open Help and Receipts.", "Below the jar you’ll find today’s games and activity cards. Use challenge history for earlier games, or tap the trophy at the top to open the leaderboard."],
    uz: ["Avval jamg‘arma bankasiga qarang: u pul balansini ko‘rsatadi. «Sinov» bugungi o‘yinlarni, «Yechib olish» ariza shaklini ochadi. Yuqori o‘ngdagi belgilar orqali Yordam va Cheklar bo‘limiga o‘ting.", "Banka ostida bugungi o‘yinlar va faollik kartalari turadi. Oldingi o‘yinlar uchun sinovlar tarixini, reyting uchun esa yuqoridagi kubokni oching."],
  },
  profile: {
    ru: ["Нажмите аватар на главной. Из меню профиля можно открыть настройки, уведомления и приглашения. В редакторе профиля можно изменить отображаемое имя и фото, если эти поля доступны.", "После сохранения проверьте имя и аватар в профиле. Язык и формат часов меняются в настройках, а отображаемое имя используется в профиле и сообщениях."],
    en: ["Tap your avatar on Home. The profile menu opens settings, notifications and invites. In the profile editor, update your display name and photo when those fields are available.", "After saving, check your name and avatar in your profile. Use Settings for language and clock format. Your display name is used in your profile and messages."],
    uz: ["Asosiy sahifada avataringizni bosing. Profil menyusidan sozlamalar, bildirishnomalar va takliflarni ochish mumkin. Profilni tahrirlashda mavjud bo‘lsa, ko‘rinadigan ism va rasmni o‘zgartiring.", "Saqlagach, ismingiz va avataringizni profilda tekshiring. Til va soat formati sozlamalarda o‘zgaradi. Ko‘rinadigan ismingiz profil va xabarlarda ishlatiladi."],
  },
  practice: {
    ru: ["Откройте «Игры» и выберите карточку игры. У каждой игры свои правила и подсчёт очков. Посмотрите подсказку перед стартом и завершите раунд, чтобы увидеть результат.", "Если хотите выполнить задание дня, выйдите в раздел «Челленджи» и запустите игру из списка дня. Так результат попадёт в прогресс нужного набора."],
    en: ["Open Games and choose a game card. Each game has its own rules and scoring. Read its instructions before starting and finish the round to see your result.", "For a daily challenge, go to Challenges and start the game from that day’s list. The result will count toward that set."],
    uz: ["O‘yinlar bo‘limidan kerakli o‘yin kartasini oching. Har bir o‘yinning o‘z qoidasi va ball hisobi bor. Boshlashdan avval ko‘rsatmani o‘qing va natijani ko‘rish uchun raundni yakunlang.", "Kunlik topshiriq uchun Sinovlar bo‘limiga o‘ting va o‘yinni kun ro‘yxatidan boshlang. Natija shu to‘plamga hisoblanadi."],
  },
  "daily-challenge": {
    ru: ["В разделе челленджей проверьте список игр и время до окончания. Начните одну из доступных игр и дождитесь экрана результата. Затем вернитесь к списку и проверьте отметку о завершении.", "За день нужно завершить все шесть разных игр набора. Посмотрите правила и доступные попытки для каждой игры перед стартом. Итоги можно найти после окончания и расчёта челленджа."],
    en: ["Check the game list and time remaining in Challenges. Start an available game and wait for the result screen. Then return to the list and check that the game is marked complete.", "Complete all six different games in the set. Check each game’s rules and available attempts before starting. Results appear after the challenge ends and is settled."],
    uz: ["Sinovlar bo‘limida o‘yinlar ro‘yxati va qolgan vaqtni tekshiring. Mavjud o‘yinni boshlang va natija ekrani chiqishini kuting. Keyin ro‘yxatga qaytib, bajarilgan belgi borligini tekshiring.", "To‘plamdagi oltita turli o‘yinni yakunlang. Boshlashdan oldin har bir o‘yin qoidasi va mavjud urinishlarini ko‘ring. Sinov tugab, hisoblangach, yakuniy natija chiqadi."],
  },
  activity: {
    ru: ["История хранит завершённые дневные наборы. Откройте нужную дату и посмотрите, какие игры вошли в результат. На главной карточки недельного и месячного актива показывают прогресс за разные периоды.", "День засчитывается в актив после выполнения условий набора. Текущий незавершённый день может ещё не отобразиться. Нажмите значок информации на карточке, чтобы посмотреть правила периода."],
    en: ["History keeps previous daily sets. Open a date to see which games counted toward your result. The weekly and monthly cards on Home cover different activity periods.", "A day counts once its set requirements are met. An unfinished current day may not appear yet. Tap the information icon on an activity card to check that period’s rules."],
    uz: ["Tarixda oldingi kunlik to‘plamlar saqlanadi. Kerakli sanani ochib, qaysi o‘yinlar natijaga kirganini ko‘ring. Asosiy sahifadagi haftalik va oylik kartalar turli davrlarni ko‘rsatadi.", "Kun to‘plam shartlari bajarilgach hisoblanadi. Hali tugamagan joriy kun ko‘rinmasligi mumkin. Davr qoidalarini bilish uchun faollik kartasidagi ma’lumot belgisini bosing."],
  },
  leaderboard: {
    ru: ["Нажмите кубок на главной. Выберите период и показатель, затем найдите своё место или карточку участника. Сравнивайте позиции внутри одного выбранного списка.", "Дневной рейтинг и итог челленджа открываются в разных местах. Для финального результата откройте историю челленджей и выберите нужный день после расчёта."],
    en: ["Tap the trophy on Home. Choose a period and metric, then find your position or a participant’s card. Compare positions within the same selected list.", "The leaderboard and final challenge results are separate views. For the final result, open challenge history and choose the relevant day after settlement."],
    uz: ["Asosiy sahifadagi kubokni bosing. Davr va ko‘rsatkichni tanlang, keyin o‘z o‘rningiz yoki ishtirokchi kartasini toping. O‘rinlarni bitta tanlangan ro‘yxat ichida solishtiring.", "Reyting va sinovning yakuniy natijasi alohida ko‘rinishlarda turadi. Yakuniy natija uchun hisob-kitobdan keyin tarixdan kerakli kunni oching."],
  },
  balance: {
    ru: ["Откройте баланс, чтобы посмотреть начисления и списания. Денежная сумма отображается в долларах, а количество игровых монет — отдельным счётчиком.", "При подаче заявки часть денежного баланса резервируется. Для следующей заявки ориентируйтесь на доступную сумму в форме вывода и проверяйте статус уже поданной заявки в истории."],
    en: ["Open your balance to review credits and debits. Cash is shown in dollars and game coins have their own counter.", "Submitting a withdrawal holds part of your cash balance. Use the available amount shown in the form and check your previous request in withdrawal history."],
    uz: ["Kirim va chiqimlarni ko‘rish uchun balansni oching. Pul dollarda, o‘yin tangalari esa alohida hisoblagichda ko‘rsatiladi.", "Pul yechish arizasi berilganda summaning bir qismi zaxiraga olinadi. Yangi ariza uchun shakldagi mavjud summaga qarang va avvalgi ariza holatini tarixdan tekshiring."],
  },
  withdrawal: {
    ru: ["В форме вывода сравните доступный баланс с текущим минимумом. Введите сумму и проверьте реквизиты получателя. После отправки откройте историю и убедитесь, что в ней появилась заявка.", "Если экран показал ошибку, сохраните её текст и проверьте историю перед повторной отправкой. При обращении в поддержку укажите ID заявки, если он уже появился."],
    en: ["In the withdrawal form, compare your available balance with the current minimum. Enter the amount and check the recipient details. After submitting, open history to verify that the request is listed.", "If you see an error, note the message and check the history before submitting again. Include the request ID when contacting support if one is available."],
    uz: ["Pul yechish shaklida mavjud balansni joriy minimal summa bilan solishtiring. Summa va oluvchining rekvizitlarini tekshiring. Yuborgach, ariza tarixda paydo bo‘lganini ko‘ring.", "Xato chiqsa, xabar matnini saqlang va qayta yuborishdan oldin tarixni tekshiring. Yordam xizmatiga yozganda, mavjud bo‘lsa, ariza ID raqamini yuboring."],
  },
  "withdrawal-status": {
    ru: ["История заявки показывает дату подачи, сумму и текущий статус. Сначала заявку проверяют. Статус «Одобрено» означает, что перевод ещё ожидается. Статус «Выплачено» ставится после подтверждения перевода.", "При отклонении проверьте доступный баланс и комментарий к заявке, если он показан. Если выплата отмечена как выполненная, но денег нет, сообщите поддержке ID заявки и дату."],
    en: ["The request history shows its submission date, amount and current status. Requests are reviewed first. Approved means the transfer is pending. Paid appears after the transfer is confirmed.", "If a request is rejected, check your available balance and any displayed comment. If a request shows Paid but the money is missing, send support the request ID and date."],
    uz: ["Ariza tarixida yuborilgan sana, summa va joriy holat ko‘rinadi. Ariza avval tekshiriladi. «Tasdiqlangan» holatida o‘tkazma kutilmoqda. O‘tkazma tasdiqlangach, «To‘langan» chiqadi.", "Ariza rad etilsa, mavjud balans va ko‘rsatilgan izohni tekshiring. Holat «To‘langan» bo‘lsa-yu pul kelmasa, yordam xizmatiga ariza ID raqami va sanani yozing."],
  },
  receipts: {
    ru: ["Нажмите значок чека на главной. Фото видно сразу. Под ним указаны сумма, получатель и дата выплаты. «Сегодня» и «Вчера» считаются по местному календарю устройства.", "В ленту попадают чеки, которые опубликовал администратор. Статус своей заявки проверяйте в истории вывода. Чтобы переключить AM/PM и 24-часовой формат, откройте настройки времени."],
    en: ["Tap the receipt icon on Home. The photo is visible immediately. Below it you’ll see the amount, recipient and payout date. Today and Yesterday follow your device’s local calendar.", "The feed contains receipts published by an administrator. Use withdrawal history for your own request status. Choose AM/PM or the 24-hour clock in time settings."],
    uz: ["Asosiy sahifadagi chek belgisini bosing. Surat darhol ko‘rinadi. Ostida summa, oluvchi va to‘lov sanasi yoziladi. «Bugun» va «Kecha» qurilmaning mahalliy taqvimiga mos chiqadi.", "Lentaga administrator e’lon qilgan cheklar tushadi. O‘z arizangizni pul yechish tarixidan tekshiring. AM/PM yoki 24 soatlik ko‘rinishni vaqt sozlamalaridan tanlang."],
  },
  chats: {
    ru: ["В «Сообщениях» откройте официальный канал, чтобы прочитать новости, или группу, чтобы участвовать в обсуждении. Для личного разговора выберите переписку в списке.", "Перед отправкой проверьте название в шапке чата. Групповые сообщения видны участникам группы. Банковские реквизиты и коды подтверждения в общих чатах не нужны."],
    en: ["In Messages, open the official channel for news or the group to join the discussion. For a private conversation, choose it from the chat list.", "Check the chat title before sending. Group messages are visible to group members. Keep bank details and verification codes out of shared chats."],
    uz: ["Xabarlar bo‘limida rasmiy kanalni ochib yangiliklarni o‘qing yoki guruhda muhokamaga qo‘shiling. Shaxsiy suhbatni chatlar ro‘yxatidan tanlang.", "Xabar yuborishdan oldin chat nomini tekshiring. Guruh xabarlarini a’zolar ko‘radi. Bank rekvizitlari va tasdiqlash kodlarini umumiy chatga yozmang."],
  },
  support: {
    ru: ["Откройте «Сообщения» и найдите поддержку. Напишите, на каком устройстве и экране возникла проблема, какие шаги её вызвали и какой текст ошибки появился.", "Если проблема связана с одной игрой или выплатой, укажите название игры, дату или ID заявки. Скриншот поможет, если на нём скрыты личные данные и реквизиты."],
    en: ["Open Messages and find Support. Tell them which device and screen you were using, what steps led to the issue and what error message appeared.", "For a game or payout issue, include the game name, date or request ID. A screenshot can help when personal and bank details are hidden."],
    uz: ["Xabarlar ichidan yordam xizmatini oching. Muammo qaysi qurilma va ekranda chiqqani, oldingi qadamlar va xato matnini yozing.", "Muammo o‘yin yoki to‘lovga bog‘liq bo‘lsa, o‘yin nomi, sana yoki ariza ID raqamini kiriting. Shaxsiy ma’lumot va rekvizitlari yopilgan skrinshot yordam beradi."],
  },
  notifications: {
    ru: ["Нажмите аватар на главной и откройте «Уведомления». Там появляются сообщения о событиях, в том числе о публикации нового чека. Прочитать список можно в самом приложении.", "Если сообщения не приходят на устройство, проверьте настройку уведомлений в Logic Coin и разрешение системы для приложения или браузера."],
    en: ["Tap your avatar on Home and open Notifications. Platform updates, including new receipt announcements, appear there. You can read them inside the app.", "If alerts do not reach your device, check notification settings in Logic Coin and system permissions for the app or browser."],
    uz: ["Asosiy sahifada avatarni bosib, «Bildirishnomalar»ni oching. Yangi chek e’loni kabi platforma xabarlari shu yerda chiqadi. Ularni ilovaning ichida o‘qish mumkin.", "Qurilmaga xabar kelmasa, Logic Coin ichidagi sozlama va tizimda ilova yoki brauzerga bildirishnoma ruxsati borligini tekshiring."],
  },
  giveaway: {
    ru: ["Откройте карточку Hafta Omadi на главной или страницу розыгрыша. Сначала проверьте условия текущего выпуска и период, за который учитывается активность.", "После подведения итогов на странице появляются результаты и объявления. Проверьте дату выпуска, если на странице есть несколько розыгрышей."],
    en: ["Open the Hafta Omadi card on Home or the giveaway page. Check the current rules and the activity period for that round.", "Once results are ready, the page shows the results and announcements. Check the round date if several giveaways are listed."],
    uz: ["Asosiy sahifadagi Hafta Omadi kartasi yoki sovrinli o‘yin sahifasini oching. Avval joriy tur qoidalari va faollik qaysi davr uchun hisoblanishini tekshiring.", "Natijalar tayyor bo‘lgach, sahifada yakun va e’lonlar chiqadi. Bir nechta tur bo‘lsa, keraklisini sana bo‘yicha ajrating."],
  },
  tasks: {
    ru: ["Откройте карточку задания или подарка и прочитайте условия. Если есть срок, таймер или отдельная кнопка получения, ориентируйтесь на них.", "После выполнения вернитесь в карточку и проверьте новый статус. Если награда начислена, её можно сверить с историей соответствующего баланса."],
    en: ["Open the task or gift card and read the requirements. If it shows a deadline, timer or claim button, follow the instructions there.", "After completing the task, return to the card and check its status. If a reward was credited, verify it in the corresponding balance history."],
    uz: ["Topshiriq yoki sovg‘a kartasini ochib, shartlarni o‘qing. Muddat, taymer yoki olish tugmasi bo‘lsa, shu ko‘rsatmalarga amal qiling.", "Bajargach, kartaga qaytib yangi holatni tekshiring. Mukofot tushgan bo‘lsa, tegishli balans tarixidan tekshirish mumkin."],
  },
  invites: {
    ru: ["Откройте профиль и перейдите в раздел приглашений. Скопируйте свою ссылку или код. Условия приглашения и возможные начисления показаны в этом разделе.", "Если приглашение не отображается, проверьте, что при регистрации использовалась нужная ссылка или код. По вопросам начисления обратитесь в поддержку."],
    en: ["Open your profile and go to Invites. Copy your personal link or code. The section shows the terms and any available invite rewards.", "If an invite does not appear, check whether the right link or code was used during registration. Contact support about reward questions."],
    uz: ["Profilni ochib, Takliflar bo‘limiga o‘ting. Shaxsiy havolangiz yoki kodingizni nusxalang. Shartlar va mavjud bonuslar shu bo‘limda ko‘rsatiladi.", "Taklif ko‘rinmasa, ro‘yxatdan o‘tishda kerakli havola yoki kod ishlatilganini tekshiring. Mukofot haqida savol bo‘lsa, yordam xizmatiga yozing."],
  },
  locale: {
    ru: ["Откройте профиль и перейдите в настройки. Выберите русский, узбекский или английский. Справка обновляет заголовки, краткие описания и статьи вместе с языком платформы.", "В разделе времени выберите 12-часовой формат с AM/PM или 24-часовой формат. Если время кажется неверным, сначала проверьте часовой пояс устройства."],
    en: ["Open your profile and go to Settings. Choose Russian, Uzbek or English. Help updates its titles, summaries and articles to match the selected app language.", "In time settings, choose the 12-hour clock with AM/PM or the 24-hour clock. If the displayed time seems wrong, check your device’s time zone first."],
    uz: ["Profilni ochib, Sozlamalarga o‘ting. Ruscha, o‘zbekcha yoki inglizchani tanlang. Yordam sarlavhalari, qisqa izohlari va maqolalari platforma tiliga moslashadi.", "Vaqt sozlamalarida AM/PM bilan 12 soatlik yoki 24 soatlik formatni tanlang. Vaqt noto‘g‘ri ko‘rinsa, avval qurilmaning vaqt mintaqasini tekshiring."],
  },
  privacy: {
    ru: ["Настройки аккаунта и ссылки на правила приватности находятся в профиле. Для изменения доступа или восстановления входа используйте соответствующие пункты платформы.", "При обращении в поддержку опишите проблему и укажите ID заявки или профиля, если нужно. Пароль, одноразовый код и полный номер карты в переписке не отправляйте."],
    en: ["Your profile gives you access to account settings and privacy information. Use the relevant account or sign-in recovery options when you need to regain access.", "When contacting support, describe the issue and include a request or profile ID if needed. Keep passwords, one-time codes and full card numbers out of the conversation."],
    uz: ["Hisob sozlamalari va maxfiylik qoidalariga profildan o‘ting. Kirishni tiklash uchun hisob yoki kirish ekranidagi tegishli bandlardan foydalaning.", "Yordam xizmatiga muammoni tushuntiring va kerak bo‘lsa, ariza yoki profil ID raqamini yozing. Parol, bir martalik kod va kartaning to‘liq raqamini yubormang."],
  },
};

export function getHelpArticle(language: HelpLanguage, id: string) {
  for (const topic of helpCenterContent[language].topics) {
    const ids: readonly ArticleId[] = helpArticleIds[topic.id];
    const index = ids.findIndex(item => item === id);
    const key = ids[index];
    if (!key) continue;
    const entry = topic.entries[index];
    if (entry) return { title: entry[0], summary: entry[1], topic: topic.title, paragraphs: details[key][language] };
  }
  return null;
}
