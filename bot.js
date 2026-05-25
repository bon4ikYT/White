const TelegramBot = require('node-telegram-bot-api');

// Токен бота и ID администратора
const token = '8975699948:AAEGMeFHaTClFHIUdMmcpEHcKtJurP4tfEU';
const adminId = '7780673052';

// Инициализация бота
const bot = new TelegramBot(token, { polling: true });

// Хранилище состояний пользователей и тикетов
const states = {}; 
const activeTickets = {}; // { [userId]: { userId, name, originalMsg } }
const adminModes = {}; // Для переключения режимов тестирования: 'admin' | 'user'

// Меню
function getMainMenu(chatId) {
  const keyboard = [
    [{ text: 'Написать в поддержку' }],
    [{ text: 'Отправить баг' }]
  ];
  if (chatId && chatId.toString() === adminId) {
    keyboard.push([{ text: '👑 Режим админа' }]);
  }
  return { reply_markup: { keyboard, resize_keyboard: true } };
}

function getAdminMenu() {
  return {
    reply_markup: {
      keyboard: [
        [{ text: 'Режим ответа' }],
        [{ text: '👤 Режим пользователя' }]
      ],
      resize_keyboard: true
    }
  };
}

const adminReplyMenu = {
  reply_markup: {
    keyboard: [
      [{ text: 'Закрыть тикет' }, { text: 'Закрыть принудительно' }]
    ],
    resize_keyboard: true
  }
};

bot.onText(/\/start/, (msg) => {
  const chatId = msg.chat.id;
  states[chatId] = null;
  
  if (chatId.toString() === adminId && adminModes[adminId] !== 'user') {
    bot.sendMessage(chatId, '👋 Панель администратора', getAdminMenu());
  } else {
    bot.sendMessage(
      chatId, 
      '👋 Добро пожаловать в службу поддержки браузера White!\n\nПожалуйста, выберите нужное действие с помощью кнопок ниже:', 
      getMainMenu(chatId)
    );
  }
});

// Обработка inline кнопок "Ответить"
bot.on('callback_query', async (query) => {
  if (query.from.id.toString() !== adminId) return;

  const data = query.data;
  if (data.startsWith('reply_')) {
    const userId = data.split('_')[1];
    const ticket = activeTickets[userId];
    
    if (!ticket) {
      bot.answerCallbackQuery(query.id, { text: 'Тикет не найден или уже закрыт', show_alert: true });
      return;
    }

    bot.answerCallbackQuery(query.id);
    states[adminId] = `admin_replying_${userId}`;
    
    bot.sendMessage(adminId, `Вы отвечаете пользователю ${ticket.name}. Вот его сообщение:`, adminReplyMenu);
    
    const msg = ticket.originalMsg;
    const caption = msg.caption || msg.text || '<i>Без текста</i>';
    try {
      if (msg.photo) {
        await bot.sendPhoto(adminId, msg.photo[msg.photo.length - 1].file_id, { caption, parse_mode: 'HTML' });
      } else if (msg.video) {
        await bot.sendVideo(adminId, msg.video.file_id, { caption, parse_mode: 'HTML' });
      } else if (msg.document) {
        await bot.sendDocument(adminId, msg.document.file_id, { caption, parse_mode: 'HTML' });
      } else {
        await bot.sendMessage(adminId, caption, { parse_mode: 'HTML' });
      }
    } catch (e) {
      console.error(e);
      bot.sendMessage(adminId, 'Ошибка при пересылке оригинального сообщения.');
    }
  }
});

