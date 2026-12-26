/* ============================================================
   Stone Awakening — настройки формы поддержки

   webhookUrl — ссылка вебхука канала Discord.
     Где взять: Discord → канал поддержки → «Настройки канала» →
     «Интеграции» → «Вебхуки» → «Новый вебхук» → «Скопировать URL вебхука».
     Внимание: на статичном сайте ссылка вебхука видна в исходниках,
     поэтому используй отдельный канал для обращений.

   webhookMode:
     "auto"    — если вебхук привязан к форум-каналу, каждый тикет
                 создаётся отдельной веткой; если к обычному каналу —
                 приходит сообщением-тикетом в канал.
     "forum"   — всегда создавать ветку (только для форум-канала).
     "channel" — всегда отправлять сообщением в канал.

   forumTagIds — необязательно: ID тегов форум-канала (например, «Открыт»),
     которые нужно автоматически вешать на ветку-тикет. Только для форум-канала.

   cooldownSeconds — пауза между отправками в секундах.
   publicUrl — публичный адрес сайта (для кнопки «Поделиться» и аватарки вебхука).
   discordInvite — ссылка-приглашение в Discord-сообщество.
   supportChannelUrl — необязательно: прямая ссылка на канал/форум поддержки
     (например, https://discord.com/channels/<сервер>/<канал>) для кнопки
     «Открыть Discord» в ручном режиме. Если пусто — используется discordInvite.
   ============================================================ */
window.SA_SUPPORT_CONFIG = {
  webhookUrl: "https://discord.com/api/webhooks/1586001352138694773/QFwQNGwhJ0RiAgMMdqpaN6zL6ajHU-ZtsgXntUCwKM5ukuoblpxJSJ4Yv5xqjPvh1H3C",
  webhookMode: "channel",
  forumTagIds: [],
  botName: "Stone Awakening · Поддержка",
  cooldownSeconds: 30,
  publicUrl: "https://bluescreen120.github.io/stone-awakening/",
  discordInvite: "https://discord.gg/3p5yQKhKe",
  supportChannelUrl: ""
};
