/* =====================================================================
   i18n.js : Armenian / Russian / English texts.
   Static HTML uses data-t="key" (text) and data-tp="key" (placeholder);
   code uses tr('key', ...args) where {0}, {1} are replaced by args.
   ===================================================================== */
'use strict';

const LANGS = ['hy', 'ru', 'en'];
const T_ = {
  // login
  'login.in': ['Մուտք', 'Вход', 'Sign in'], 'login.up': ['Գրանցում', 'Регистрация', 'Register'],
  'login.user': ['Օգտանուն', 'Имя пользователя', 'Username'], 'login.pass': ['Գաղտնաբառ', 'Пароль', 'Password'],
  'login.goIn': ['ՄՈՒՏՔ', 'ВОЙТИ', 'SIGN IN'], 'login.goUp': ['ՍՏԵՂԾԵԼ ՀԱՇԻՎ', 'СОЗДАТЬ АККАУНТ', 'CREATE ACCOUNT'],
  'login.hint': ['Wormstorm-ի հին հաշիվները նույնպես աշխատում են։', 'Старые аккаунты Wormstorm тоже работают.', 'Old Wormstorm accounts work here too.'],
  'login.rules': ['Օգտանուն՝ 3–16 նշան (A–Z, 0–9, _ -), գաղտնաբառ՝ առնվազն 6 նշան', 'Имя: 3–16 символов (A–Z, 0–9, _ -), пароль: минимум 6 символов', 'Username: 3–16 characters (A–Z, 0–9, _ -), password: at least 6'],
  'login.wait': ['Սպասիր…', 'Подожди…', 'Please wait…'],
  'err.login': ['Սխալ օգտանուն կամ գաղտնաբառ', 'Неверное имя или пароль', 'Wrong username or password'],
  'err.taken': ['Այս օգտանունն արդեն զբաղված է', 'Это имя уже занято', 'This username is already taken'],
  'err.badUser': ['Օգտանունը՝ 3–16 նշան, միայն անգլերեն տառեր, թվեր, _ կամ -', 'Имя: 3–16 символов, только латиница, цифры, _ или -', 'Username: 3–16 characters, English letters, digits, _ or - only'],
  'err.short': ['Գաղտնաբառը պետք է լինի առնվազն 6 նշան', 'Пароль должен быть не короче 6 символов', 'Password must be at least 6 characters'],
  'err.confirm': ['Սերվերում միացված է էլ. փոստի հաստատումը', 'На сервере включено подтверждение почты', 'E-mail confirmation is enabled on the server'],
  'err.net': ['Կապ չկա սերվերի հետ', 'Нет связи с сервером', 'No connection to the server'],
  'err.rate': ['Շատ փորձեր․ սպասիր մի քիչ', 'Слишком много попыток, подожди', 'Too many attempts, please wait'],
  'err.noCry': ['Բյուրեղները չեն բավականացնում', 'Не хватает кристаллов', 'Not enough crystals'],
  'err.noGold': ['Ոսկին չի բավականացնում', 'Не хватает золота', 'Not enough gold'],
  'err.tooFast': ['Մարտը չհաշվվեց (շատ արագ)', 'Бой не засчитан (слишком быстро)', 'Match not counted (too fast)'],
  'err.tooShort': ['Մարտը շատ կարճ էր պարգևի համար', 'Бой слишком короткий для награды', 'Match too short for rewards'],
  // menu
  'nav.garage': ['ԳԱՐԱԺ', 'ГАРАЖ', 'GARAGE'], 'nav.shop': ['ԽԱՆՈՒԹ', 'МАГАЗИН', 'SHOP'], 'nav.leader': ['ԼԱՎԱԳՈՒՅՆՆԵՐ', 'РЕЙТИНГ', 'LEADERBOARD'], 'nav.help': ['ԻՆՉՊԵՍ ԽԱՂԱԼ', 'КАК ИГРАТЬ', 'HOW TO PLAY'],
  'm.play': ['ԽԱՂԱԼ', 'ИГРАТЬ', 'PLAY'], 'm.levelUp': ['ՄԱԿԱՐԴԱԿ', 'УРОВЕНЬ', 'LEVEL UP'],
  'mode.bots': ['ԱՐԱԳ ՄԱՐՏ · ԲՈՏԵՐ', 'БЫСТРЫЙ БОЙ · БОТЫ', 'QUICK MATCH · BOTS'], 'mode.online': ['ՕՆԼԱՅՆ ՄԱՐՏ', 'ОНЛАЙН БОЙ', 'ONLINE BATTLE'],
  'm.online': ['{0} օնլայն', '{0} онлайн', '{0} online'],
  'm.settings': ['ԿԱՐԳԱՎՈՐՈՒՄ', 'НАСТРОЙКИ', 'SETTINGS'], 'm.full': ['ԼԻԱԷԿՐԱՆ', 'ПОЛНЫЙ ЭКРАН', 'FULLSCREEN'],
  // garage
  'g.title': ['ԳԱՐԱԺ', 'ГАРАЖ', 'GARAGE'], 'g.hulls': ['ՄԱՐՄԻՆՆԵՐ', 'КОРПУСА', 'BODIES'], 'g.turrets': ['ԶԵՆՔԵՐ', 'ОРУЖИЕ', 'WEAPONS'], 'g.tail': ['ՊՈՉԻ ԶՐԱՀ', 'БРОНЯ ХВОСТА', 'TAIL ARMOR'], 'g.paints': ['ՆԵՐԿԵՐ', 'КРАСКИ', 'PAINTS'],
  'g.equip': ['ՄԱՐՏԻ', 'В БОЙ', 'EQUIP / BATTLE'], 'g.rotate': ['‹ ՔԱՇԻՐ՝ ՊՏՏԵԼՈՒ ՀԱՄԱՐ ›', '‹ ПОТЯНИ, ЧТОБЫ ПОВЕРНУТЬ ›', '‹ DRAG TO ROTATE ›'],
  'g.equipped': ['Հագած է', 'Установлено', 'Equipped'], 'g.owned': ['Գնված', 'Куплено', 'Owned'], 'g.soon': ['Շուտով', 'Скоро', 'Coming soon'],
  'g.unlocked': ['Ներկը բացվեց՝ {0}', 'Краска открыта: {0}', 'Paint unlocked: {0}'],
  'st.speed': ['ԱՐԱԳՈՒԹՅՈՒՆ', 'СКОРОСТЬ', 'SPEED'], 'st.armor': ['ԶՐԱՀ', 'БРОНЯ', 'ARMOR'], 'st.damage': ['ՎՆԱՍ', 'УРОН', 'DAMAGE'], 'st.reload': ['ՎԵՐԱԼԻՑՔ', 'ПЕРЕЗАРЯДКА', 'RELOAD'],
  'i.hp': ['Կյանք', 'Прочность', 'Hit points'], 'i.armor': ['Զրահ', 'Броня', 'Armor'], 'i.shield': ['Վահան', 'Щит', 'Shield'], 'i.dmg': ['Վնաս / կրակոց', 'Урон / выстрел', 'Damage / shot'],
  'i.reload': ['Վերալիցք', 'Перезарядка', 'Reload'], 'i.splash': ['Պայթյունի շառավիղ', 'Радиус взрыва', 'Splash'], 'i.speed': ['Արագություն', 'Скорость', 'Top speed'],
  'w.light.t': ['Արագ կրակող երկփող', 'Скорострельная спаренная', 'Rapid twin cannon'], 'w.cannon.t': ['Ծանր երկփող թնդանոթ', 'Тяжёлая спаренная пушка', 'Heavy twin cannon'], 'w.plasma.t': ['Պլազմայի նետիչ', 'Плазменное копьё', 'Plasma lance'],
  'w.light.d': ['Շատ արագ կրակում է թեթև արկերով՝ փողերը հերթով։ Քիչ վնաս, բայց անընդհատ։', 'Очень быстро стреляет лёгкими снарядами поочерёдно из двух стволов.', 'Very fast fire, light shells from alternating barrels.'],
  'w.cannon.d': ['Երկու փողից միաժամանակ ծանր արկեր՝ պայթյունի մեծ շառավիղով։ Դանդաղ վերալիցք։', 'Два тяжёлых снаряда разом с большим радиусом взрыва. Медленная перезарядка.', 'Two heavy shells at once with a wide blast radius. Slow reload.'],
  'w.plasma.d': ['Արագ թռչող պլազմայի գնդեր՝ փոքր պայթյունով։ Հավասարակշռված զենք։', 'Быстрые плазменные заряды с небольшим взрывом. Сбалансированное оружие.', 'Fast plasma bolts with a small blast. A balanced weapon.'],
  'load.models': ['Բեռնում ենք 3D մոդելները…', 'Загружаем 3D-модели…', 'Loading 3D models…'],
  'c.speedy.t': ['Թեթև գրոհային ռոբոտ', 'Лёгкий штурмовой робот', 'Light assault robot'],
  'c.heavy.t': ['Պաշարման ռոբոտ', 'Осадный робот', 'Siege robot'],
  'c.plasma.t': ['Էներգետիկ ռոբոտ', 'Энергетический робот', 'Energy robot'],
  'c.speedy.d': ['Բարձր արագություն, կտրուկ շրջադարձեր և արագ կրակող երկփող թեթև թնդանոթ։', 'Высокая скорость, резкие повороты и скорострельная спаренная пушка.', 'High speed, tight turns and a rapid-fire twin light cannon. Hit and run.'],
  'c.heavy.d': ['Դանդաղ, բայց ծանր զրահապատ։ Երկփող թնդանոթ՝ պայթյունի վնասով, թրթուրներ յուրաքանչյուր հատվածի վրա։', 'Медленный, но тяжелобронированный. Спаренная пушка с уроном по площади, гусеницы на каждом сегменте.', 'Slow, but heavily armored. Dual-barrel cannon with splash damage and tank treads on every segment.'],
  'c.plasma.d': ['Հավասարակշռված արագություն։ Կրակում է արագ էլեկտրական պլազմայով։ Լուսավոր հատվածներ և գայլիկոնե պոչ։', 'Сбалансированная скорость. Стреляет быстрыми плазменными зарядами. Светящиеся сегменты и хвост-бур.', 'Balanced speed. Fires high-velocity electric plasma bolts. Glowing energy segments and a drill-tip tail.'],
  // shop
  's.title': ['ԽԱՆՈՒԹ', 'МАГАЗИН', 'SHOP'], 's.crate': ['Ավարի արկղ', 'Ящик с добычей', 'Loot Crate'], 's.cry': ['Բյուրեղների փաթեթ', 'Набор кристаллов', 'Crystal Pack'],
  's.gold': ['Ոսկու փաթեթ', 'Набор золота', 'Gold Pack'], 's.boost': ['Ուժեղացումներ', 'Бустеры', 'Booster Pack'], 's.soon': ['ՇՈՒՏՈՎ', 'СКОРО', 'SOON'],
  'r.crystals': ['+{0} բյուրեղ', '+{0} кристаллов', '+{0} crystals'], 'r.gold': ['+{0} ոսկի', '+{0} золота', '+{0} gold'],
  // leaderboard
  'l.title': ['ԼԱՎԱԳՈՒՅՆՆԵՐ', 'РЕЙТИНГ', 'LEADERBOARD'], 'l.player': ['ԽԱՂԱՑՈՂ', 'ИГРОК', 'PLAYER'], 'l.class': ['ԴԱՍ', 'КЛАСС', 'CLASS'], 'l.kills': ['ՍՊԱՆ.', 'УБИЙСТВА', 'KILLS'], 'l.score': ['ՄԻԱՎՈՐ', 'ОЧКИ', 'SCORE'],
  'l.note': ['Լավագույն արդյունքները բոլոր խաղացողների մեջ։', 'Лучшие результаты среди всех игроков.', 'Best match results of all players.'],
  'l.empty': ['Դեռ մարտեր չկան։ Սեղմիր ԽԱՂԱԼ։', 'Боёв ещё нет. Нажми ИГРАТЬ!', 'No matches yet. Press PLAY!'],
  // help
  'h.title': ['ԻՆՉՊԵՍ ԽԱՂԱԼ', 'КАК ИГРАТЬ', 'HOW TO PLAY'], 'h.mobile': ['ՀԵՌԱԽՈՍ', 'ТЕЛЕФОН', 'MOBILE'], 'h.rules': ['ԿԱՆՈՆՆԵՐ', 'ПРАВИЛА', 'RULES'],
  'h.pc1': ['W S՝ առաջ / հետ · A D՝ շրջվել', 'W S — вперёд / назад · A D — поворот', 'W S drive forward / back · A D turn'],
  'h.pc2': ['Space, F կամ մկնիկ՝ կրակել · Z X կամ , .՝ պտտել զենքը · C՝ ուղղել', 'Space, F или мышь — огонь · Z X или , . — поворот орудия · C — по центру', 'Space, F or mouse fire · Z X or , . turn the gun · C centres it'],
  'h.pc3': ['1–4՝ պաշարներ · Tab / T՝ խաղացողներ · F11՝ ամբողջ էկրան · Esc՝ դուրս գալ', '1–4 — припасы · Tab / T — игроки · F11 — во весь экран · Esc — выход', '1–4 supplies · Tab / T players · F11 fullscreen · Esc leave'],
  'h.m1': ['Ձախ կեսը՝ ջոյստիկ (վերև՝ առաջ, կողքեր՝ շրջվել)', 'Левая половина — джойстик (вверх — вперёд, в стороны — поворот)', 'Left half is the joystick (up = forward, sideways = turn)'],
  'h.m2': ['Աջ կեսը կամ կրակի կոճակը սեղմած պահիր՝ կրակելու համար (նշանառությունն օգնում է)', 'Удерживай правую половину или кнопку огня — стрельба (с автоприцелом)', 'Hold the right half or the fire button to shoot (aim assist helps)'],
  'h.m3': ['Պաշարների կոճակները՝ էկրանի ներքևում', 'Кнопки припасов — внизу экрана', 'Supply buttons are at the bottom'],
  'h.r1': ['Ոչնչացրու հակառակորդ ռոբոտներին․ յուրաքանչյուր սպանություն և վնաս միավոր է տալիս։', 'Уничтожай роботов соперников: каждое убийство и урон дают очки.', 'Destroy the enemy robots: every kill and every bit of damage scores.'],
  'h.r2': ['Պատերը, խոչընդոտները և մյուս ռոբոտները պարզապես կանգնեցնում են քեզ։', 'Стены, препятствия и другие роботы просто останавливают тебя.', 'Walls, obstacles and other robots just stop you.'],
  'h.r3': ['Պաշարներ՝ 1 նորոգում, 2 զրահ, 3 ուժեղ կրակ, 4 նիտրո (15 վ սպասում)։', 'Припасы: 1 ремкомплект, 2 броня, 3 усиленный урон, 4 нитро (перезарядка 15 с).', 'Supplies: 1 repair, 2 armor, 3 power, 4 nitro (15 s cooldown).'],
  'h.r4': ['Դեղին գիծը ցույց է տալիս զենքի վերալիցքը։', 'Жёлтая полоска показывает перезарядку орудия.', 'The yellow bar shows your gun reloading.'],
  'h.r5': ['Ոչնչացվելուց 3.5 վ հետո նորից մարտում ես։', 'Через 3.5 с после уничтожения ты снова в бою.', 'You are back in the fight 3.5 s after being destroyed.'],
  // HUD
  'hud.len': ['ԵՐԿԱՐ.', 'ДЛИНА', 'LENGTH'], 'hud.en': ['ԷՆԵՐԳԻԱ', 'ЭНЕРГИЯ', 'ENERGY'], 'hud.kills': ['ՍՊԱՆ.', 'УБИЙСТВА', 'KILLS'],
  'hud.hp': ['ԿՅԱՆՔ', 'HP', 'HP'], 'hud.sh': ['ՎԱՀԱՆ', 'ЩИТ', 'SHIELD'], 'hud.oh': ['ՏԱՔԱՑՈՒՄ', 'ПЕРЕГРЕВ', 'OVERHEAT'], 'hud.cool': ['ՍԱՌՉՈՒՄ {0}վ', 'ОХЛАЖДЕНИЕ {0}с', 'COOLING {0}s'],
  'hud.dash': ['ԱՐԱԳ', 'РЫВОК', 'DASH'], 'hud.mine': ['ԱԿԱՆ', 'МИНА', 'MINE'], 'hud.repair': ['ՆՈՐՈԳ', 'РЕМОНТ', 'REPAIR'], 'hud.top': ['ԼԱՎԱԳՈՒՅՆ ՈՐԴԵՐ', 'ЛУЧШИЕ ЧЕРВИ', 'TOP WORMS'],
  'hud.steer': ['ՂԵԿ', 'РУЛЬ', 'STEER'], 'hud.aim': ['ՆՇԱՆ ԵՎ ԿՐԱԿ', 'ПРИЦЕЛ И ОГОНЬ', 'AIM & FIRE'],
  'msg.over': ['ՏԱՔԱՑԱՎ!', 'ПЕРЕГРЕВ!', 'OVERHEAT!'], 'msg.maxMines': ['ԱՌԱՎԵԼԱԳՈՒՅՆԸ {0} ԱԿԱՆ', 'МАКСИМУМ {0} МИНЫ', 'MAX {0} MINES'], 'msg.needEn': ['ՊԵՏՔ Է {0} ԷՆԵՐԳԻԱ', 'НУЖНО {0} ЭНЕРГИИ', 'NEED {0} ENERGY'],
  'msg.cut': ['ՊՈՉԸ ԿՏՐԵՑԻՆ! −{0}', 'ХВОСТ ОТРЕЗАН! −{0}', 'TAIL CUT! −{0}'], 'msg.cutOk': ['ԿՏՐԵՑԻՐ {0} ՀԱՏՎԱԾ', 'ОТРЕЗАНО {0} СЕГМ.', 'CUT {0} SEGMENTS'],
  'msg.kill': ['+1 ՍՊԱՆՈՒԹՅՈՒՆ  {0}', '+1 УБИЙСТВО  {0}', '+1 KILL  {0}'], 'msg.back': ['ՆՈՐԻՑ ՄԱՐՏՈՒՄ', 'СНОВА В БОЮ', 'BACK IN ACTION'],
  'msg.start': ['Մարտը սկսվեց', 'Бой начался', 'The battle has begun'],
  'msg.joined': ['{0} միացավ', '{0} присоединился', '{0} joined'], 'msg.left': ['{0} դուրս եկավ', '{0} вышел', '{0} left'],
  'f.crashed': ['բախվեց', 'разбился', 'crashed'], 'f.tail': ['բախվեց պոչին', 'врезался в хвост', 'tail crash'], 'f.blast': ['պայթյուն', 'взрыв', 'blast'], 'f.ram': ['հարված', 'таран', 'rammed'], 'f.dead': ['ոչնչացավ', 'уничтожен', 'destroyed'],
  // overlays
  'd.title': ['ՈՉՆՉԱՑՎԱԾ', 'УНИЧТОЖЕН', 'DESTROYED'], 'd.wall': ['Դու բախվեցիր պատին', 'Ты врезался в стену', 'You crashed into a wall'],
  'd.tail': ['Դու բախվեցիր {0}-ի պոչին', 'Ты врезался в хвост {0}', "You crashed into {0}'s tail"], 'd.by': ['Քեզ ոչնչացրեց {0}', 'Тебя уничтожил {0}', 'Destroyed by {0}'],
  'd.resp': ['Վերադառնում ես…', 'Возрождение…', 'Respawning…'],
  'p.title': ['ԴԱԴԱՐ', 'ПАУЗА', 'PAUSED'], 'p.resume': ['ՇԱՐՈՒՆԱԿԵԼ', 'ПРОДОЛЖИТЬ', 'RESUME'], 'p.quit': ['ԼՔԵԼ ՄԱՐՏԸ', 'ПОКИНУТЬ БОЙ', 'LEAVE BATTLE'],
  'res.over': ['ՄԱՐՏԸ ԱՎԱՐՏՎԵՑ · #{0}', 'БОЙ ОКОНЧЕН · #{0}', 'MATCH OVER · #{0}'], 'res.win': ['ՀԱՂԹԱՆԱԿ!', 'ПОБЕДА!', 'VICTORY!'],
  'res.rank': ['ՏԵՂ', 'МЕСТО', 'RANK'], 'res.score': ['ՄԻԱՎՈՐ', 'ОЧКИ', 'SCORE'], 'res.kills': ['ՍՊԱՆ.', 'УБИЙСТВА', 'KILLS'], 'res.deaths': ['ՄԱՀԵՐ', 'СМЕРТИ', 'DEATHS'],
  'res.again': ['ԿՐԿԻՆ ԽԱՂԱԼ', 'ИГРАТЬ СНОВА', 'PLAY AGAIN'], 'res.menu': ['ԳԼԽԱՎՈՐ ՄԵՆՅՈՒ', 'ГЛАВНОЕ МЕНЮ', 'MAIN MENU'], 'res.lvl': ['ՆՈՐ ՄԱԿԱՐԴԱԿ → {0}', 'НОВЫЙ УРОВЕНЬ → {0}', 'LEVEL UP → {0}'],
  'res.next': ['Հաջորդ ռաունդը {0} վայրկյանից', 'Следующий раунд через {0} с', 'Next round in {0}s'], 'res.saving': ['Պահպանվում է…', 'Сохранение…', 'Saving…'],
  'set.title': ['ԿԱՐԳԱՎՈՐՈՒՄՆԵՐ', 'НАСТРОЙКИ', 'SETTINGS'], 'set.sound': ['Ձայն', 'Звук', 'Sound'], 'set.gfx': ['Գրաֆիկա', 'Графика', 'Graphics'], 'set.lang': ['Լեզու', 'Язык', 'Language'],
  'set.low': ['Ցածր', 'Низкая', 'Low'], 'set.mid': ['Միջին', 'Средняя', 'Medium'], 'set.high': ['Բարձր', 'Высокая', 'High'], 'set.reload': ['Գրաֆիկայի փոփոխությունը կգործի վերաբեռնելուց հետո։', 'Графика изменится после перезагрузки.', 'Graphics changes apply on reload.'],
  'set.done': ['ՊԱՏՐԱՍՏ Է', 'ГОТОВО', 'DONE'], 'set.logout': ['ԴՈՒՐՍ ԳԱԼ ՀԱՇՎԻՑ', 'ВЫЙТИ ИЗ АККАУНТА', 'LOG OUT'],
  'rot': ['Շրջիր հեռախոսը հորիզոնական', 'Поверни телефон горизонтально', 'Rotate your phone to landscape'],
  'net.connecting': ['Միանում ենք սերվերին…', 'Подключение к серверу…', 'Connecting to the server…'], 'net.fail': ['Չհաջողվեց միանալ օնլայն մարտին', 'Не удалось подключиться к онлайн-бою', 'Could not join an online battle'],
  'net.room': ['ՍԵՆՅԱԿ {0} · {1} ԽԱՂԱՑՈՂ', 'КОМНАТА {0} · {1} ИГР.', 'ROOM {0} · {1} PLAYERS'],
  'load.hangar': ['Կառուցում ենք անգարը…', 'Строим ангар…', 'Building hangar…'], 'load.arena': ['Կառուցում ենք արենան…', 'Строим арену…', 'Building arena…'], 'load.engines': ['Տաքացնում ենք շարժիչները…', 'Прогреваем двигатели…', 'Warming up engines…'],
  'p.title': ['ՄԱՐՏԵՐ', 'БОИ', 'BATTLES'], 'p.quick': ['ԱՐԱԳ ՄԱՐՏ', 'БЫСТРЫЙ БОЙ', 'QUICK BATTLE'], 'p.quick.d': ['Բոտերի դեմ՝ անմիջապես', 'Против ботов — сразу', 'Against bots — right away'],
  'p.online': ['ՕՆԼԱՅՆ ՄԱՐՏ', 'ОНЛАЙН БОЙ', 'ONLINE BATTLE'], 'p.online.d': ['Իրական խաղացողների դեմ', 'Против живых игроков', 'Against real players'],
  'p.soon': ['ՇՈՒՏՈՎ', 'СКОРО', 'SOON'], 'p.team': ['ԹԻՄԱՅԻՆ ՄԱՐՏ', 'КОМАНДНЫЙ БОЙ', 'TEAM BATTLE'], 'p.team.d': ['Կապույտներն ընդդեմ կարմիրների', 'Синие против красных', 'Blue against red'],
  // battle HUD of the first Wormstorm
  'cf.title': ['Լքե՞լ մարտը', 'Покинуть бой?', 'Leave the battle?'], 'cf.sub': ['Պարգևը կհաշվարկվի մինչ այս պահը։', 'Награда будет посчитана на этот момент.', 'Your reward is counted up to now.'],
  'cf.yes': ['Այո, դուրս գալ', 'Да, выйти', 'Yes, leave'], 'cf.no': ['Շարունակել մարտը', 'Продолжить бой', 'Keep fighting'],
  'z.left': ['Սեղմիր ու քաշիր՝ շարժվելու համար', 'Зажми и веди — движение', 'Press and drag to move'], 'z.right': ['Սեղմած պահիր՝ կրակելու համար', 'Удерживай — огонь', 'Hold to shoot'],
  'b.exit': ['Դուրս գալ', 'Выйти', 'Leave'], 'b.dead': ['Քեզ խոցեցին։ Վերածնունդ', 'Тебя сразили. Возрождение', 'You were taken down. Respawn in'],
  'th.player': ['Խաղացող', 'Игрок', 'Player'], 'th.score': ['Միավոր', 'Очки', 'Score'], 'th.ratio': ['Գործ.', 'Коэф.', 'Ratio'], 'th.kd': ['Սպ. / Մահ', 'У / С', 'K / D'],
  'tb.all': ['Բոլորը բոլորի դեմ', 'Все против всех', 'Free for all'], 'h.online': ['օնլայն', 'онлайн', 'online'], 'h.bots': ['բոտերի հետ', 'с ботами', 'vs bots'],
  'h.cnt': ['{0} ռոբոտ', '{0} роботов', '{0} robots'],
  'sup.heal': ['Նորոգում', 'Ремкомплект', 'Repair kit'], 'sup.heal.d': ['Վերականգնում է կյանքի կեսը', 'Восстанавливает половину прочности', 'Restores half of your HP'],
  'sup.armor': ['Զրահ', 'Броня', 'Armor'], 'sup.armor.d': ['Ստացվող վնասը կիսով չափ քիչ է՝ 20 վ', 'Получаемый урон вдвое меньше — 20 с', 'Damage taken is halved for 20 s'],
  'sup.power': ['Ուժեղ կրակ', 'Усиленный урон', 'Power'], 'sup.power.d': ['Զենքի վնասը ×1.6՝ 20 վ', 'Урон оружия ×1.6 — 20 с', 'Weapon damage ×1.6 for 20 s'],
  'sup.speed': ['Նիտրո', 'Нитро', 'Nitro'], 'sup.speed.d': ['Արագությունը +45%՝ 15 վ', 'Скорость +45% — 15 с', 'Speed +45% for 15 s'],
  'sup.cd': ['Դեռ պատրաստ չէ՝ {0} վ', 'Ещё не готово — {0} с', 'Not ready yet — {0} s'],
  'p.garage': ['ԳԱՐԱԺ', 'ГАРАЖ', 'GARAGE'], 'p.garage.d': ['Ընտրիր մարմինը, զենքը և ներկը', 'Выбери корпус, оружие и краску', 'Choose body, weapon and paint'],
  'map.industrial': ['Արդյունաբերական արենա', 'Промышленная арена', 'Industrial arena'], 'map.industrial.d': ['Կոնտեյներներ, բետոնե պատնեշներ, անգարներ', 'Контейнеры, бетонные блоки, ангары', 'Containers, concrete barriers, hangars'],
};
let LANG = (() => { try { const l = localStorage.getItem('wormtank.lang'); if (LANGS.includes(l)) return l; } catch (e) {} const n = (navigator.language || '').slice(0, 2); return n === 'ru' ? 'ru' : n === 'en' ? 'en' : 'hy'; })();
function tr(key, ...a) {
  const row = T_[key]; let s = row ? row[LANGS.indexOf(LANG)] || row[2] : key;
  a.forEach((v, i) => { s = s.replace('{' + i + '}', v); });
  return s;
}
function applyLang(root = document) {
  document.documentElement.lang = LANG;
  for (const el of root.querySelectorAll('[data-t]')) el.textContent = tr(el.dataset.t);
  for (const el of root.querySelectorAll('[data-tp]')) el.placeholder = tr(el.dataset.tp);
}
function setLang(l) { if (!LANGS.includes(l)) return; LANG = l; try { localStorage.setItem('wormtank.lang', l); } catch (e) {} applyLang(); }
