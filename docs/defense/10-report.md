# Защита: задание 10

Дата: 15 декабря 2026 года.

Файлы: package.json (существующая команда build), src/main.ts (временная проба удалена).

В подключённом TS-модуле проверочной копии временно присвоена строка переменной number. npm run build завершился с кодом 2:

```text
src/defense-type-probe.ts(1,14): error TS2322: Type 'string' is not assignable to type 'number'.
```

После замены значения на число 1 сборка прошла с кодом 0. Пробный модуль и импорт удалены; финальная сборка прошла с кодом 0. Preview открыл страницу «Ходи лошадью! | Шахматные встречи» на http://127.0.0.1:4177/. Команда: npm run preview -- --host 127.0.0.1 --port 4177 --strictPort, API_TARGET=http://localhost:3107.

Команда проверки типов из package.json:

```text
node node_modules/typescript/bin/tsc --noEmit && node node_modules/typescript/bin/tsc -p tsconfig.server.json
```

Исходный npm run check после активации всех изменений прошёл: typecheck, ESLint, Stylelint, Prettier, 59 тестов в 5 файлах, production build. Временная ошибка типов не оставлена активной.

API и интерфейс проверены на отдельной копии проекта со своим JSON. Рабочие данные проекта не менялись.