bot.on('message', async (msg) => {
  const chatId = msg.chat.id;
  const text = msg.text;

  // Игнорируем команду /start
  if (text === '/start') return;

  // Переключение режимов (только для админа)
  if (text === '👤 Режим пользователя' && chatId.toString() === adminId) {
    adminModes[adminId] = 'user';
    bot.sendMessage(chatId, 'Вы перешли в режим обычного пользователя для тестирования.', getMainMenu(chatId));
    return;
  }

  if (text === '👑 Режим админа' && chatId.toString() === adminId) {
    adminModes[adminId] = 'admin';
    bot.sendMessage(chatId, 'Вы вернулись в режим администратора.', getAdminMenu());
    return;
  }

  const isAdmin = chatId.toString() === adminId && adminModes[adminId] !== 'user';

  // --- ЛОГИКА АДМИНА ---
  if (isAdmin) {
    if (text === 'Режим ответа') {
      const keys = Object.values(activeTickets);
      if (keys.length === 0) {
        bot.sendMessage(chatId, 'Нет открытых тикетов.', getAdminMenu());
        return;
      }
      const inlineKeys = keys.map(t => [{ text: t.name, callback_data: `reply_${t.userId}` }]);
      bot.sendMessage(chatId, 'Выберите тикет для ответа:', {
        reply_markup: { inline_keyboard: inlineKeys }
      });
      return;
    }

    if (states[chatId] && states[chatId].startsWith('admin_replying_')) {
      const userId = states[chatId].split('_')[2];
      
      if (text === 'Закрыть тикет') {
        delete activeTickets[userId];
        states[chatId] = null;
        bot.sendMessage(userId, '✅ Ваш тикет был закрыт службой поддержки.', getMainMenu(userId));
        bot.sendMessage(chatId, `Тикет пользователя закрыт.`, getAdminMenu());
        return;
      }

      if (text === 'Закрыть принудительно') {
        delete activeTickets[userId];
        states[chatId] = null;
        bot.sendMessage(chatId, `Тикет пользователя принудительно закрыт.`, getAdminMenu());
        return;
      }

      // Отправка ответа пользователю
      try {
        if (msg.photo) {
          await bot.sendPhoto(userId, msg.photo[msg.photo.length - 1].file_id, { caption: `📩 <b>Ответ от поддержки:</b>\n\n${msg.caption || ''}`, parse_mode: 'HTML' });
        } else if (text) {
          await bot.sendMessage(userId, `📩 <b>Ответ от поддержки:</b>\n\n${text}`, { parse_mode: 'HTML' });
        } else {
          // Если отправлен файл, видео и т.д.
          bot.sendMessage(userId, `📩 <b>Ответ от поддержки:</b>`);
          bot.copyMessage(userId, adminId, msg.message_id); 
        }
        bot.sendMessage(chatId, '✅ Ответ отправлен пользователю.');
      } catch (e) {
        console.error(e);
        bot.sendMessage(chatId, '❌ Ошибка при отправке ответа.');
      }
      return;
    }
  }

  // --- ЛОГИКА ПОЛЬЗОВАТЕЛЯ ---
  if (text === 'Написать в поддержку') {
    states[chatId] = 'awaiting_support';
    bot.sendMessage(chatId, '📝 Пожалуйста, опишите ваш вопрос или проблему в одном сообщении:', {
      reply_markup: { remove_keyboard: true }
    });
    return;
  }

  if (text === 'Отправить баг') {
    states[chatId] = 'awaiting_bug';
    bot.sendMessage(chatId, '🐛 Пожалуйста, отправьте скриншот или видео с описанием бага в одном сообщении:', {
      reply_markup: { remove_keyboard: true }
    });
    return;
  }

  if (states[chatId] === 'awaiting_support' || states[chatId] === 'awaiting_bug') {
    const isSupport = states[chatId] === 'awaiting_support';
    const headerType = isSupport ? '📨 <b>Новое обращение в поддержку</b>' : '🐛 <b>Новый баг-репорт</b>';
    const header = `${headerType}\nОт: @${msg.from.username || msg.from.first_name}\nID: ${msg.from.id}\n\n`;
    const caption = msg.caption || text || '<i>Без описания</i>';
    
    // Сохраняем в активные тикеты
    activeTickets[chatId] = {
      userId: chatId,
      name: msg.from.username ? `@${msg.from.username}` : msg.from.first_name,
      originalMsg: msg
    };

    const replyMarkup = {
      inline_keyboard: [[{ text: 'Ответить', callback_data: `reply_${chatId}` }]]
    };

    try {
      if (msg.photo) {
        const fileId = msg.photo[msg.photo.length - 1].file_id;
        await bot.sendPhoto(adminId, fileId, { caption: header + caption, parse_mode: 'HTML', reply_markup: replyMarkup });
      } else if (msg.video) {
        await bot.sendVideo(adminId, msg.video.file_id, { caption: header + caption, parse_mode: 'HTML', reply_markup: replyMarkup });
      } else if (msg.document) {
        await bot.sendDocument(adminId, msg.document.file_id, { caption: header + caption, parse_mode: 'HTML', reply_markup: replyMarkup });
      } else {
        await bot.sendMessage(adminId, header + caption, { parse_mode: 'HTML', reply_markup: replyMarkup });
      }

      bot.sendMessage(chatId, '✅ Сообщение успешно отправлено! Мы ответим вам в ближайшее время.', getMainMenu(chatId));
    } catch (err) {
      console.error(err);
      bot.sendMessage(chatId, '❌ Произошла ошибка при отправке. Попробуйте позже.', getMainMenu(chatId));
    }
    
    states[chatId] = null;
    return;
  }

  if (!states[chatId] && !isAdmin) {
    bot.sendMessage(chatId, 'Пожалуйста, используйте кнопки меню для взаимодействия.', getMainMenu(chatId));
  }
});

console.log('🚀 Бот поддержки White Browser успешно запущен и готов к работе!');
